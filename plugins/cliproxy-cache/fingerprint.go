package main

import (
	"crypto/sha256"
	"hash"
	"io"
	"strconv"
	"strings"
	"time"

	"github.com/MoeForge/moego/ojson"
)

// Request formats the plugin understands, as the proxy names them.
const (
	protocolClaude    = "claude"
	protocolResponses = "openai-response"
)

const (
	// maxName caps the client-supplied strings that end up in labels.
	maxName = 80
	// billingLine starts the system block where Claude Code reports its version and a checksum.
	billingLine = "x-anthropic-billing-header:"
	// maxDepth bounds the canonical walk, which rescans every nested value.
	maxDepth = 64
)

// digest is a truncated SHA-256, long enough to tell blocks apart.
type digest [16]byte

type tool struct {
	name string
	sum  digest
}

type message struct {
	label  string
	blocks []digest
}

// fingerprint is the cacheable prefix of one request, reduced to hashes.
type fingerprint struct {
	model    string
	system   []digest
	tools    []tool
	messages []message
	// incremental requests continue server-held history, so only system and tools are visible.
	incremental bool
	hasSystem   bool
	hasTools    bool
	// toolChoice and thinking are parameters that void Claude's message cache.
	toolChoice digest
	thinking   digest
	// ttl is zero when the request does not say how long its cache lives.
	ttl        time.Duration
	setupTTL   time.Duration
	messageTTL time.Duration
	claude     bool
}

// size is roughly how many hashes f holds.
func (f *fingerprint) size() int {
	n := len(f.system) + len(f.tools)
	for _, m := range f.messages {
		n += 1 + len(m.blocks)
	}
	return n
}

// inherit fills in the setup an incremental request leaves to the server-held history.
func (f *fingerprint) inherit(previous fingerprint) {
	if !f.hasSystem {
		f.system, f.hasSystem = previous.system, previous.hasSystem
	}
	if !f.hasTools {
		f.tools, f.hasTools = previous.tools, previous.hasTools
	}
}

func capName(s string) string {
	// Cloned so a label does not pin the whole parsed request.
	return strings.Clone(s[:min(len(s), maxName)])
}

var (
	claudeSkip = map[string]bool{"cache_control": true}
	codexSkip  = map[string]bool{"cache_control": true, "id": true, "status": true, "annotations": true, "logprobs": true, "internal_chat_message_metadata_passthrough": true}
)

// writeCanonical hashes a JSON value independently of whitespace and string escaping.
// Key order is kept because it changes what the provider sees.
func writeCanonical(h hash.Hash, v ojson.Result, skip map[string]bool, depth int) {
	switch {
	case depth >= maxDepth:
		writeString(h, v.Raw)
	case v.IsObject():
		_, _ = io.WriteString(h, "{")
		v.ForEach(func(key, value ojson.Result) bool {
			if skip[key.String()] {
				return true
			}
			writeString(h, key.String())
			writeCanonical(h, value, nil, depth+1)
			return true
		})
		_, _ = io.WriteString(h, "}")
	case v.IsArray():
		_, _ = io.WriteString(h, "[")
		v.ForEach(func(_, value ojson.Result) bool {
			writeCanonical(h, value, nil, depth+1)
			return true
		})
		_, _ = io.WriteString(h, "]")
	case v.Type == ojson.String:
		writeString(h, v.String())
	default:
		_, _ = io.WriteString(h, v.Raw+",")
	}
}

func writeString(h hash.Hash, s string) {
	_, _ = io.WriteString(h, strconv.Itoa(len(s))+":")
	_, _ = io.WriteString(h, s)
}

func sum(h hash.Hash) (d digest) {
	copy(d[:], h.Sum(nil))
	return d
}

func hashValue(v ojson.Result, skip map[string]bool) digest {
	h := sha256.New()
	writeCanonical(h, v, skip, 0)
	return sum(h)
}

// codexOutput lists what the model reads back from its own output items. The rest
// differs between the server's copy and the one Codex restores from disk.
var codexOutput = map[string][]string{
	"reasoning":        {"encrypted_content"},
	"function_call":    {"namespace", "name", "call_id", "arguments"},
	"custom_tool_call": {"namespace", "name", "call_id", "input"},
}

func hashItem(item ojson.Result, skip map[string]bool) digest {
	kind := item.Get("type").String()
	fields := codexOutput[kind]
	if fields == nil || (kind == "reasoning" && item.Get("encrypted_content").String() == "") {
		return hashValue(item, skip)
	}
	h := sha256.New()
	writeString(h, kind)
	for _, field := range fields {
		writeString(h, item.Get(field).String())
	}
	return sum(h)
}

