# AGENTS.md

Guidance for anyone editing joelstrickland.dev, whether a person or a coding agent. Read this before changing content, structure, or styles.

## What this site is

The long-term professional home of Joel Strickland: writing, selected work, research, and CV. It should read as a considered, editorial personal site, not a recruitment page or a SaaS landing page. Avoid copy that solicits jobs, consulting work, or customers.

## Stack and deployment

- Static HTML, CSS, and vanilla JavaScript, with no framework. Do not add one without an explicit decision.
- A small Python build script, `scripts/build_site.py`, renders the content in `_content/` (site details, portfolio, writing) into static HTML. Its output is committed; nothing is built or run on the server. See README.md for setup and commands.
- GitHub Pages serves the repository root at `joelstrickland.dev` (see `CNAME`). **Pushing to `main` deploys.** Work on a branch and open a pull request; never push unreviewed changes to `main`.
- GitHub Pages runs Jekyll over the repository, which publishes any Markdown file as a page. Keep Markdown sources in folders starting with `_` (such as `_content/`), which Jekyll does not publish.
- Bootstrap 5 CSS is pinned (`5.3.9`) with an SRI hash and supplies a few utilities. No Bootstrap JS is loaded.
- Canonical URLs, Open Graph tags, JSON-LD, and `sitemap.xml` use `https://joelstrickland.dev/`. Do not reintroduce `joel-strickland.github.io`, which redirects.

## Repository conventions

- **`.gitignore` is an allow-list** (`/*` followed by `!path`). Any new top-level file or folder must be allow-listed, or Git silently ignores it.
- Shared styles live in `styles.css`. Avoid `<style>` blocks in pages and inline `style=""` attributes.
- The header, footer, profile and contact links, homepage writing and selected work, and the portfolio and writing lists are generated between `<!-- build:NAME -->` and `<!-- /build:NAME -->` markers. Change their source in `_content/` (or the renderer in `scripts/build_site.py`), then run the build; hand edits inside the markers are overwritten.
- Links and assets are root-relative (`/`, `/writing/`, `/cv.html`, `/styles.css`) so pages in subfolders work.
- The build sets the `?v=` cache-busting hashes for `styles.css` and the JavaScript files; do not edit them by hand.
- JavaScript only enhances working HTML: without it, navigation, every list entry, and every loop stage remain visible.
- Run `python scripts/build_site.py --check` and `python -m unittest discover -s scripts/tests` before opening a pull request; the "Check site" workflow runs both.
- Images go in `assets/images/`, sized for display (the hero photo is 300 px for a 150 px slot). Do not ship multi-megabyte originals.

## Design principles

- Extend the editorial language of the top of the homepage: thin top rules, generous but not excessive spacing, plain typography. Avoid card grids with glows, gradients, decorative icons, and infinite animations.
- Colour tokens: `--accent` (`#2FA4A9`) is decorative only (rules, markers, borders). Use `--accent-strong` (`#1C7A7F`) for text and filled buttons; it passes WCAG AA.
- Use an eyebrow `.section-label` only when it adds information beyond the heading.
- Use sentence case for headings. Hover and lift effects belong only on elements that are links or buttons.
- Respect `prefers-reduced-motion` (handled globally in `styles.css`).

## Content and accuracy rules

- **Never invent** experience, metrics, dates, quotes, article content, images, or claims. Every factual statement should trace to the CV, a linked public source, or Joel's explicit confirmation.
- Distinguish Joel's own contribution ("My role") from team, company, or customer results ("Project outcome", "Outcome"). Company figures such as Intellegens' ARR growth must be described as company outcomes.
- Some claims have specific agreed wording (titles, grant details, commercial figures, project status). If `AGENTS.local.md` exists, follow it; otherwise do not change the wording of existing claims without asking Joel.
- British English with Oxford commas. Prefer direct, precise language over buzzwords and self-promotion.
- Use rounded figures ("10+ years"), not false precision.
- **Privacy:** never publish credentials, private personal or family data, confidential customer details, or employer IP.
- **Human approval is required** for biographical changes, new public articles, anything sensitive, and any new public AI endpoint or paid integration.

## Writing and portfolio

- Each writing entry is a Markdown file in `_content/writing/`. External entries (LinkedIn, Intellegens) link out; original articles (`kind: original`) are rendered to `/writing/<slug>/`. `homepage: featured` or `secondary` places an entry on the homepage.
- `status: draft` entries never reach the generated site, sitemap, or feed. Preview them with `--preview DIR` (see README.md). Publishing a new article still needs Joel's approval.
- Only use a `date` that is the real publication date; otherwise use `year`, or neither.
- Do not present others' writing as Joel's. Use `authorship: coverage` or `unconfirmed` with a visible `credit` label unless his byline is confirmed.
- Grant, customer, and partner details stay off the site unless they are public or Joel confirms he may disclose them.
- `sitemap.xml` and `feed.xml` are generated. The feed exists only once an original article is published.
- `_content/portfolio.yml` is the single source for `/portfolio/` and the homepage "Selected work" cards. Keep "My role" separate from team or customer outcomes, and give every entry a public source where one exists.

## Scholar automation (preserve it)

`scripts/update_scholar.py` (run weekly by `.github/workflows/update-scholar.yml`, or manually) updates `scholar-data.json` and rewrites fallback numbers with regular expressions. **These anchors must keep matching:**

| File | Anchor |
|---|---|
| `index.html` | `id="publications-counter">N+`, `id="citations-counter">N+`, `id="years-counter">N+` (credibility strip) |
| `index.html` | the phrase `N+ publications with N+ citations` |
| `cv.html` | `N+ citations` (meta description and Scholar line), `N+ publications`, `<span id="cv-years">N</span>` |
| `README.md` | `**Citations:** N+`, `**Publications:** N+ articles on Google Scholar`, `**Experience:** N+ years` |

If you change any of these, update the script and dry-run it offline. Copy the repo to a temporary folder, put a stub `scholarly` module on `PYTHONPATH` that returns fixed numbers, run the script, and diff the output.

## Verify before opening a pull request

1. Build (`python scripts/build_site.py`), run the tests, and preview locally: `python3 -m http.server 8000`.
2. Check 320, 390, 768, 1,024, and 1,440 px widths for overflow, and look for console errors. Check with JavaScript disabled and with reduced motion.
3. Keyboard: Tab through nav, filters, loop stages (arrow keys move between them), and buttons; focus must be visible; Escape closes the mobile menu.
4. Lighthouse on home and CV, mobile and desktop. Accessibility, best practices, and SEO should stay at 100. Report measured numbers, never estimates.
5. Check every changed link. Some publishers (ScienceDirect, ACS) return 403 to scripts but work in browsers.
6. Print the CV to PDF and check page breaks.
