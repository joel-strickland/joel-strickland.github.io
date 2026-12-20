#!/usr/bin/env python3
"""Build the generated parts of joelstrickland.dev.

The site stays plain static HTML served by GitHub Pages. This script reads the
content sources in ``_content/`` and writes HTML into clearly marked regions of
the hand-authored pages, plus fully generated files:

* ``<!-- build:NAME -->`` ... ``<!-- /build:NAME -->`` regions in
  index.html, cv.html, 404.html, writing/index.html, and portfolio/index.html
  (header, footer, featured writing, selected work, indexes, and links).
* ``sitemap.xml``.
* ``?v=`` cache-busting hashes for the shared CSS and JavaScript.

Usage:
    python scripts/build_site.py           # write changes
    python scripts/build_site.py --check   # exit 1 if any output is stale
"""

import argparse
import datetime as dt
import hashlib
import html
import re
import sys
from pathlib import Path

import markdown
import yaml

ROOT = Path(__file__).resolve().parent.parent

KINDS = {
    # key: (filter label, singular label)
    "casestudy": ("Case studies", "Case study"),
    "publication": ("Publications", "Publication"),
    "grant": ("Grants", "Grant"),
    "software": ("Software", "Software"),
    "writing": ("Writing", "Writing"),
    "webinar": ("Webinars", "Webinar"),
    "talk": ("Talks", "Talk"),
}

ASSETS = ["styles.css", "nav.js", "loop.js", "filter.js"]

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")

ICONS = {
    "linkedin": "M0 1.146C0 .513.526 0 1.175 0h13.65C15.474 0 16 .513 16 1.146v13.708c0 .633-.526 1.146-1.175 1.146H1.175C.526 16 0 15.487 0 14.854V1.146zm4.943 12.248V6.169H2.542v7.225h2.401zm-1.2-8.212c.837 0 1.358-.554 1.358-1.248-.015-.709-.52-1.248-1.342-1.248-.822 0-1.359.54-1.359 1.248 0 .694.521 1.248 1.327 1.248h.016zm4.908 8.212V9.359c0-.216.016-.432.08-.586.173-.431.568-.878 1.232-.878.869 0 1.216.662 1.216 1.634v3.865h2.401V9.25c0-2.22-1.184-3.252-2.764-3.252-1.274 0-1.845.7-2.165 1.193v.025h-.016a5.54 5.54 0 0 1 .016-.025V6.169h-2.4c.03.678 0 7.225 0 7.225h2.4z",
    "scholar": "M5.5 4.002h.153l1.914 1.953L8 5.986l.433-.03 1.914-1.954h.153c.058 0 .116 0 .173.004 1.666.085 2.586 1.003 2.837 1.958L11 10l-3 2-3-2-2.51-4.036c.251-.955 1.171-1.873 2.837-1.958.057-.004.115-.004.173-.004zM8 2L3.5 5.5.5 10l3 2 .5.5L8 16l4-3.5.5-.5 3-2-3-4.5L8 2z",
    "researchgate": "M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0zm3.5 11.5h-1.75v-3h-3.5v3H4.5v-7h1.75v2.5h3.5V4.5h1.75v7z",
    "github": "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z",
    "email": "M.05 3.555A2 2 0 0 1 2 2h12a2 2 0 0 1 1.95 1.555L8 8.414.05 3.555zM0 4.697v7.104l5.803-3.558L0 4.697zM6.761 8.83l-6.57 4.027A2 2 0 0 0 2 14h12a2 2 0 0 0 1.808-1.144l-6.57-4.027L8 9.586l-1.239-.757zm3.436-.586L16 11.801V4.697l-5.803 3.546z",
}


class BuildError(Exception):
    """Invalid content or a page missing a build region."""


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def esc(value):
    return html.escape(str(value), quote=True)


_inline_md = markdown.Markdown(output_format="html")


def inline(text):
    """Render a short inline-Markdown string (italics, links) to escaped HTML."""
    _inline_md.reset()
    # Escape raw HTML first; Markdown syntax still works and entities are kept.
    out = _inline_md.convert(html.escape(str(text), quote=False)).strip()
    if out.startswith("<p>") and out.endswith("</p>") and out.count("<p>") == 1:
        return out[3:-4]
    raise BuildError(f"Expected a single line of inline text, got: {text!r}")


