# joelstrickland.dev

Personal website of Joel Strickland, PhD, CEng, Deployed Engineer at LangChain.

**Live site:** [joelstrickland.dev](https://joelstrickland.dev/)

## Profile

- **Position:** Deployed Engineer at LangChain (founding EMEA team)
- **Experience:** 10+ years in ML/AI (research + industry)
- **Publications:** 30+ articles on Google Scholar
- **Citations:** 409+

> The Scholar figures above and on the site are refreshed by `scripts/update_scholar.py` (see below).

## Stack

Static HTML, CSS, and vanilla JavaScript on GitHub Pages. Bootstrap 5 CSS (pinned, with SRI) supplies a few utilities; Inter comes from Google Fonts. Pushing to `main` deploys, so work on a branch and open a pull request.

A small Python build script (`scripts/build_site.py`) turns the content in `_content/` into static HTML. Its output is committed, so GitHub Pages still serves plain files and nothing runs on the live site. Folders starting with `_` are not published by GitHub Pages.

## Structure

| Path | Purpose |
|---|---|
| `index.html` | Homepage: hero, credibility figures, production loop, featured writing, selected work, career, expertise, about, contact |
| `writing/index.html` | Writing index with topic filter and search |
| `writing/<slug>/index.html` | Original articles (generated; none published yet) |
| `portfolio/index.html` | Full portfolio with type filter and search |
| `learn/index.html`, `_content/learn.yml` | Learning catalogue and connections to published work |
| `learn/agent-engineering/index.html`, `learn/lab.js` | Accelerate and Scale, including the simulated refund investigation |
| `_templates/lifecycle.html`, `stages.html`, `controls.html`, `governance.html` | Shared lifecycle fragments |
| `cv.html` | Full CV, printable (Print / Save as PDF) |
| `404.html` | Not-found page |
| `_content/site.yml` | Name, email, profile links, and navigation |
| `_content/portfolio.yml` | Portfolio entries and the homepage "Selected work" cards |
| `_content/writing/*.md` | Writing entries: external (LinkedIn, Intellegens) and original articles |
| `_templates/article.html` | Layout for original articles |
| `scripts/build_site.py` | Build script; `scripts/tests/` holds its tests |
| `styles.css` | Design tokens and all shared styles |
| `nav.js`, `loop.js`, `filter.js`, `article.js`, `stats.js`, `career.js` | Mobile menu, production loop, list filters, article copy buttons, credibility-figure count-up, career timeline animation |
| `assets/images/` | Resized headshot and the social sharing image |
| `headshot.jpeg` | Original photo (kept for existing share previews and JSON-LD) |
| `scholar-data.json`, `scripts/update_scholar.py` | Google Scholar totals and the script that refreshes them |
| `.github/workflows/` | Weekly Scholar update; build check on pull requests |
| `robots.txt`, `sitemap.xml`, `feed.xml` | Crawling and indexing (`sitemap.xml` and `feed.xml` are generated) |
| `AGENTS.md` | Conventions and guardrails for anyone (human or agent) editing the site |

`.gitignore` is an allow-list: new top-level files or folders must be added to it or Git will ignore them.

## Build and preview

One-time setup (Python 3.9 or later):

```bash
python3 -m venv .venv
.venv/bin/pip install -r scripts/requirements.txt
```

After changing anything in `_content/`, `_templates/`, `styles.css`, or the JavaScript files:

```bash
.venv/bin/python scripts/build_site.py          # update generated HTML
.venv/bin/python -m unittest discover -s scripts/tests
python3 -m http.server 8000                      # open http://localhost:8000/
```

`--check` reports stale files without writing; the "Check site" workflow runs it on every pull request. The build also updates the `?v=` cache-busting hashes, so they never need bumping by hand.

Generated HTML sits between `<!-- build:NAME -->` and `<!-- /build:NAME -->` comments. Edit the source in `_content/` rather than the HTML inside those markers; everything outside them is hand-written and edited directly.

## Maintaining Learn

Edit the shared lifecycle in `_templates/` and the exercise text outside build markers in `learn/agent-engineering/index.html`. The lab’s client-side examples use synthetic data. They make no model calls. Check product names, plan limits, and release stages against the linked public documentation before publication.

For another complete module, create `learn/<slug>/index.html` with its own title, description, canonical URL, social image, header and footer markers, and a `<slug>-related` build region. Register the slug, topic, title, description, and preview template in `_content/learn.yml`. The optional `writing` and `portfolio` lists use published slugs and work IDs. They generate reciprocal links. The optional `fragments` list names shared build regions in the page. Add any new scripts to `ASSETS` in the builder. Rebuild and commit the generated output.

Keep planned modules out of the catalogue until ready. Prioritise adaptive design of experiments and Bayesian optimisation next. The research cards currently link to existing work.

## Publishing an original article

1. Create `_content/writing/<slug>.md`. The file name must match the slug (lowercase, hyphenated):

   ```markdown
   ---
   title: A clear, specific title
   slug: a-clear-specific-title
   kind: original
   status: draft
   description: One or two sentences used on the index, in search results, and in social previews.
   date: 2027-01-15
   topics: [Evaluation and observability]
   # Optional:
   # updated: 2027-02-01
   # homepage: featured        # or secondary; set `order` to position it
   # order: 1
   # image: /assets/images/a-real-diagram.png
   # image_alt: What the image shows
   # linkedin_url: https://www.linkedin.com/feed/update/...
   # related: [another-slug]
   # toc: true                 # default: shown when there are 3+ sections
   # math: true                # loads KaTeX for \( \) and \[ \] notation
   ---

   Opening paragraph.

   ## First section
   ```

2. Write the body in Markdown. Use `##` and `###` for headings (the title is the page's only H1). Supported: fenced code blocks with a language for highlighting, tables, footnotes for references (`[^1]`), images with `{ width="800" height="450" }` to prevent layout shift, captions with a `/// caption` block after an image, and maths when `math: true`. Raw HTML is shown as text, not rendered.
3. Preview the draft without adding it to the site:

   ```bash
   .venv/bin/python scripts/build_site.py --preview ../site-preview
   python3 -m http.server 8001 -d ../site-preview   # open http://localhost:8001/writing/<slug>/
   ```

   The preview is a full copy of the site with drafts included, marked "Draft preview" and `noindex`. Drafts never appear in the repository's generated pages, the sitemap, or the feed. The repository is public, so keep unfinished drafts uncommitted or on a private branch.
4. To publish, set `status: published`, run the build, check the page, and commit the Markdown together with the generated files. The build adds the article to the writing index, `sitemap.xml`, and `feed.xml`, and creates `feed.xml` (and its `<link>` tags) with the first original article.
5. Share it on LinkedIn, linking back to the article, and add the post URL as `linkedin_url` if you want a discussion link on the page.

External articles use the same files with `kind: external`, `external_url`, and `source_label` (for example `LinkedIn post`) and no body. Entries not written by Joel need `authorship: coverage` (about his work) or `authorship: unconfirmed` (no confirmed byline), plus a visible `credit` label such as `Company publication`; they cannot be featured on the homepage. Use `date` only when the real publication date is known, or `year` when only the year is; undated entries are ordered by `order`.

## Adding a portfolio entry or case study

Add an entry to `_content/portfolio.yml` (its header documents every field), then run the build. For example:

```yaml
- id: example-project
  kinds: [casestudy]
  title: Short descriptive title
  meta: Organisation · Customer case study · 2027
  url: https://example.org/public-case-study
  facts:
    - label: Problem
      text: What needed solving.
    - label: My role
      text: What I personally did.
    - label: Approach
      more: true
      text: How it was done.
    - label: Outcome
      text: The reported team or customer result, attributed to its source.
  sources:
    - label: case study
      url: https://example.org/public-case-study
```

Kinds are `casestudy`, `publication`, `grant`, `software`, `webinar`, and `talk` (writing comes from `_content/writing/`). Each entry gets an anchor at `/portfolio/#<id>`. Keep the problem, role, and outcome visible. Use `more: true` on supporting facts to group them with sources under “Project details”. To feature an entry on the homepage, add a `home` block with `order`, `meta`, and a one-sentence `summary`. Put further context in `home.detail`.

## Scholar automation

`scripts/update_scholar.py` writes `scholar-data.json` and updates the figures in `index.html`, `cv.html`, and this README. The GitHub Actions workflow runs it weekly. Google Scholar often blocks GitHub-hosted runners, so a run may fail; failures are reported rather than hidden. To update manually:

```bash
pip install scholarly free-proxy
python scripts/update_scholar.py
```

## Licence

- **Code:** MIT (HTML, CSS, JavaScript). See [LICENSE](LICENSE).
- **Content:** All rights reserved (text, images, case studies, professional materials).

## Contact

Contact details and profile links are managed in [`_content/site.yml`](_content/site.yml); the CV header lists them separately in `cv.html`.

- **Email:** joel@joelstrickland.dev
- **LinkedIn:** [linkedin.com/in/joel-strickland](https://linkedin.com/in/joel-strickland)
- **Google Scholar:** [Profile](https://scholar.google.com/citations?user=G7DjT5kAAAAJ)
- **ResearchGate:** [Joel-Strickland](https://www.researchgate.net/profile/Joel-Strickland)
