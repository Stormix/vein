import type { APIRoute } from 'astro';
import { markdownDocs, textFile } from '../../lib/markdown';

export const getStaticPaths = async () => (await markdownDocs()).map(({ id, text }) => ({ params: { id }, props: { text } }));
export const GET: APIRoute = ({ props }) => textFile(props.text, 'text/markdown');
