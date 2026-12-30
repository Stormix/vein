// A made-up language server for tests. It knows `function NAME` definitions and finds uses by word.
const docs = new Map();

function send(message) {
  const body = JSON.stringify({ jsonrpc: "2.0", ...message });
  process.stdout.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
}

function find(text, pattern) {
  return text.split("\n").flatMap((line, number) =>
    [...line.matchAll(pattern)].map((match) => ({
      name: match[1],
      range: {
        start: { line: number, character: match.index },
        end: { line: number, character: match.index + match[0].length },
      },
      whole: { start: { line: number, character: 0 }, end: { line: number, character: line.length } },
    })),
  );
}

function symbols(uri) {
  return find(docs.get(uri), /(?<=function )(\w+)/g).map(({ name, range, whole }) => ({
    name,
    kind: 12,
    range: whole,
    selectionRange: range,
  }));
}

function references({ textDocument, position }) {
  const at = symbols(textDocument.uri).find((s) => s.selectionRange.start.line === position.line);
  return [...docs].flatMap(([uri, text]) =>
    find(text, new RegExp(`\\b(${at.name})\\b`, "g")).map(({ range }) => ({ uri, range })),
  );
}

function handle({ id, method, params }) {
  if (method === "initialize") return send({ id, result: { capabilities: {} } });
  if (method === "textDocument/didOpen") {
    const { uri, text, version } = params.textDocument;
    docs.set(uri, text);
    return send({ method: "textDocument/publishDiagnostics", params: { uri, version, diagnostics: [] } });
  }
  if (method === "textDocument/documentSymbol") return send({ id, result: symbols(params.textDocument.uri) });
  if (method === "textDocument/references") return send({ id, result: references(params) });
  if (method === "exit") process.exit(0);
  if (id !== undefined) send({ id, result: null });
}

let buffer = Buffer.alloc(0);
process.stdin.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  for (;;) {
    const end = buffer.indexOf("\r\n\r\n");
    if (end < 0) return;
    const length = Number(/Content-Length: (\d+)/.exec(buffer.slice(0, end))[1]);
    if (buffer.length < end + 4 + length) return;
    const body = buffer.slice(end + 4, end + 4 + length).toString();
    buffer = buffer.slice(end + 4 + length);
    handle(JSON.parse(body));
  }
});
process.stdin.on("end", () => process.exit(0));
