# joelstrickland.dev

Personal website of Joel Strickland, PhD, CEng, Deployed Engineer at LangChain.

**Live site:** [joelstrickland.dev](https://joelstrickland.dev/)

## Profile

- **Position:** Deployed Engineer at LangChain (founding EMEA team)
- **Experience:** 10+ years in ML/AI (research + industry)
- **Publications:** 30+ articles on Google Scholar
- **Citations:** 380+

> The Scholar figures above and on the site are refreshed by `scripts/update_scholar.py` (see below).

## Stack

Static HTML, CSS, and vanilla JavaScript on GitHub Pages, with no build step. Bootstrap 5 CSS (pinned, with SRI) supplies the grid; Inter comes from Google Fonts. Pushing to `main` deploys.

## Structure

| Path | Purpose |
|---|---|
| `index.html` | Homepage: production loop, writing, selected work, numbers, about, expertise, portfolio, contact |
| `cv.html` | Full CV, printable (Print / Save as PDF) |
| `404.html` | Not-found page (root-relative assets so it works at any path) |
| `styles.css` | Design tokens and all shared styles |
| `nav.js` | Shared navigation and footer (root-relative links) |
| `writing.js` | Selected articles; `featured: true` shows a card on the homepage |
| `config.js` | Contact details and social links |
| `assets/images/` | Resized headshot and the social sharing image |
| `headshot.jpeg` | Original photo (kept for existing share previews and JSON-LD) |
| `scholar-data.json` | Google Scholar totals, read by the homepage counters |
| `scripts/update_scholar.py` | Fetches Scholar totals and updates the JSON and fallback numbers |
| `.github/workflows/update-scholar.yml` | Weekly run of the Scholar script |
| `robots.txt`, `sitemap.xml` | Crawling and indexing |
| `AGENTS.md` | Conventions and guardrails for anyone (human or agent) editing the site |

`.gitignore` is an allow-list: new top-level files or folders must be added to it or Git will ignore them.

## Local preview

```bash
python3 -m http.server 8000
# open http://localhost:8000/
```

## Scholar automation

`scripts/update_scholar.py` writes `scholar-data.json` and updates fallback numbers in `index.html`, `cv.html`, and this README. The GitHub Actions workflow runs it weekly. Google Scholar often blocks GitHub-hosted runners, so a run may fail; failures are reported rather than hidden. To update manually:

```bash
pip install scholarly free-proxy
python scripts/update_scholar.py
```

## Licence

- **Code:** MIT (HTML, CSS, JavaScript). See [LICENSE](LICENSE).
- **Content:** All rights reserved (text, images, case studies, professional materials).

## Contact

Contact details are managed in [config.js](config.js).

- **Email:** joel@joelstrickland.dev
- **LinkedIn:** [linkedin.com/in/joel-strickland](https://linkedin.com/in/joel-strickland)
- **Google Scholar:** [Profile](https://scholar.google.com/citations?user=G7DjT5kAAAAJ)
- **ResearchGate:** [Joel-Strickland](https://www.researchgate.net/profile/Joel-Strickland)
