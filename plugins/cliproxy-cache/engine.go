package main

import (
	"crypto/sha256"
	"encoding/hex"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/router-for-me/CLIProxyAPI/v8/sdk/pluginapi"
)

const (
	maxFindings      = 40
	maxConversations = 512
	maxPerSession    = 16
	maxPending       = 1024
	// maxDigests bounds the hashes held for conversations, and again for pending requests.
	maxDigests = 200_000

	maxQueued      = 1024
	maxQueuedBytes = 64 << 20

	// defaultTTL is the provider's cache lifetime when nothing says otherwise.
	defaultTTL = 5 * time.Minute
)

// Finding is one cache miss and what caused it.
type Finding struct {
	At       time.Time `json:"at"`
	Provider string    `json:"provider"`
	Model    string    `json:"model"`
	// Session is a hash that groups the conversations of one client session.
	Session      string   `json:"session"`
	Conversation string   `json:"conversation"`
	Changes      []Change `json:"changes"`
	// Account is the auth_index the Management API uses, never a credential.
	Account string `json:"account,omitempty"`
	// ExpectedTokens is what the previous request left in cache.
	ExpectedTokens  int64 `json:"expected_cached_tokens"`
	CacheReadTokens int64 `json:"cache_read_tokens"`
	InputTokens     int64 `json:"input_tokens"`
	IdleSeconds     int64 `json:"idle_seconds"`
	// PreviousMessages and Messages count the history before and in this request.
	PreviousMessages int `json:"previous_messages"`
	Messages         int `json:"messages"`
	// Expired means the cache had already lapsed, whatever changed.
	Expired bool `json:"expired"`
}

// Report is the body of the findings route. The counters tell "no breaks" from "not watching".
type Report struct {
	Version  string    `json:"version"`
	Since    time.Time `json:"since"`
	Compared uint64    `json:"compared"`
	Misses   uint64    `json:"misses"`
	Skipped  uint64    `json:"skipped"`
	Errors   uint64    `json:"errors"`
	Findings []Finding `json:"findings"`
}

// conversation is the last answered request of one message history.
type conversation struct {
	session string
	id      string
	print   fingerprint
	seen    time.Time
	ttl     time.Duration
	// prefix is the token count the provider should read back from cache next time.
	prefix  int64
	account string
}

// pending is a request whose usage has not arrived yet.
type pending struct {
	at       time.Time
	trace    string
	protocol string
	caller   string
	print    fingerprint
	settled  bool
}

type engine struct {
	start  sync.Once
	queue  chan func()
	queued atomic.Int64

	errors  atomic.Uint64
	skipped atomic.Uint64

	// mu guards the rest. The request path never takes it.
	mu       sync.Mutex
	since    time.Time
	compared uint64
	misses   uint64
	convs    []*conversation
	pending  []*pending
	findings []Finding
}

func newEngine() *engine {
	return &engine{queue: make(chan func(), maxQueued), since: time.Now().UTC()}
}

// reserve claims queue space for a body, or refuses when the engine is behind.
func (e *engine) reserve(size int) bool {
	if e.queued.Add(int64(size)) > maxQueuedBytes {
		e.queued.Add(-int64(size))
		e.skipped.Add(1)
		return false
	}
	return true
}

// enqueue runs work in arrival order and never blocks. size is what reserve claimed for it.
func (e *engine) enqueue(size int, work func()) {
	e.start.Do(func() { go e.run() })
	select {
	case e.queue <- func() { defer e.queued.Add(-int64(size)); work() }:
	default:
		e.queued.Add(-int64(size))
		e.skipped.Add(1)
	}
}

func (e *engine) run() {
	for work := range e.queue {
		e.guard(work)
	}
}

func (e *engine) guard(work func()) {
	defer func() {
		if recover() != nil {
			e.errors.Add(1)
		}
	}()
	work()
}

func shortHash(parts ...string) string {
	sum := sha256.Sum256([]byte(strings.Join(parts, "\x00")))
	return hex.EncodeToString(sum[:8])
}

