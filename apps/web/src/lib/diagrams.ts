const FILES = import.meta.glob<string>('../../../../docs/media/*.svg', { query: '?raw', import: 'default', eager: true });

/** The docs show their diagrams as images. Here they go into the page, where they get the site's fonts. */
export const withDiagrams = (html: string) =>
  html.replace(/<p>\s*(<img [^>]*>)\s*<\/p>/g, (_, image: string) => {
    const said = image.replaceAll('&quot;', '"');
    const name = /([\w-]+)\.svg/.exec(said)?.[1];
    const alt = /"alt":"([^"]*)"/.exec(said)?.[1];
    const svg = FILES[`../../../../docs/media/${name}.svg`];
    if (!svg || !alt) throw new Error(`The docs have an image the site can't show: ${image}`);
    return `<div class="wide">${svg.replace('<svg ', `<svg role="img" aria-label="${alt}" `)}</div>`;
  });