def slugify(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def format_date(value):
    return f"{value.day} {value.strftime('%B %Y')}"


def icon(name):
    return (
        '<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" '
        f'width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="{ICONS[name]}"/></svg>'
    )


def nest(parts, level=1):
    """Join HTML snippets on separate lines, indenting every line by `level` steps."""
    pad = "    " * level
    return "\n".join(pad + line if line else line for part in parts for line in part.split("\n"))


def link_list(sources):
    return ", ".join(f'<a href="{esc(s["url"])}">{inline(s["label"])}</a>' for s in sources)


def replace_region(text, name, content, path):
    pattern = re.compile(
        r"(?P<indent>[ \t]*)<!-- build:" + re.escape(name) + r" -->.*?<!-- /build:" + re.escape(name) + r" -->",
        re.S,
    )
    match = pattern.search(text)
    if not match:
        raise BuildError(f"{path}: missing <!-- build:{name} --> region")
    indent = match.group("indent")
    body = "\n".join((indent + line) if line.strip() else "" for line in content.strip("\n").split("\n"))
    block = f"{indent}<!-- build:{name} -->\n{body}\n{indent}<!-- /build:{name} -->"
    return text[: match.start()] + block + text[match.end():]


def apply_asset_versions(text, versions):
    def repl(match):
        return f"{match.group(1)}?v={versions[match.group(2)]}"

    names = "|".join(re.escape(name) for name in versions)
    return re.sub(r"((?:/)?(" + names + r"))\?v=[\w.-]+", repl, text)


# ---------------------------------------------------------------------------
# Content loading and validation
# ---------------------------------------------------------------------------

def load_yaml(path):
    with open(path, encoding="utf-8") as handle:
        return yaml.safe_load(handle)


def parse_front_matter(path):
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---\n"):
        raise BuildError(f"{path}: must start with '---' front matter")
    try:
        _, meta, body = text.split("---\n", 2)
    except ValueError:
        raise BuildError(f"{path}: front matter is not closed with '---'") from None
    data = yaml.safe_load(meta) or {}
    if not isinstance(data, dict):
        raise BuildError(f"{path}: front matter must be a mapping")
    return data, body.strip()


def to_date(value, field, path):
    if value is None:
        return None
    if isinstance(value, dt.datetime):
        return value.date()
    if isinstance(value, dt.date):
        return value
    try:
        return dt.date.fromisoformat(str(value))
    except ValueError:
        raise BuildError(f"{path}: {field} must be a YYYY-MM-DD date") from None


def load_writing(root):
    """Return published writing entries, newest first. Drafts are skipped."""
    entries = []
    slugs = set()
    for path in sorted((root / "_content" / "writing").glob("*.md")):
        data, body = parse_front_matter(path)
        for field in ("title", "slug", "kind", "status", "description", "topics"):
            if not data.get(field):
                raise BuildError(f"{path}: missing required field '{field}'")
        slug = data["slug"]
        if not SLUG_RE.match(slug) or path.stem != slug:
            raise BuildError(f"{path}: slug must be kebab-case and match the file name")
        if slug in slugs:
            raise BuildError(f"{path}: duplicate slug '{slug}'")
        slugs.add(slug)
        if data["status"] not in ("draft", "published"):
            raise BuildError(f"{path}: status must be 'draft' or 'published'")
        if data["kind"] not in ("external", "original"):
            raise BuildError(f"{path}: kind must be 'external' or 'original'")
        if not isinstance(data["topics"], list):
            raise BuildError(f"{path}: topics must be a list")
        if data.get("homepage") not in (None, "featured", "secondary"):
            raise BuildError(f"{path}: homepage must be 'featured' or 'secondary'")
        entry = dict(data)
        entry["path"] = path
        entry["body"] = body
        entry["date"] = to_date(data.get("date"), "date", path)
        entry["updated"] = to_date(data.get("updated"), "updated", path)
        entry["order"] = int(data.get("order", 100))
        if entry["kind"] == "external":
            if not data.get("external_url"):
                raise BuildError(f"{path}: external entries need external_url")
            entry["href"] = data["external_url"]
        else:
            if not entry["date"]:
                raise BuildError(f"{path}: original articles need a publication date")
            if not body:
                raise BuildError(f"{path}: original articles need a body")
            if entry["updated"] and entry["updated"] < entry["date"]:
                raise BuildError(f"{path}: updated must not be before date")
            if data.get("image") and not data.get("image_alt"):
                raise BuildError(f"{path}: image needs image_alt")
            entry["href"] = f"/writing/{slug}/"
        if entry["status"] == "published":
            entries.append(entry)
    entries.sort(key=sort_key)
    return entries


def sort_key(entry):
    """Newest first: dated, then year-only, then curated order for undated entries."""
    if entry["date"]:
        return (0, -entry["date"].toordinal(), entry["order"])
    if entry.get("year"):
        return (0, -dt.date(int(entry["year"]), 1, 1).toordinal() + 1, entry["order"])
    return (1, entry["order"], 0)


def load_portfolio(root):
    items = load_yaml(root / "_content" / "portfolio.yml")
    ids = set()
    for item in items:
        if "include" in item:
            if item["include"] != "writing":
                raise BuildError(f"portfolio.yml: unknown include {item['include']!r}")
            continue
        for field in ("id", "kinds", "title", "meta"):
            if not item.get(field):
                raise BuildError(f"portfolio.yml: entry {item.get('title')!r} missing '{field}'")
        if not SLUG_RE.match(item["id"]) or item["id"] in ids:
            raise BuildError(f"portfolio.yml: id {item['id']!r} must be unique kebab-case")
        ids.add(item["id"])
        unknown = set(item["kinds"]) - set(KINDS)
        if unknown:
            raise BuildError(f"portfolio.yml: {item['id']} has unknown kinds {sorted(unknown)}")
    return items


# ---------------------------------------------------------------------------
# Shared partials
# ---------------------------------------------------------------------------

def render_header(site, section):
    links = []
    for item in site["nav"]:
        classes = []
        attrs = ""
        if item.get("cta"):
            classes.append("btn-contact")
        if item["section"] == section:
            classes.append("active")
            attrs = ' aria-current="page"'
        class_attr = f' class="{" ".join(classes)}"' if classes else ""
        links.append(f'<li><a href="{esc(item["url"])}"{class_attr}{attrs}>{esc(item["label"])}</a></li>')
    brand_current = ' aria-current="page"' if section == "home" else ""
    return f"""<header class="site-header">
    <nav class="main-nav" aria-label="Main">
        <div class="container">
            <a href="/" class="brand"{brand_current}>{esc(site["name"])}</a>
            <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="site-nav-links">
                <span class="nav-toggle-icon" aria-hidden="true"></span><span class="visually-hidden">Menu</span>
            </button>
            <ul class="nav-links" id="site-nav-links">
                {chr(10).join(" " * 16 + l for l in links).strip()}
            </ul>
        </div>
    </nav>
</header>"""


def render_footer(site):
    profiles = {p["icon"]: p for p in site["profiles"]}
    return f"""<footer class="site-footer">
    <div class="container">
        <p class="footer-name"><strong>{esc(site["title"])}</strong></p>
        <nav aria-label="Footer">
            <ul class="footer-links">
                <li><a href="/writing/">Writing</a></li>
                <li><a href="/portfolio/">Work</a></li>
                <li><a href="/cv.html">CV</a></li>
                <li><a href="mailto:{esc(site["email"])}">Email</a></li>
                <li><a href="{esc(profiles["linkedin"]["url"])}">LinkedIn</a></li>
            </ul>
        </nav>
        <p class="footer-legal">&copy; {esc(site["copyright_year"])} {esc(site["name"])}. Site code MIT; content all rights reserved.</p>
    </div>
</footer>"""


def render_profile_links(site):
    items = [
        f'<li><a href="{esc(p["url"])}">{icon(p["icon"])}{esc(p["label"])}</a></li>' for p in site["profiles"]
    ]
    items.append(f'<li><a href="mailto:{esc(site["email"])}">{icon("email")}Email</a></li>')
    return '<ul class="social-links" aria-label="Profiles and email">\n    ' + "\n    ".join(items) + "\n</ul>"


def render_contact_links(site):
    profiles = {p["icon"]: p for p in site["profiles"]}
    return f"""<p class="contact-links">
    <a href="mailto:{esc(site["email"])}" class="btn-primary-custom">Email {esc(site["email"])}</a>
    <a href="{esc(profiles["linkedin"]["url"])}" class="btn-custom">LinkedIn</a>
    <a href="/cv.html" class="btn-custom">View CV</a>
</p>"""


# ---------------------------------------------------------------------------
# Homepage sections
# ---------------------------------------------------------------------------

def source_label(entry):
    if entry["kind"] == "original":
        return "Original article"
    return entry.get("source_label", "External")


def render_featured_writing(entries):
    featured = sorted((e for e in entries if e.get("homepage") == "featured"), key=lambda e: e["order"])
    secondary = sorted((e for e in entries if e.get("homepage") == "secondary"), key=lambda e: e["order"])
    cards = []
    for entry in featured:
        where = "On this site" if entry["kind"] == "original" else f'On {esc(entry.get("source_label", "").replace(" post", ""))}'
        cards.append(f"""<article class="writing-card">
    <p class="writing-card-topic">{esc(entry["topics"][0])}</p>
    <h3><a href="{esc(entry["href"])}">{esc(entry["title"])}</a></h3>
    <p>{esc(entry["description"])}</p>
    <p class="writing-card-source">{where}</p>
</article>""")
    out = '<div class="editorial-grid">\n' + nest(cards) + "\n</div>"
    if secondary:
        links = []
        for entry in secondary:
            note = "" if entry["kind"] == "original" else f' <span class="writing-more-source">({esc(entry.get("source_label", "").replace(" post", ""))})</span>'
            links.append(f'<li><a href="{esc(entry["href"])}">{esc(entry["title"])}</a>{note}</li>')
        out += '\n<ul class="writing-links" aria-label="More recent writing">\n    ' + "\n    ".join(links) + "\n</ul>"
    out += '\n<p class="section-more"><a class="editorial-link" href="/writing/">View all writing</a></p>'
    return out


def render_selected_work(items):
    featured = sorted((i for i in items if i.get("home")), key=lambda i: i["home"]["order"])
    cards = []
    for index, item in enumerate(featured):
        home = item["home"]
        classes = "work-card work-card-lead" if index == 0 else "work-card"
        anchor = f' id="{esc(home["anchor"])}"' if home.get("anchor") else ""
        parts = [
            f'<p class="work-meta">{inline(home["meta"])}</p>',
            f'<h3>{inline(item["title"])}</h3>',
            f'<p>{inline(home["summary"])}</p>',
        ]
        if home.get("recognition"):
            recognition = "\n    ".join(f"<li>{inline(r)}</li>" for r in home["recognition"])
            parts.append(f'<ul class="work-recognition" aria-label="Recognition">\n    {recognition}\n</ul>')
        sources = home.get("sources", item.get("sources", []))
        if sources:
            label = "Source" if len(sources) == 1 else "Sources"
            parts.append(f'<p class="work-source">{label}: {link_list(sources)}</p>')
        parts.append(
            f'<p class="work-more"><a href="/portfolio/#{esc(item["id"])}">Full record'
            f'<span class="visually-hidden">: {inline(item["title"])}</span></a></p>'
        )
        cards.append(f'<article class="{classes}"{anchor}>\n{nest(parts)}\n</article>')
    return '<div class="work-cards">\n' + nest(cards) + "\n</div>"


# ---------------------------------------------------------------------------
# Index pages
# ---------------------------------------------------------------------------

def render_filter_controls(name, label, options, placeholder):
    buttons = ['<button type="button" class="filter-btn" data-filter-value="all" aria-pressed="true">All</button>']
    for value, text in options:
        buttons.append(
            f'<button type="button" class="filter-btn" data-filter-value="{esc(value)}" aria-pressed="false">{esc(text)}</button>'
        )
    return f"""<div class="list-controls" data-filter-controls hidden>
    <div class="filter-group" role="group" aria-label="{esc(label)}">
        {chr(10).join(" " * 8 + b for b in buttons).strip()}
    </div>
    <div class="filter-search">
        <label for="{name}-search">Search</label>
        <input type="search" id="{name}-search" data-filter-search autocomplete="off" placeholder="{esc(placeholder)}">
        <button type="button" class="filter-reset" data-filter-reset>Reset</button>
    </div>
    <p class="filter-status" role="status" data-filter-status></p>
</div>"""


def render_empty(noun):
    return (
        f'<p class="filter-empty" data-filter-empty hidden>No {noun} match these filters. '
        '<button type="button" class="filter-reset" data-filter-reset>Reset filters</button></p>'
    )


def entry_date_html(entry):
    if entry["date"]:
        return f'<time datetime="{entry["date"].isoformat()}">{format_date(entry["date"])}</time>'
    if entry.get("year"):
        return f'<time datetime="{int(entry["year"])}">{int(entry["year"])}</time>'
    return ""


def render_writing_index(entries):
    topics = []
    for entry in entries:
        for topic in entry["topics"]:
            if topic not in topics:
                topics.append(topic)
    options = [(slugify(t), t) for t in sorted(topics)]
    rows = []
    for entry in entries:
        meta = [esc(source_label(entry))]
        date = entry_date_html(entry)
        if date:
            meta.append(date)
        tags = " ".join(slugify(t) for t in entry["topics"])
        topic_list = "".join(f"<li>{esc(t)}</li>" for t in entry["topics"])
        rows.append(f"""<li class="writing-entry" data-filter-item data-tags="{tags}">
    <article>
        <p class="writing-entry-meta">{" · ".join(meta)}</p>
        <h2 class="writing-entry-title"><a href="{esc(entry["href"])}">{esc(entry["title"])}</a></h2>
        <p>{esc(entry["description"])}</p>
        <ul class="topic-list" aria-label="Topics">{topic_list}</ul>
    </article>
</li>""")
    return "\n".join([
        render_filter_controls("writing", "Filter by topic", options, "Title, description, or topic"),
        '<ol class="writing-list" data-filter-list>',
        nest(rows),
        "</ol>",
        render_empty("articles"),
    ])


def render_portfolio_entry(item):
    kinds = " · ".join(KINDS[k][1] for k in item["kinds"])
    title = inline(item["title"])
    if item.get("url"):
        title = f'<a href="{esc(item["url"])}">{title}</a>'
    parts = [
        f'<p class="portfolio-kind">{esc(kinds)}</p>',
        f'<h2 class="portfolio-title">{title}</h2>',
        f'<p class="portfolio-meta">{inline(item["meta"])}</p>',
    ]
    if item.get("summary"):
        parts.append(f'<p class="portfolio-summary">{inline(item["summary"])}</p>')
    if item.get("detail"):
        parts.append(f'<p class="portfolio-detail">{inline(item["detail"])}</p>')
    if item.get("facts"):
        facts = "\n    ".join(
            f"<dt>{inline(f['label'])}</dt>\n    <dd>{inline(f['text'])}</dd>" for f in item["facts"]
        )
        parts.append(f'<dl class="work-facts">\n    {facts}\n</dl>')
    if item.get("sources"):
        label = "Source" if len(item["sources"]) == 1 else "Sources"
        parts.append(f'<p class="work-source">{label}: {link_list(item["sources"])}</p>')
    classes = "portfolio-entry has-facts" if item.get("facts") else "portfolio-entry"
    terms = f' data-terms="{esc(" ".join(item["terms"]))}"' if item.get("terms") else ""
    return (
        f'<li class="{classes}" id="{esc(item["id"])}" data-filter-item data-tags="{" ".join(item["kinds"])}"{terms}>\n'
        f"    <article>\n{nest(parts, 2)}\n    </article>\n</li>"
    )


def writing_as_portfolio_item(entry):
    meta = source_label(entry)
    year = entry["date"].year if entry["date"] else entry.get("year")
    if year:
        meta = f"{meta}, {year}"
    return {
        "id": f"writing-{entry['slug']}",
        "kinds": ["writing"],
        "title": entry["title"],
        "meta": meta,
        "url": entry["href"],
        "summary": entry["description"],
        "terms": entry["topics"],
    }


def render_portfolio_index(items, entries):
    rows = []
    for item in items:
        if item.get("include") == "writing":
            rows.extend(render_portfolio_entry(writing_as_portfolio_item(e)) for e in entries)
        else:
            rows.append(render_portfolio_entry(item))
    options = [(key, labels[0]) for key, labels in KINDS.items()]
    return "\n".join([
        render_filter_controls("portfolio", "Filter by type", options, "Title, organisation, or topic"),
        '<ol class="portfolio-list" data-filter-list>',
        nest(rows),
        "</ol>",
        render_empty("entries"),
    ])


# ---------------------------------------------------------------------------
# Generated files
# ---------------------------------------------------------------------------

def render_sitemap(site, entries):
    base = site["url"].rstrip("/")
    urls = [("/", None), ("/writing/", None), ("/portfolio/", None), ("/cv.html", None)]
    for entry in entries:
        if entry["kind"] == "original":
            urls.append((entry["href"], entry["updated"] or entry["date"]))
    rows = []
    for path, lastmod in urls:
        row = f"    <url>\n        <loc>{esc(base + path)}</loc>\n"
        if lastmod:
            row += f"        <lastmod>{lastmod.isoformat()}</lastmod>\n"
        rows.append(row + "    </url>")
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(rows) + "\n</urlset>\n"
    )


# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------

PAGES = {
    # path: (nav section, extra regions)
    "index.html": ("home", ["profile-links", "featured-writing", "selected-work", "contact-links"]),
    "cv.html": ("cv", []),
    "404.html": (None, []),
    "writing/index.html": ("writing", ["writing-index"]),
    "portfolio/index.html": ("work", ["portfolio-index"]),
}


def build(root=ROOT):
    """Return {relative path: content} for every file the build manages."""
    site = load_yaml(root / "_content" / "site.yml")
    entries = load_writing(root)
    portfolio = load_portfolio(root)
    regions = {
        "profile-links": render_profile_links(site),
        "contact-links": render_contact_links(site),
        "featured-writing": render_featured_writing(entries),
        "selected-work": render_selected_work(portfolio),
        "writing-index": render_writing_index(entries),
        "portfolio-index": render_portfolio_index(portfolio, entries),
    }
    versions = {}
    for name in ASSETS:
        path = root / name
        if path.exists():
            versions[name] = hashlib.sha256(path.read_bytes()).hexdigest()[:10]

    outputs = {}
    for rel, (section, extra) in PAGES.items():
        path = root / rel
        if not path.exists():
            raise BuildError(f"{rel}: page not found")
        text = path.read_text(encoding="utf-8")
        text = replace_region(text, "header", render_header(site, section), rel)
        text = replace_region(text, "footer", render_footer(site), rel)
        for name in extra:
            text = replace_region(text, name, regions[name], rel)
        outputs[rel] = apply_asset_versions(text, versions)

    outputs["sitemap.xml"] = render_sitemap(site, entries)
    return outputs


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--check", action="store_true", help="report stale files without writing")
    args = parser.parse_args(argv)
    try:
        outputs = build()
    except BuildError as error:
        print(f"Build error: {error}", file=sys.stderr)
        return 2

    stale = []
    for rel, content in sorted(outputs.items()):
        path = ROOT / rel
        current = path.read_text(encoding="utf-8") if path.exists() else None
        if current != content:
            stale.append(rel)
            if not args.check:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content, encoding="utf-8")

    if args.check:
        if stale:
            print("Out of date (run `python scripts/build_site.py`):\n  " + "\n  ".join(stale), file=sys.stderr)
            return 1
        print("All generated files are up to date.")
        return 0
    print("Updated:\n  " + "\n  ".join(stale) if stale else "Nothing to update.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
