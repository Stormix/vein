interface Comparison {
  id: string;
  name: string;
  description: string;
  /** What the other product is, in one line for the front page. */
  gist: string;
  /** The difference that decides it, before any detail. */
  lead: string;
  /** What is compared, Vein's answer, the other's answer. */
  rows: [string, string, string][];
  pickVein: string[];
  pickOther: string[];
  together: string;
  /** Public pages of the other product. Every claim about it comes from one of these. */
  sources: { title: string; url: string }[];
  checked: string;
}

export const COMPARISONS: Comparison[] = [
  {
    id: 'empryo',
    name: 'Empryo',
    gist: 'Empryo is a coding agent of its own, for many models',
    description: 'Empryo is a coding agent of its own. Vein adds a code graph, checks and shared notes to Claude Code and Codex. See what each one does and which fits you.',
    lead: 'Empryo is a coding agent. Vein adds to the ones you may already have, Claude Code and Codex.',
    rows: [
      ['What you work in', 'Claude Code or Codex, in the terminal or in T3 Code', 'Empryo’s own desktop app or terminal, or an editor that speaks ACP'],
      ['Models', 'Whatever Claude Code or Codex runs', 'ChatGPT, Copilot, Grok and other accounts, API keys, or local models'],
      ['Runs on', 'Windows x64, Linux x86-64 and macOS on Apple silicon', 'Windows x64, macOS and Linux'],
      ['From your phone', 'Yes, through T3 Code', 'Yes, on iPhone, iPad, Apple Watch and Android'],
      ['Map of your code', 'Yes. Callers are marked as confirmed or as a guess', 'Yes, called the Genome'],
      ['Edits by name', 'Yes, plus renames through a language server', 'Yes in TypeScript and JavaScript, plus renames through a language server'],
      ['After an edit', 'New errors go straight to the agent', 'Runs typecheck, lint and tests, and fixes what fails'],
      ['Memory', 'Notes per project, shared by Claude Code and Codex', 'Per project, or for all of your projects'],
      ['A fresh reviewer', 'Yes, in a goal loop', 'Yes, in a goal loop'],
      ['An agent that leads other agents', 'No', 'Yes, called Mito'],
      ['License', 'Free and open source, AGPL-3.0', 'Free, also at work. Not open source'],
    ],
    pickVein: ['You want to stay in Claude Code or Codex, on their own or in T3 Code.', 'You switch between the two and want them to share notes.', 'You want your tools to be open source.'],
    pickOther: ['You’re on a Mac or Linux.', 'You want to choose from many models, or run one locally.', 'You want one agent to lead several others.'],
    together: 'Empryo doesn’t run Claude Code or Codex inside it, so on any one task you pick one or the other. You can use both on the same project.',
    sources: [
      { title: 'Empryo’s README', url: 'https://github.com/proxysoul/Empryo' },
      { title: 'FAQ', url: 'https://empryo.com/docs/faq' },
      { title: 'Subscriptions', url: 'https://empryo.com/docs/providers/subscriptions' },
      { title: 'Memory', url: 'https://empryo.com/docs/tools/memory' },
      { title: 'Goal loop', url: 'https://empryo.com/docs/agents/goal-loop' },
      { title: 'Empryo and Conductor', url: 'https://empryo.com/compare/conductor-alternative' },
      { title: 'T3 Code’s README', url: 'https://github.com/pingdotgg/t3code' },
    ],
    checked: '30 December 2026',
  },
  {
    id: 'graphify',
    name: 'Graphify',
    gist: 'Graphify is a graph of code and documents, for many agents',
    description: 'Graphify maps code, docs, PDFs and video for more than 20 coding assistants. Vein maps code, then helps Claude Code and Codex change it. See which fits you.',
    lead: 'Both give your agent a graph of your code. Graphify also maps your documents, and works with far more agents. Vein stays with the agent while it edits.',
    rows: [
      ['Works with', 'Claude Code and Codex, also in T3 Code. Other MCP clients get the tools only', 'Claude Code, Codex, Cursor, Gemini CLI, Copilot and more than 20 others'],
      ['Runs on', 'Windows x64, Linux x86-64 and macOS on Apple silicon', 'Windows, macOS and Linux, with Python'],
      ['What goes in the graph', 'Code. No PDFs, images or video', 'Code in about 40 languages, docs, PDFs, images, audio and video'],
      ['How sure it is', 'Callers are confirmed by a language server, or marked as a guess', 'Links are marked as read from the source, or as inferred'],
      ['Keeping up with changes', 'A service watches your project', 'Rebuild it yourself, on each commit, or with a watch command'],
      ['How the agent gets it', 'A map comes with your first message, and tools answer the rest', 'A hook or an instruction file points the agent to the graph'],
      ['A graph you can look at', 'No', 'Yes, a page you can click through'],
      ['Past versions of the graph', 'No', 'Yes, if you turn history on'],
      ['Edits, renames and undo', 'Yes', 'Not among its listed tools'],
      ['New errors after an edit', 'Yes', 'Not among its listed tools'],
      ['Pull requests', 'No', 'Yes, it shows what a pull request affects'],
      ['License', 'Free and open source, AGPL-3.0', 'Free and open source, Apache-2.0. There’s also a hosted version'],
    ],
    pickVein: ['You want help with the edit too: renames, undo, and new errors as they appear.', 'You use both Claude Code and Codex, and want them to share notes.', 'You want callers checked by a language server.'],
    pickOther: ['You’re on a Mac or Linux.', 'You use Cursor, Gemini CLI or another agent.', 'Your answers are in PDFs, diagrams or recordings as well as code.', 'You want to see the graph, or share it with your team.'],
    together: 'Both add to your agent, so you could install both. We haven’t tested them side by side.',
    sources: [{ title: 'Graphify’s README', url: 'https://github.com/Graphify-Labs/graphify' }],
    checked: '30 December 2026',
  },
  {
    id: 'spannercg',
    name: 'SpannerCG',
    gist: 'SpannerCG is Google’s code graph for teams with many repos',
    description: 'SpannerCG is Google’s code graph for teams, shared from Spanner. Vein keeps a graph of the code on your machine and helps your agent change it. See which fits you.',
    lead: 'SpannerCG, from Google, gives a whole team one graph of all its repos. Vein gives you one of the code in front of you, with the changes you haven’t committed.',
    rows: [
      ['Made for', 'One developer, on their own machine', 'A team, with a platform team that runs the graph'],
      ['Works with', 'Claude Code and Codex, also in T3 Code. Other MCP clients get the tools only', 'Claude Code, Codex, Cursor, Gemini CLI, Antigravity, opencode, Kiro and other MCP clients'],
      ['Where the graph lives', 'On your machine', 'In your Google Cloud Spanner, or on your machine with Spanner Omni in Docker'],
      ['What you set up', 'One install', 'A Spanner instance and an index of each repo. After that, each engineer connects once'],
      ['Changes you haven’t committed', 'In the graph. A service watches your project', 'Not in the graph. It shows the last commit that was indexed'],
      ['Questions across repos', 'No, one project at a time', 'Yes, also for repos you haven’t cloned'],
      ['How sure it is', 'Callers are confirmed by a language server, or marked as a guess', 'Exact with an index from your build, matched by name without one'],
      ['What the agent gets', 'A map with your first message, and 34 tools', 'One tool that returns code, call paths and what depends on them, and one that lists repos'],
      ['Edits, renames and undo', 'Yes', 'Not among its listed tools'],
      ['New errors after an edit', 'Yes', 'Not among its listed tools'],
      ['Shared notes', 'Yes, between Claude Code and Codex', 'Not among its listed tools'],
      ['License', 'Free and open source, AGPL-3.0', 'Free and open source, MIT. You need Spanner to run it'],
    ],
    pickVein: ['You work alone, or don’t want to run a database for this.', 'You want the graph to know about the edit your agent just made.', 'You want help with the edit too: renames, undo, and new errors as they appear.'],
    pickOther: ['Your code is spread over many repos, and your agent needs to follow calls between them.', 'You want your whole team to use one graph.', 'You already use Google Cloud.'],
    together: 'They answer different questions, one about all of your repos and one about the code you’re changing, so you could install both. We haven’t tested them side by side.',
    sources: [
      { title: 'SpannerCG’s README', url: 'https://github.com/cloudspannerecosystem/spannercg' },
      { title: 'Use SpannerCG with your AI agent', url: 'https://github.com/cloudspannerecosystem/spannercg/blob/main/using-spannercg.md' },
      { title: 'Google’s announcement', url: 'https://cloud.google.com/blog/products/databases/cut-ai-coding-agent-token-costs-with-code-graphs-on-spanner' },
    ],
    checked: '30 December 2026',
  },
];

export const compareUrl = (id: string) => `/compare/${id}/`;
export const NO_BENCHMARK = 'We haven’t run them against each other, so there are no speed or cost numbers here.';
