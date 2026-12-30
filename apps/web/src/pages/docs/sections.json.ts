import { sections } from '../../lib/markdown';

/** What `src/worker.ts` searches. */
export const GET = async () => Response.json(await sections());
