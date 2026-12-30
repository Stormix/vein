/** The kinds of token the site colors. Each is a class in tokens.css. */
export type Kind = 'keyword' | 'type' | 'call' | 'name' | 'text' | 'number' | 'mark' | 'gap' | 'path' | 'plain';

export interface Token {
  kind: Kind;
  text: string;
  /** Where it starts in the source. */
  at: number;
}

const KEYWORDS = new Set('import export from function return const let async await new if else for of in true false null'.split(' '));
const TYPES = new Set(['number', 'string', 'boolean', 'void']);
const CODE = /(?<text>"(?:[^"\\\n]|\\.)*")|(?<number>\b\d[\d_.]*\b)|(?<word>[A-Za-z_$][\w$]*)|(?<gap>…)|(?<space>\s+)|(?<mark>[^\s\w"…]+)/g;
const PLACE = /(?<path>[\w./\\-]+\.(?:ts|mjs|blood)):(?<line>\d+(?::\d+)?)/g;

/** Enough of TypeScript, JSON and TOML for the short pieces on this site. */
export function highlight(source: string, start = 0): Token[] {
  return [...source.matchAll(CODE)].map((match) => {
    const { text, number, word, gap, space } = match.groups!;
    const after = source.slice(match.index + match[0].length);
    const kind: Kind = text ? 'text' : number ? 'number' : gap ? 'gap' : space ? 'plain' : !word ? 'mark' : KEYWORDS.has(word) ? 'keyword' : TYPES.has(word) ? 'type' : /^\s*\(/.test(after) ? 'call' : 'name';
    return { kind, text: match[0], at: start + match.index };
  });
}

/** A line of a reply: `file:line` stands out, and code that follows a place is colored as code. */
export function highlightReply(line: string): Token[] {
  const tokens: Token[] = [];
  let end = 0;
  for (const match of line.matchAll(PLACE)) {
    if (match.index > end) tokens.push({ kind: 'plain', text: line.slice(end, match.index), at: end });
    const { path, line: number } = match.groups!;
    tokens.push({ kind: 'path', text: path, at: match.index }, { kind: 'mark', text: ':', at: match.index + path.length }, { kind: 'number', text: number, at: match.index + path.length + 1 });
    end = match.index + match[0].length;
    if (line[end] === ':') return [...tokens, { kind: 'mark', text: ':', at: end }, ...highlight(line.slice(end + 1), end + 1)];
  }
  if (end < line.length) tokens.push({ kind: 'plain', text: line.slice(end), at: end });
  return tokens;
}

const FILES = 'ts|mjs|blood|json|toml|md|exe|log|sqlite|txt|xml';
const PATH = new RegExp(String.raw`^(?:[~%/\\]?[\w.%~:-]*[/\\][\w.%/\\-]*|[\w-]+(?:\.[\w-]+)*\.(?:${FILES}))$`);
const COMMAND = /^(?:[A-Z_]+=\S+ )?(?:vein|blood|node|knope|npm|npx|pnpm|git|go|curl)(?= )/;
const VARIABLE = /^(?:[A-Z][A-Z0-9]*_[A-Z0-9_]+|[A-Z]+(?==\d))/;

const split = (source: string, pattern: RegExp, kindOf: (text: string) => Kind): Token[] =>
  [...source.matchAll(pattern)].map((match) => ({ kind: kindOf(match[0]), text: match[0], at: match.index }));

/** The folders step back so the name of the file stands out. */
function highlightPath(path: string): Token[] {
  const name = path.search(/[^/\\]+[/\\]?$/);
  const tokens: Token[] = [{ kind: 'path', text: path.slice(name), at: name }];
  return name > 0 ? [{ kind: 'mark', text: path.slice(0, name), at: 0 }, ...tokens] : tokens;
}

/** A command line: the program, its flags, and the values to fill in. */
function highlightCommand(line: string): Token[] {
  const program = COMMAND.exec(line)?.[0] ?? '';
  const rest = split(line.slice(program.length), /\s+|"[^"]*"|--?[a-z][\w-]*|[[\]<>|]+|[^\s[\]<>|]+/g, (word) =>
    /^\s/.test(word) ? 'plain' : PATH.test(word) ? 'path' : /^--?[a-z]/.test(word) ? 'type' : /^(?:"|[A-Z]+$|\d)/.test(word) ? 'text' : /^(?:[[\]<>|]|--$)/.test(word) ? 'mark' : 'name',
  );
  return program ? [{ kind: 'keyword', text: program, at: 0 }, ...rest] : rest;
}

/** A block of commands. Text after two or more spaces explains the command before it. */
const highlightCommands = (source: string) =>
  source.split(/(\n)/).flatMap((line): Token[] => {
    if (line.startsWith('# ')) return [{ kind: 'mark', text: line, at: 0 }];
    if (!COMMAND.test(line)) return [{ kind: 'plain', text: line, at: 0 }];
    const [, command, note] = /^(.*?)(\s{2,}.*)?$/.exec(line)!;
    return [...highlightCommand(command), ...(note ? [{ kind: 'mark' as const, text: note, at: command.length }] : [])];
  });

/** In JSON a string before a colon is a key, so it gets the color of a name. */
const highlightJson = (source: string) =>
  highlight(source).map((token): Token => (token.kind === 'text' && /^\s*:/.test(source.slice(token.at + token.text.length)) ? { ...token, kind: 'name' } : token));

const highlightToml = (source: string) =>
  source.split(/(\n)/).flatMap((line): Token[] => (/^\[.+\]$/.test(line) ? [{ kind: 'type', text: line, at: 0 }] : highlight(line)));

const highlightYaml = (source: string) =>
  source.split(/(\n)/).flatMap((line): Token[] => {
    const [, key, rest] = /^(\s*[\w-]+)(:.*)$/.exec(line) ?? [];
    return key ? [{ kind: 'name', text: key, at: 0 }, ...highlight(rest, key.length)] : highlight(line);
  });

/** Code inside a sentence. A bare name stays one color, so a page full of them stays calm. */
function highlightInline(source: string): Token[] {
  if (COMMAND.test(source)) return highlightCommand(source);
  if (PATH.test(source)) return highlightPath(source);
  if (VARIABLE.test(source)) return split(source, /[A-Z][A-Z0-9_]*|=|[^=]+/g, (part) => (part === '=' ? 'mark' : /^[A-Z]/.test(part) ? 'type' : 'text'));
  if (/^\[.+\]$|["={]/.test(source)) return highlightToml(source);
  return [{ kind: 'name', text: source, at: 0 }];
}

const QUOTE = new RegExp(String.raw`\[vein\]|[\w<>./\\-]+\.(?:${FILES})\b|[^[\w<./\\-]+|[\w<>./\\-]+|\[`, 'g');
const FILE_END = new RegExp(String.raw`\.(?:${FILES})$`);

/** What a tool answered, quoted in a table. Only Vein's own label and the files stand out. */
const highlightQuote = (source: string) =>
  highlightReply(source).flatMap((token): Token[] =>
    token.kind === 'plain' ? split(token.text, QUOTE, (part) => (part === '[vein]' ? 'keyword' : FILE_END.test(part) ? 'path' : 'plain')) : [token],
  );

const ENTITIES: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#34;': '"', '&#39;': "'", '&#x27;': "'", '&#x3C;': '<', '&#x26;': '&', '&amp;': '&' };
const decode = (html: string) => html.replace(/&(?:lt|gt|quot|amp|#34|#39|#x27|#x3C|#x26);/g, (entity) => ENTITIES[entity]);
const encode = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const paint = (tokens: Token[]) => tokens.map(({ kind, text }) => (kind === 'plain' ? encode(text) : `<span class="t ${kind}">${encode(text)}</span>`)).join('');

const BLOCKS: Record<string, (source: string) => Token[]> = { json: highlightJson, toml: highlightToml, yaml: highlightYaml, ts: highlight, text: highlightCommands };

/** Colors the code of a rendered Markdown page, in blocks and in sentences. */
export const highlightCode = (html: string) =>
  html
    .replace(/(<pre><code(?: class="language-(\w+)")?>)([\s\S]*?)(<\/code>)/g, (block, open: string, language = 'text', code: string, close: string) =>
      BLOCKS[language] ? open + paint(BLOCKS[language](decode(code))) + close : block,
    )
    .replace(/(?<!<pre>)<code>([^<]*)<\/code>/g, (_, code: string) => `<code>${paint(highlightInline(decode(code)))}</code>`);

/** Markdown read the quoted output as prose: it curled the quotes, joined the dashes and took `<tour>` for a tag. */
const asPrinted = (html: string) =>
  decode(html.replace(/<\/?code>/g, '`').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/—/g, '---').replace(/–/g, '--'));

/** Splits each result in the coverage tables into its verdict and the output that shows it. */
export const highlightResults = (html: string) =>
  html
    .replace(/<td>works: ([\s\S]*?)<\/td>/g, (_, quote: string) => `<td class="result"><details><summary>Works</summary><samp>${paint(highlightQuote(asPrinted(quote)))}</samp></details></td>`)
    .replace(/<td>(?=not (?:shown|applicable))/g, '<td class="result grey">');