// hashBlock hashes one content block, so that plain string content and its
// single text block form compare equal.
func hashBlock(v ojson.Result, skip map[string]bool) digest {
	h := sha256.New()
	switch kind := v.Get("type").String(); {
	case v.Type == ojson.String:
		writeString(h, "text")
		writeString(h, v.String())
	case kind == "text" || kind == "input_text" || kind == "output_text":
		writeString(h, "text")
		writeString(h, v.Get("text").String())
	default:
		writeCanonical(h, v, skip, 0)
	}
	return sum(h)
}

// noteTTL keeps the shortest lifetime among the cache markers seen.
func noteTTL(shortest *time.Duration, v ojson.Result) {
	marker := v.Get("cache_control")
	if !marker.Exists() {
		return
	}
	ttl := defaultTTL
	if marker.Get("ttl").String() == "1h" {
		ttl = time.Hour
	}
	if *shortest == 0 || ttl < *shortest {
		*shortest = ttl
	}
}

func (f *fingerprint) addMessage(item ojson.Result, skip map[string]bool) {
	role, kind := item.Get("role").String(), item.Get("type").String()
	m := message{label: capName(role)}
	content := item.Get("content")
	if role == "" || (kind != "" && kind != "message") {
		m.label = capName(strings.TrimPrefix(capName(role)+" "+capName(kind), " "))
		m.blocks = []digest{hashItem(item, skip)}
		f.messages = append(f.messages, m)
		return
	}
	h := sha256.New()
	writeString(h, role)
	m.blocks = append(m.blocks, sum(h))
	add := func(block ojson.Result) {
		noteTTL(&f.messageTTL, block)
		if block.Get("type").String() == "tool_result" {
			m.label = capName(role) + " tool_result"
		}
		m.blocks = append(m.blocks, hashBlock(block, skip))
	}
	if content.IsArray() {
		content.ForEach(func(_, block ojson.Result) bool { add(block); return true })
	} else if content.Exists() {
		add(content)
	}
	f.messages = append(f.messages, m)
}

func (f *fingerprint) addTool(t ojson.Result) {
	noteTTL(&f.setupTTL, t)
	// Deferred tools are not part of the cached prefix.
	if t.Get("defer_loading").Bool() {
		return
	}
	name := t.Get("name").String()
	if name == "" {
		name = t.Get("function.name").String()
	}
	if name == "" {
		name = t.Get("type").String()
	}
	f.tools = append(f.tools, tool{name: capName(name), sum: hashValue(t, claudeSkip)})
}

// parseRequest returns false for requests that do not take part in caching.
func parseRequest(protocol string, payload []byte) (fingerprint, bool) {
	root := ojson.ParseBytes(payload)
	f := fingerprint{model: capName(root.Get("model").String())}
	if !root.IsObject() {
		return f, false
	}
	switch protocol {
	case protocolClaude:
		f.claude = true
		system := root.Get("system")
		addSystem := func(block ojson.Result) {
			noteTTL(&f.setupTTL, block)
			// Claude Code's billing line changes on every request and is not cached.
			text := block.Get("text")
			if block.Type == ojson.String {
				text = block
			}
			if strings.HasPrefix(strings.TrimSpace(text.String()), billingLine) {
				return
			}
			f.system = append(f.system, hashBlock(block, claudeSkip))
		}
		if system.IsArray() {
			system.ForEach(func(_, block ojson.Result) bool { addSystem(block); return true })
		} else if system.Exists() {
			addSystem(system)
		}
		f.hasSystem, f.hasTools = true, true
		// A top-level marker asks for automatic caching of the messages.
		noteTTL(&f.messageTTL, root)
		f.toolChoice = hashValue(root.Get("tool_choice"), nil)
		f.thinking = hashValue(root.Get("thinking"), nil)
		root.Get("messages").ForEach(func(_, item ojson.Result) bool { f.addMessage(item, claudeSkip); return true })
	case protocolResponses:
		if generate := root.Get("generate"); generate.Exists() && !generate.Bool() {
			return f, false
		}
		if root.Get("prompt_cache_retention").String() == "24h" {
			f.ttl = 24 * time.Hour
		}
		f.incremental = root.Get("previous_response_id").String() != ""
		instructions := root.Get("instructions")
		if instructions.Exists() {
			f.system = []digest{hashBlock(instructions, nil)}
		}
		f.hasSystem = instructions.Exists() || !f.incremental
		f.hasTools = root.Get("tools").Exists() || !f.incremental
		input := root.Get("input")
		if input.IsArray() {
			input.ForEach(func(_, item ojson.Result) bool { f.addMessage(item, codexSkip); return true })
		} else if input.Exists() {
			f.messages = []message{{label: "user", blocks: []digest{hashBlock(input, nil)}}}
		}
	default:
		return f, false
	}
	root.Get("tools").ForEach(func(_, t ojson.Result) bool { f.addTool(t); return true })
	if f.claude {
		if f.ttl = f.messageTTL; f.ttl == 0 {
			f.ttl = f.setupTTL
		}
	}
	return f, len(f.messages) > 0 || f.incremental
}
