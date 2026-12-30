import { createHash } from 'node:crypto';
import { DESCRIPTION, SKILL } from '../../../lib/skill';

export const GET = () =>
  Response.json({
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [{ name: 'install-vein', type: 'skill-md', description: DESCRIPTION, url: '/.well-known/agent-skills/install-vein/SKILL.md', digest: `sha256:${createHash('sha256').update(SKILL).digest('hex')}` }],
  });