func (e *engine) observe(at time.Time, trace, protocol, caller string, body []byte) {
	print, ok := parseRequest(protocol, body)
	if !ok {
		return
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	e.pending = append(e.pending, &pending{at: at, trace: trace, protocol: protocol, caller: caller, print: print})
	digests := 0
	for _, p := range e.pending {
		digests += p.print.size()
	}
	drop := 0
	for len(e.pending)-drop > maxPending || (digests > maxDigests && drop < len(e.pending)) {
		digests -= e.pending[drop].print.size()
		drop++
	}
	e.pending = slices.Delete(e.pending, 0, drop)
}

// take finds the request a usage record belongs to. The two carry different request IDs, so they are
// matched on the trace ID. All turns of one websocket share it, hence the latest one that had started.
func (e *engine) take(trace string, started time.Time) *pending {
	var match *pending
	for _, p := range e.pending {
		if p.trace == trace && !p.at.After(started) && (match == nil || p.at.After(match.at)) {
			match = p
		}
	}
	// Later records of a settled request, such as a tool's own model call, are not its answer.
	if match == nil || match.settled {
		return nil
	}
	taken := *match
	match.settled, match.print = true, fingerprint{}
	return &taken
}

// tokens returns what was read from cache, what is cached afterwards, and the whole input.
func tokens(record pluginapi.UsageRecord) (read, cached, total int64) {
	d := record.Detail
	// CachedTokens is no substitute: for Claude it holds the write count when nothing was read.
	read = d.CacheReadTokens
	executor := strings.ToLower(record.ExecutorType)
	source := strings.ToLower(record.Provider) + " " + executor
	if (strings.Contains(source, "claude") || strings.Contains(source, "anthropic")) && !strings.Contains(executor, "openaicompat") {
		// Anthropic counts cached tokens beside the input, and caches up to the last breakpoint.
		return read, read + d.CacheCreationTokens, d.InputTokens + read + d.CacheCreationTokens
	}
	return read, d.InputTokens, d.InputTokens
}

// sessionOf identifies the client session, or the opening message when the client names none.
func sessionOf(p *pending, sessionID string) string {
	// The proxy derives these from the prompt itself, so they change with what we look for.
	if strings.HasPrefix(sessionID, "derived:") || strings.HasPrefix(sessionID, "lcp:") {
		sessionID = ""
	}
	if sessionID == "" && len(p.print.messages) > 0 {
		for _, block := range p.print.messages[0].blocks {
			sessionID += string(block[:])
		}
	}
	return shortHash(p.protocol, p.caller, sessionID)
}

// settle compares an answered request with the previous one of its conversation.
func (e *engine) settle(record pluginapi.UsageRecord) {
	read, cached, total := tokens(record)
	if record.Failed || total <= 0 {
		return
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	p := e.take(record.TraceID, record.RequestedAt)
	if p == nil {
		return
	}
	e.compared++
	e.evict(p.at)
	account := record.AuthIndex
	if account == "" {
		account = shortHash(record.Provider, record.AuthID)
	}
	session, print := sessionOf(p, record.SessionID), p.print
	conv := e.find(session, print)
	if conv != nil && p.at.Before(conv.seen) {
		// Overlapping requests: a newer one has already been compared.
		return
	}
	finding := Finding{
		At: p.at.UTC(), Provider: record.Provider, Model: print.model, Session: session, Account: account,
		CacheReadTokens: read, InputTokens: total, Messages: len(print.messages),
	}
	if conv == nil {
		known := slices.ContainsFunc(e.convs, func(c *conversation) bool { return c.session == session })
		conv = &conversation{session: session, id: shortHash(session, p.at.String())}
		if known && total-read >= minNewHistory {
			e.misses++
			finding.Conversation = conv.id
			finding.Changes = []Change{{KindNewHistory, "no earlier request of this session starts this way"}}
			e.record(finding)
		}
		e.convs = append(e.convs, conv)
	} else {
		changes := diagnose(conv.print, print)
		idle := p.at.Sub(conv.seen)
		expired := idle > conv.ttl
		// A switch after the cache lapsed explains nothing.
		if conv.account != account && !expired {
			changes = append(changes, Change{KindAccountSwitched, conv.account + " -> " + account})
		}
		expected, before, whole := conv.prefix, len(conv.print.messages), continues(conv.print, print)
		// The main history keeps its own fingerprint when this request leaves it.
		if branches(conv.print, print) {
			conv = &conversation{session: session, id: shortHash(session, p.at.String()), ttl: conv.ttl}
			e.convs = append(e.convs, conv)
		}
		// Providers round cached counts, so only a loss above a tenth counts.
		if read < expected*9/10 {
			e.misses++
			if len(changes) == 0 && whole && expected-read >= minUnexplained {
				if expired {
					changes = []Change{{KindExpired, "idle " + idle.Truncate(time.Second).String()}}
				} else {
					changes = []Change{{KindUnexplained, "nothing visible changed"}}
				}
			}
			if len(changes) > 0 {
				finding.Conversation, finding.Changes, finding.ExpectedTokens = conv.id, changes, expected
				finding.PreviousMessages, finding.IdleSeconds, finding.Expired = before, int64(idle.Seconds()), expired
				e.record(finding)
			}
		}
		print.inherit(conv.print)
	}
	conv.print, conv.seen, conv.prefix, conv.account = print, p.at, cached, account
	switch d := record.Detail; {
	case d.CacheCreation5mTokens != nil && *d.CacheCreation5mTokens > 0:
		conv.ttl = defaultTTL
	case d.CacheCreation1hTokens != nil && *d.CacheCreation1hTokens > 0:
		conv.ttl = time.Hour
	case print.ttl != 0:
		conv.ttl = print.ttl
	case conv.ttl == 0:
		conv.ttl = defaultTTL
	}
	e.trim(conv)
}

// find returns the history that print most likely continues.
func (e *engine) find(session string, print fingerprint) *conversation {
	var found *conversation
	best := 0
	for _, c := range e.convs {
		if c.session != session {
			continue
		}
		score := sameConversation(c.print, print)
		if score > best || (score > 0 && score == best && c.seen.After(found.seen)) {
			found, best = c, score
		}
	}
	return found
}

func (e *engine) record(f Finding) {
	if len(e.findings) >= maxFindings {
		e.findings = slices.Delete(e.findings, 0, len(e.findings)-maxFindings+1)
	}
	e.findings = append(e.findings, f)
}

// evict forgets conversations whose cache is long gone.
func (e *engine) evict(now time.Time) {
	e.convs = slices.DeleteFunc(e.convs, func(c *conversation) bool {
		// Codex may keep a prefix for up to an hour after it usually expires.
		return now.Sub(c.seen) > 2*max(c.ttl, time.Hour)
	})
}

// trim drops the least recently seen conversations until every limit holds.
func (e *engine) trim(latest *conversation) {
	for {
		digests, siblings := 0, 0
		var oldest, sibling *conversation
		for _, c := range e.convs {
			digests += c.print.size()
			if oldest == nil || c.seen.Before(oldest.seen) {
				oldest = c
			}
			if c.session == latest.session {
				siblings++
				if sibling == nil || c.seen.Before(sibling.seen) {
					sibling = c
				}
			}
		}
		var victim *conversation
		switch {
		case siblings > maxPerSession:
			victim = sibling
		case len(e.convs) > maxConversations || digests > maxDigests:
			victim = oldest
		default:
			return
		}
		e.convs = slices.DeleteFunc(e.convs, func(c *conversation) bool { return c == victim })
	}
}

// report returns the findings, newest first.
func (e *engine) report() Report {
	e.mu.Lock()
	defer e.mu.Unlock()
	findings := make([]Finding, 0, len(e.findings))
	for _, f := range slices.Backward(e.findings) {
		findings = append(findings, f)
	}
	return Report{Version: version, Since: e.since, Compared: e.compared, Misses: e.misses,
		Skipped: e.skipped.Load(), Errors: e.errors.Load(), Findings: findings}
}
