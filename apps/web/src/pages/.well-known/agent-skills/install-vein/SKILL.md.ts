import { textFile } from '../../../../lib/markdown';
import { SKILL } from '../../../../lib/skill';

export const GET = () => textFile(SKILL, 'text/markdown');
