import install from '../../public/install.md?raw';

export const DESCRIPTION = 'Install Vein, a code graph and tools for Claude Code and Codex, on the user\'s Windows machine. Use when the user asks to set up or remove Vein.';
/** The install instructions, as a skill an agent can pick up from the site. */
export const SKILL = `---\nname: install-vein\ndescription: ${DESCRIPTION}\n---\n\n${install}`;
