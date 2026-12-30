package main

import (
	"slices"
	"strconv"
)

// Kinds of change to the cacheable prefix.
const (
	KindModel           = "model-changed"
	KindSystem          = "system-changed"
	KindToolAdded       = "tool-added"
	KindToolRemoved     = "tool-removed"
	KindToolChanged     = "tool-changed"
	KindToolsReordered  = "tools-reordered"
	KindMessageEdited   = "message-edited"
	KindParameters      = "parameters-changed"
	KindAccountSwitched = "account-switched"
)

// Change names one difference from the previous request of a conversation.
type Change struct {
	Kind  string `json:"kind"`
	Label string `json:"label"`
}

// messageKept reports whether message i of the previous request is still cached.
// The last one may gain blocks at its end without losing its prefix.
func messageKept(previous, current []message, i int) bool {
	old, now := previous[i].blocks, current[i].blocks
	if i == len(previous)-1 && len(now) > len(old) {
		now = now[:len(old)]
	}
	return slices.Equal(old, now)
}

func commonMessages(previous, current []message) int {
	n := 0
	for n < len(previous) && n < len(current) && messageKept(previous, current, n) {
		n++
	}
	return n
}

func diagnose(previous, current fingerprint) []Change {
	var changes []Change
	add := func(kind, label string) { changes = append(changes, Change{kind, label}) }
	if previous.model != current.model {
		add(KindModel, previous.model+" -> "+current.model)
	}
	if previous.hasSystem && current.hasSystem {
		for i := 0; i < max(len(previous.system), len(current.system)); i++ {
			if i >= len(previous.system) || i >= len(current.system) || previous.system[i] != current.system[i] {
				add(KindSystem, "system block "+strconv.Itoa(i+1))
				break
			}
		}
	}
	if previous.hasTools && current.hasTools {
		changes = append(changes, diagnoseTools(previous.tools, current.tools)...)
	}
	if previous.incremental || current.incremental {
		return changes
	}
	if previous.toolChoice != current.toolChoice {
		add(KindParameters, "tool_choice")
	}
	if previous.thinking != current.thinking {
		add(KindParameters, "thinking")
	}
	if branches(previous, current) {
		return changes
	}
	// A shorter history that still matches is a rewind, which reads the cache.
	i := commonMessages(previous.messages, current.messages)
	if i < len(previous.messages) && i < len(current.messages) {
		add(KindMessageEdited, "message "+strconv.Itoa(i+1)+" ("+current.messages[i].label+")")
	}
	return changes
}

// branches reports that only the previous request's last message differs: a side
// request, or a rewritten prompt. The history before it stays cached.
func branches(previous, current fingerprint) bool {
	last := len(previous.messages) - 1
	return !previous.incremental && !current.incremental && last > 0 && last < len(current.messages) &&
		commonMessages(previous.messages, current.messages) == last
}

// toolKeys tells apart tools that share a name, such as two unnamed ones of one type.
func toolKeys(tools []tool) []string {
	count := make(map[string]int, len(tools))
	keys := make([]string, len(tools))
	for i, t := range tools {
		count[t.name]++
		keys[i] = t.name + "\x00" + strconv.Itoa(count[t.name])
	}
	return keys
}

func diagnoseTools(previous, current []tool) []Change {
	if slices.Equal(previous, current) {
		return nil
	}
	var changes []Change
	previousKeys, currentKeys := toolKeys(previous), toolKeys(current)
	old := make(map[string]digest, len(previous))
	for i, t := range previous {
		old[previousKeys[i]] = t.sum
	}
	seen := make(map[string]bool, len(current))
	for i, t := range current {
		seen[currentKeys[i]] = true
		if before, ok := old[currentKeys[i]]; !ok {
			changes = append(changes, Change{KindToolAdded, t.name})
		} else if before != t.sum {
			changes = append(changes, Change{KindToolChanged, t.name})
		}
	}
	for i, t := range previous {
		if !seen[previousKeys[i]] {
			changes = append(changes, Change{KindToolRemoved, t.name})
		}
	}
	if len(changes) == 0 {
		changes = append(changes, Change{KindToolsReordered, "tool order"})
	}
	return changes
}

// sameConversation scores how likely current continues previous; zero means it does not.
// Side requests and subagents can share a session ID, so the ID alone is not enough.
func sameConversation(previous, current fingerprint) int {
	sameSystem := slices.Equal(previous.system, current.system)
	sameSetup := sameSystem && slices.Equal(previous.tools, current.tools)
	if current.incremental || previous.incremental {
		// An incremental request may omit what it inherits.
		score := 0
		if (!current.hasSystem || sameSystem) && (!current.hasTools || slices.Equal(previous.tools, current.tools)) {
			score += 2
		}
		if previous.model == current.model {
			score++
		}
		return score
	}
	n := commonMessages(previous.messages, current.messages)
	// One shared opening is not enough when both the model and the system prompt differ.
	if n <= 1 && previous.model != current.model && !sameSystem {
		return 0
	}
	if n > 0 {
		return n + 1
	}
	// An edited first message leaves later messages in place.
	if sameSetup {
		for i := 1; i < min(len(previous.messages), len(current.messages)); i++ {
			if slices.Equal(previous.messages[i].blocks, current.messages[i].blocks) {
				return 1
			}
		}
	}
	return 0
}
