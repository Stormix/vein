/** What the docs MCP server says about itself. The Worker, the server card and the WebMCP tool share it. */
export const SERVER = { name: 'dev.stormix.vein/docs', version: '1.0.0', title: 'Vein docs' };
export const ABOUT = 'Search the docs of Vein, a code graph and tools for Claude Code and Codex.';
export const TOOL = {
  name: 'search_vein_docs',
  description: 'Search the Vein docs. Returns the matching sections as Markdown.',
  inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Words to look for' } }, required: ['query'] },
  annotations: { readOnlyHint: true },
};

const MODERN = '2026-07-28';
const LEGACY = ['2025-11-25', '2025-06-18'];
const SUPPORTED = [MODERN, ...LEGACY];
const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion';
const CACHED = { ttlMs: 3600000, cacheScope: 'public' };

type Fields = Record<string, unknown>;
const fields = (value: unknown): Fields => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Fields) : {});

/** A name that doesn't fit in a header comes as =?base64?…?= */
function decoded(header: string | null) {
  const encoded = /^=\?base64\?(.*)\?=$/.exec(header ?? '')?.[1];
  if (encoded === undefined) return header;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)));
  } catch {
    return null;
  }
}

/** Answers one MCP message over Streamable HTTP. It keeps no session, and serves clients from before and after 2026-07-28. */
export async function answer(request: Request, search: (query: string) => Promise<string | null>) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const origin = request.headers.get('Origin');
  if (origin !== null && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400 });
  }
  const { jsonrpc, id, method, params: given } = fields(body);
  const known = typeof id === 'string' || typeof id === 'number';
  const fail = (status: number, code: number, message: string, data?: unknown) => Response.json({ jsonrpc: '2.0', id: known ? id : null, error: { code, message, data } }, { status });
  if (jsonrpc !== '2.0' || typeof method !== 'string' || (id !== undefined && !known)) return fail(400, -32600, 'Invalid request');
  if (id === undefined) return new Response(null, { status: 202 });

  const params = fields(given);
  const reply = (result: object) => Response.json({ jsonrpc: '2.0', id, result });
  if (method === 'initialize') {
    const wanted = LEGACY.find((version) => version === params.protocolVersion) ?? LEGACY[0];
    return reply({ protocolVersion: wanted, capabilities: { tools: {} }, serverInfo: SERVER, instructions: ABOUT });
  }

  const version = request.headers.get('MCP-Protocol-Version');
  const declared = fields(params._meta)[VERSION_KEY];
  if (version === null) return fail(400, -32020, 'Header mismatch: MCP-Protocol-Version is missing');
  if (declared !== undefined && declared !== version) return fail(400, -32020, 'Header mismatch: MCP-Protocol-Version does not match the body');
  if (!SUPPORTED.includes(version)) return fail(400, -32022, 'Unsupported protocol version', { supported: SUPPORTED, requested: version });
  const modern = version === MODERN;
  if (modern) {
    if (declared === undefined) return fail(400, -32020, `Header mismatch: the body has no ${VERSION_KEY}`);
    if (request.headers.get('Mcp-Method') !== method) return fail(400, -32020, 'Header mismatch: Mcp-Method does not match the body');
    if (method === 'tools/call' && decoded(request.headers.get('Mcp-Name')) !== params.name) return fail(400, -32020, 'Header mismatch: Mcp-Name does not match the body');
  }
  const complete = (result: object, extra: object = {}) => reply(modern ? { resultType: 'complete', ...result, ...extra } : result);

  if (method === 'server/discover' && modern)
    return complete({ supportedVersions: SUPPORTED, capabilities: { tools: {} }, instructions: ABOUT, _meta: { 'io.modelcontextprotocol/serverInfo': SERVER } }, CACHED);
  if (method === 'ping' && !modern) return reply({});
  if (method === 'tools/list') return complete({ tools: [TOOL] }, CACHED);
  if (method === 'tools/call') {
    if (params.name !== TOOL.name) return fail(200, -32602, `Unknown tool: ${String(params.name)}`);
    const { query } = fields(params.arguments);
    const found = typeof query === 'string' ? await search(query) : null;
    return complete({ content: [{ type: 'text', text: found ?? '`query` needs at least one word of two letters or more.' }], isError: found === null });
  }
  return fail(modern ? 404 : 200, -32601, 'Method not found');
}
