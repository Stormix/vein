import { COMPARISONS } from '../data/compare';
import { SITE, STATUS, SUMMARY, textFile } from '../lib/markdown';

/** The landing page for an agent, which can't play with the demos. */
export const GET = () =>
  textFile(
    `# Vein

${SUMMARY}

${STATUS}

- **It starts with a map.** The first message brings along which files matter most, what is in them and who uses them.
- **It knows who calls what.** Before changing a function, the agent can ask what depends on it. Anything a language server can't confirm is marked as a guess.
- **It catches mistakes.** When an edit breaks something, the agent finds out right after making it, and can take the edit back in one step.
- **It gets a second opinion.** In a goal loop, a fresh agent reviews the work after each round.
- **It cuts long output.** The agent reads the beginning and the end. The rest waits in a file.
- **It shares notes.** Claude Code and Codex use the same notes about a project.
- **It works in T3 Code.** Run Claude Code or Codex there, and Vein comes along.

## What we've measured

- **Nearly 7 million characters cut.** Vein cut this much tool output on one developer's machine from 29 December 2026 to 1 January 2027, in Claude Code and Codex.
- **From about 20 shell commands to none.** Without Vein's \`look\` tool, Claude Code ran 20 to 22 shell commands to answer one question about a Rust project, over three runs. With \`look\`, it ran none, over two runs.
- **From 16 shell commands to 1.** Codex answered the same question once without \`look\` and once with it.

We didn't grade the answers. Claude Code's runs cost about the same with and without \`look\`. [Read how we counted the commands](${SITE}/docs/measuring.md).

## How Vein compares

${COMPARISONS.map(({ id, name, gist }) => `- [Vein or ${name}?](${SITE}/compare/${id}.md) ${gist}.`).join('\n')}

Docs: ${SITE}/llms.txt
`,
    'text/markdown',
  );
