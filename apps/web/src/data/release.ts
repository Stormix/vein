/**
 * Whether the site shows how to install Vein. With false it says that Vein isn't out yet.
 * The install command only works once a release is public on GitHub.
 */
const OUT = true;
export const RELEASED = OUT || import.meta.env.PUBLIC_RELEASED === 'yes';
