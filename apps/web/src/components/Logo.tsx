/** The ring and one red thread, as in `public/favicon.svg` but without its background. */
export const Logo = () => (
  <svg className="logo" viewBox="2 2 28 28" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="16" cy="16" r="11.5" />
    <path stroke="#df1f3a" strokeWidth="2.6" d="M5 13C13 14 15 17 16 27M5 13c9 1 14 0 19.5-6" />
    <circle cx="5" cy="13" r="2.6" fill="#fff" stroke="none" />
  </svg>
);

/** The logo and the name, as they stand at the top of a page. */
export const Wordmark = () => (
  <span className="wordmark">
    <Logo />
    Vein
  </span>
);
