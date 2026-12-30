import { readFile } from 'node:fs/promises';

/** The film from the README, so there is one copy of it. `src/worker.ts` sends it in parts. */
export const GET = async () => new Response(new Uint8Array(await readFile('../../docs/media/vein.mp4')), { headers: { 'Content-Type': 'video/mp4' } });
