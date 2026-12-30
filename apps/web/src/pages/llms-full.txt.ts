import { markdownDocs, textFile } from '../lib/markdown';

export const GET = async () => textFile((await markdownDocs()).map(({ text }) => text).join('\n---\n\n'));
