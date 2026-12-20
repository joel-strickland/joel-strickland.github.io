# AGENTS.md

Guidance for anyone editing joelstrickland.dev, whether a person or a coding agent. Read this before changing content, structure, or styles.

## What this site is

The long-term professional home of Joel Strickland: writing, selected work, research, and CV. It should read as a considered, editorial personal site, not a recruitment page or a SaaS landing page. Avoid copy that solicits jobs, consulting work, or customers.

## Stack and deployment

- Static HTML, CSS, and vanilla JavaScript. No build step and no framework. Do not add one without an explicit decision.
- GitHub Pages serves the repository root at `joelstrickland.dev` (see `CNAME`). **Pushing to `main` deploys.** Work on a branch and open a pull request; never push unreviewed changes to `main`.
- Bootstrap 5 CSS is pinned (`5.3.9`) with an SRI hash and supplies the grid and utilities. No Bootstrap JS is loaded.
- Canonical URLs, Open Graph tags, JSON-LD, and `sitemap.xml` use `https://joelstrickland.dev/`. Do not reintroduce `joel-strickland.github.io`, which redirects.

## Repository conventions

- **`.gitignore` is an allow-list** (`/*` followed by `!path`). Any new top-level file or folder must be allow-listed, or Git silently ignores it.
- Shared styles live in `styles.css`. Avoid `<style>` blocks in pages and inline `style=""` attributes.
- `nav.js` injects the header and footer. Links are root-relative (`/`, `/#writing`, `/cv.html`) so pages in subfolders work. Pages in subfolders must also load assets root-relatively (see `404.html`).
- After changing `styles.css` or `nav.js`, bump the `?v=` query string where they are referenced in every page.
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

## Writing

- `writing.js` lists articles. `featured: true` puts one on the homepage; the rest appear as links.
- Original articles may later live at `/writing/<slug>/` as static pages. GitHub Pages' built-in Jekyll (layouts, `jekyll-feed`, `jekyll-sitemap`) is the low-cost option if a publishing workflow becomes worthwhile. Add `sitemap.xml` entries for any new page.

## Scholar automation (preserve it)

`scripts/update_scholar.py` (run weekly by `.github/workflows/update-scholar.yml`, or manually) updates `scholar-data.json` and rewrites fallback numbers with regular expressions. **These anchors must keep matching:**

| File | Anchor |
|---|---|
| `index.html` | `id="publications-counter" data-target="N"…>N+`, `id="citations-counter" …`, `id="years-counter" …` |
| `index.html` | the phrase `N+ publications with N+ citations` |
| `cv.html` | `N+ citations` (meta description and Scholar line), `N+ publications`, `<span id="cv-years">N</span>` |
| `README.md` | `**Citations:** N+`, `**Publications:** N+ articles on Google Scholar`, `**Experience:** N+ years` |

If you change any of these, update the script and dry-run it offline. Copy the repo to a temporary folder, put a stub `scholarly` module on `PYTHONPATH` that returns fixed numbers, run the script, and diff the output.

## Verify before opening a pull request

1. Preview locally: `python3 -m http.server 8000`.
2. Check mobile (390 px), tablet (768 px), and desktop (1,440 px), and look for console errors.
3. Keyboard: Tab through nav, filters, and buttons; focus must be visible; Escape closes the mobile menu.
4. Lighthouse on home and CV, mobile and desktop. Accessibility, best practices, and SEO should stay at 100. Report measured numbers, never estimates.
5. Check every changed link. Some publishers (ScienceDirect, ACS) return 403 to scripts but work in browsers.
6. Print the CV to PDF and check page breaks.
