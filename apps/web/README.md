# Website

The site at vein.stormix.dev: Astro pages with React for the parts you can play with. It has its own packages and doesn't need Blood.

```text
pnpm install
pnpm dev          local server
pnpm check        types, build and a Wrangler dry run
pnpm preview      the built site, served by Wrangler with the real headers
pnpm run deploy   build and publish to vein.stormix.dev by hand
```

- Cloudflare builds and publishes the site when `main` changes `apps/web`, `docs` or `tests/e2e/coverage.md`.
  The `vein-site` Worker runs `pnpm build`, then `pnpm exec wrangler deploy`, from `/apps/web`. Other branches are not built.
- Until there is a release, the page says Vein isn't out. When the first one is public on GitHub, set `OUT` to `true` in `src/data/release.ts`.
- `public/install.ps1` installs the latest release on Windows, and `public/install.md` tells a coding agent how to do it. The script expects the files that `blood run veindev.main -- release` makes. Set `VEIN_INSTALL_FROM` to try it against another address.
- The docs pages are built from `docs/` and `tests/e2e/coverage.md` in this repo. `src/lib/docs.ts` lists them.
- The diagrams are SVG files in `docs/media`. GitHub shows them as images, and the site puts them in the page (`src/lib/diagrams.ts`) so they use its fonts. Use attributes in them, not `<style>`, which the site blocks.
- `src/data/graph.json` is Vein's graph of its own code: each function with its file, line and callers, matched by name. The ring draws it.
- The replies in the demos are Vein's own words about a small sample project, a blood bank (`src/data/bank.ts`). Capture them again when Vein's wording changes.
- The review in "Says who?" is a real run of the goal loop on a change that was left half-finished on purpose. Don't edit what the reviewers said.
- The frame around the docs (layout, drawer, search) is Fumadocs, in our colors. The sidebar is ours: `src/components/Sidebar.tsx`. The text comes from `docs/` through our own renderer. Only the docs load Fumadocs and Tailwind.
- The film on the front page is `docs/media/vein.mp4`, the one the README links to. `src/worker.ts` sends it in parts, which Safari needs. When the film changes, make a new `src/assets/film.webp` from its first second.
- To add a page to the docs, add it to `DOCS` in `src/lib/docs.ts`, to the icons in `Sidebar.tsx` and to the pattern in `src/content.config.ts`.
- The pages under `/compare/` come from `src/data/compare.ts`. Say only what the other product's public pages say, link them, and update `checked` when you read them again.
- For agents, the build writes `llms.txt`, `llms-full.txt`, `sitemap.xml`, a skill that installs Vein, and every page as Markdown. `src/worker.ts` returns that Markdown to a client that asks for `text/markdown`, and answers `/.well-known/search?q=`.
- `/mcp` is a small MCP server with that search as its only tool (`src/lib/mcp.ts`). It is not Vein's own server, which runs on the user's machine. `/.well-known/ai-catalog.json` and `/.well-known/api-catalog` list what agents can use here, with a server card at `/mcp/server-card` and the search in `/openapi.json`. When one of these changes, check the others.
- The Content-Security-Policy allows no inline styles, so don't put `style` attributes in the markup. The docs allow them, because Fumadocs needs them, and one `<style>` by its hash. If the console reports a blocked style after an update, change that hash in `src/lib/csp.ts`.

The fonts, Special Gothic and Commit Mono, are under the SIL Open Font License 1.1.
