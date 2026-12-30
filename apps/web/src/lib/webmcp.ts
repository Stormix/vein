import { TOOL } from './mcp';

/** Lets an agent in the reader's browser search the docs, in browsers that support WebMCP. An early standard with two shapes. */
interface Registry {
  registerTool(tool: object): unknown;
}
const { toolManager } = window as { toolManager?: Registry };
const { modelContext } = document as { modelContext?: Registry };

const { name, description, inputSchema, annotations } = TOOL;
const outputSchema = { type: 'object', properties: { content: { type: 'array' } } };
const execute = async ({ query }: { query: string }) => ({ content: [{ type: 'text', text: await (await fetch(`/.well-known/search?q=${encodeURIComponent(query)}`)).text() }] });

if (toolManager) void toolManager.registerTool({ name, naturalLanguageProperties: { description, inputSchema, outputSchema }, annotations, execute });
else void modelContext?.registerTool({ name, description, inputSchema, annotations, execute });
