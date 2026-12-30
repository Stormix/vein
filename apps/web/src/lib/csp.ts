import type { APIContext } from 'astro';

/**
 * Fumadocs places its columns and menus with style attributes, and Base UI adds one <style> to hide scrollbars.
 * The rest of the site allows neither. A new version of Base UI may need a new hash; the browser's console names it.
 */
export function allowFumadocs(csp: APIContext['csp']) {
  csp?.insertStyleResource({ resource: "'unsafe-inline'", kind: 'attribute' });
  csp?.insertStyleHash('sha256-oqqoJXYjm00P60AyVjP+k2DB1h8xACdejX3s6ewYTEc=');
}
