"""Tests for scripts/build_site.py. Run: python -m unittest discover -s scripts/tests"""

import json
import re
import shutil
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent.parent
REPO = SCRIPTS.parent
sys.path.insert(0, str(SCRIPTS))

import build_site  # noqa: E402

PAGE = """<!DOCTYPE html>
<html lang="en-GB"><head><link rel="stylesheet" href="/styles.css?v=0"></head><body>
<!-- build:header -->
<!-- /build:header -->
{regions}
<!-- build:footer -->
<!-- /build:footer -->
</body></html>
"""

PAGE_REGIONS = {
    "index.html": ["feed-link", "profile-links", "featured-writing", "selected-work", "contact-links", "lifecycle", "stages", "controls", "governance"],
    "learn/index.html": ["modules", "reading"],
    "cv.html": [],
    "404.html": [],
    "writing/index.html": ["feed-link", "writing-index"],
    "portfolio/index.html": ["portfolio-index"],
}

PORTFOLIO = """
- id: example-case
  kinds: [casestudy, grant]
  title: Example case
  meta: Example Org · 2026
  facts:
    - label: My role
      text: Did the *thing* for R&D.
  sources:
    - label: source
      url: https://example.org/case
  home:
    order: 1
    anchor: legacy-anchor
    meta: Example Org · Case study · 2026
    summary: Short summary.
- include: writing
- id: example-talk
  kinds: [talk]
  title: Example talk
  meta: Conference, 2024
"""


def writing_entry(slug, **fields):
    data = {
        "title": f"Title {slug}",
        "slug": slug,
        "kind": "external",
        "status": "published",
        "description": f"Description {slug}",
        "topics": "[Topic A]",
        "external_url": f"https://example.org/{slug}",
    }
    data.update(fields)
    lines = [f"{k}: {v}" for k, v in data.items() if v is not None]
    return "---\n" + "\n".join(lines) + "\n---\n"


class FixtureSite:
    """A throwaway copy of the site skeleton with controllable content."""

    def __init__(self):
        self.root = Path(tempfile.mkdtemp())
        (self.root / "_content" / "writing").mkdir(parents=True)
        shutil.copy(REPO / "_content" / "site.yml", self.root / "_content" / "site.yml")
        (self.root / "_content" / "portfolio.yml").write_text(PORTFOLIO, encoding="utf-8")
        (self.root / "_content" / "learn.yml").write_text("modules: []\nreading: []\n", encoding="utf-8")
        (self.root / "styles.css").write_text("body{}", encoding="utf-8")
        shutil.copytree(REPO / "_templates", self.root / "_templates")
        for rel, regions in PAGE_REGIONS.items():
            path = self.root / rel
            path.parent.mkdir(parents=True, exist_ok=True)
            body = "\n".join(f"<!-- build:{r} -->\n<!-- /build:{r} -->" for r in regions)
            path.write_text(PAGE.format(regions=body), encoding="utf-8")

    def write(self, slug, text):
        (self.root / "_content" / "writing" / f"{slug}.md").write_text(text, encoding="utf-8")

    def cleanup(self):
        shutil.rmtree(self.root)


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.site = FixtureSite()
        self.addCleanup(self.site.cleanup)

    def build(self):
        return build_site.build(self.site.root)

    def test_contact_action_has_short_label_and_separate_address(self):
        site = build_site.load_yaml(self.site.root / "_content" / "site.yml")
        content = build_site.render_contact_links(site)
        email = build_site.esc(site["email"])
        self.assertIn(f'href="mailto:{email}" class="btn-primary-custom">Email me</a>', content)
        self.assertIn(f'<p class="contact-address">{email}</p>', content)
        self.assertNotIn(f'>Email {email}</a>', content)

    def test_drafts_never_appear_in_any_output(self):
        self.site.write("published-one", writing_entry("published-one", homepage="featured"))
        self.site.write("secret-draft", writing_entry("secret-draft", status="draft", homepage="featured"))
        outputs = self.build()
        for path, content in outputs.items():
            self.assertNotIn("secret-draft", content, path)
        self.assertIn("published-one", outputs["writing/index.html"])
        self.assertIn("published-one", outputs["index.html"])

    def test_writing_sources_accompany_the_article_in_both_indexes(self):
        self.site.write("post", writing_entry("post", sources=[
            {"label": "Quickstart", "url": "https://example.org/code"},
        ]))
        outputs = self.build()
        for page in ("writing/index.html", "portfolio/index.html"):
            self.assertIn('<a href="https://example.org/post">Title post</a>', outputs[page])
            self.assertIn('<a href="https://example.org/code">Quickstart</a>', outputs[page])

    def test_writing_index_orders_by_date_then_year_then_curated_order(self):
        self.site.write("undated-b", writing_entry("undated-b", order=2))
        self.site.write("undated-a", writing_entry("undated-a", order=1))
        self.site.write("year-only", writing_entry("year-only", year=2025))
        self.site.write("dated", writing_entry("dated", date="2026-01-05"))
        index = self.build()["writing/index.html"]
        positions = [index.index(f"Title {slug}") for slug in ("dated", "year-only", "undated-a", "undated-b")]
        self.assertEqual(positions, sorted(positions))
        self.assertIn('<time datetime="2026-01-05">5 January 2026</time>', index)

    def test_portfolio_and_homepage_render_from_the_same_entry(self):
        self.site.write("post", writing_entry("post"))
        outputs = self.build()
        portfolio, home = outputs["portfolio/index.html"], outputs["index.html"]
        self.assertIn('id="example-case" data-filter-item data-tags="casestudy grant"', portfolio)
        self.assertIn("<dd>Did the <em>thing</em> for R&amp;D.</dd>", portfolio)
        self.assertIn('id="writing-post"', portfolio)  # writing included where marked
        self.assertLess(portfolio.index("writing-post"), portfolio.index("example-talk"))
        self.assertIn('<details class="work-card" id="legacy-anchor">', home)
        self.assertIn('href="/portfolio/#example-case"', home)
        self.assertNotIn('<details', portfolio)

    def test_project_details_keep_the_overview_visible(self):
        item = build_site.load_portfolio(self.site.root)[0]
        item["home"]["detail"] = "Workshop with *R&D*."
        item["facts"].extend([
            {"label": "Approach", "text": "Tested *three* options.", "more": True},
            {"label": "Outcome", "text": "One option selected."},
        ])
        home = build_site.render_selected_work([item])
        portfolio = build_site.render_portfolio_entry(item)
        self.assertEqual(home.count('<details class="work-card"'), 1)
        self.assertEqual(portfolio.count('<details class="project-details">'), 1)
        for html in (home, portfolio):
            self.assertIn("https://example.org/case", html.split("<details")[1])
        summary, expanded = home.split("</summary>")
        self.assertIn("Short summary.", summary)
        self.assertIn("Explore project", summary)
        self.assertIn("Close project", summary)
        self.assertIn("Workshop with <em>R&amp;D</em>.", expanded)
        item["home"]["highlight"] = "A concise outcome"
        summary, expanded = build_site.render_selected_work([item]).split("</summary>")
        self.assertIn("A concise outcome", summary)
        self.assertNotIn("Short summary.", summary)
        self.assertIn("Short summary.", expanded)
        overview, extra = portfolio.split("<details")
        self.assertIn("My role", overview)
        self.assertIn("One option selected.", overview)
        self.assertNotIn("Approach", overview)
        self.assertIn("Tested <em>three</em> options.", extra)

    def test_text_fields_escape_raw_html(self):
        self.site.write("post", writing_entry("post", description='"<script>alert(1)</script>"'))
        index = self.build()["writing/index.html"]
        self.assertNotIn("<script>", index)
        self.assertIn("&lt;script&gt;", index)

    def test_inline_text_escapes_once(self):
        self.assertEqual(
            build_site.inline("a <b>x</b> & R&D `<tool> & y` *Acta*"),
            "a &lt;b&gt;x&lt;/b&gt; &amp; R&amp;D <code>&lt;tool&gt; &amp; y</code> <em>Acta</em>",
        )

    def test_entries_not_by_joel_are_labelled_and_never_featured(self):
        self.site.write("about-me", writing_entry("about-me", authorship="coverage", credit="Coverage of my talk"))
        outputs = self.build()
        self.assertIn('<span class="writing-credit">Coverage of my talk</span>', outputs["writing/index.html"])
        self.assertIn("· Coverage of my talk</p>", outputs["portfolio/index.html"])
        for slug, fields in {
            "no-credit": {"authorship": "unconfirmed"},
            "featured-coverage": {"authorship": "coverage", "credit": "About me", "homepage": "featured"},
        }.items():
            with self.subTest(slug=slug):
                site = FixtureSite()
                self.addCleanup(site.cleanup)
                site.write(slug, writing_entry(slug, **fields))
                with self.assertRaises(build_site.BuildError):
                    build_site.build(site.root)

    def test_invalid_entries_are_rejected(self):
        cases = {
            "no-url": writing_entry("no-url", external_url=None),
            "Bad_Slug": writing_entry("Bad_Slug"),
            "bad-status": writing_entry("bad-status", status="live"),
            "original-undated": writing_entry("original-undated", kind="original", external_url=None),
        }
        for slug, text in cases.items():
            with self.subTest(slug=slug):
                site = FixtureSite()
                self.addCleanup(site.cleanup)
                site.write(slug, text)
                with self.assertRaises(build_site.BuildError):
                    build_site.build(site.root)

    def test_missing_region_is_an_error(self):
        (self.site.root / "cv.html").write_text("<html><body></body></html>", encoding="utf-8")
        with self.assertRaisesRegex(build_site.BuildError, "cv.html: missing <!-- build:header -->"):
            self.build()

    def test_learning_cannot_link_to_a_draft(self):
        self.site.write("not-ready", writing_entry("not-ready", status="draft"))
        (self.site.root / "_content" / "learn.yml").write_text(
            "modules: [{slug: example, topic: AI, title: Example, description: Demo, "
            "preview: design, writing: [not-ready]}]\nreading: []\n", encoding="utf-8")
        with self.assertRaisesRegex(build_site.BuildError, "missing published writing entry"):
            self.build()

    def test_asset_versions_follow_file_content(self):
        first = self.build()["index.html"]
        (self.site.root / "styles.css").write_text("body{color:red}", encoding="utf-8")
        second = self.build()["index.html"]
        self.assertNotIn("styles.css?v=0", first)
        self.assertNotEqual(first, second)


# A test-only fixture. It is never written into the repository's content.
FIXTURE_BODY = """
Opening paragraph with `inline code` and a reference.[^1]

<script>alert("raw html")</script>

## First section

```python
def improve(agent):
    return agent
```

## Second section

| Stage | Evidence |
| --- | --- |
| Investigate | Traces |

### A subsection

Inline maths \\(a^2 + b^2\\).

## Third section

![Diagram of the loop](/assets/images/example.png){ width="800" height="450" }

/// caption
Figure caption text.
///

[^1]: Reference text with a [source](https://example.org/source).
"""


def original_entry(slug, body=FIXTURE_BODY, **fields):
    front = writing_entry(slug, kind="original", external_url=None, date="2027-01-15", **fields)
    return front + body


class ArticleTests(unittest.TestCase):
    def setUp(self):
        self.site = FixtureSite()
        self.addCleanup(self.site.cleanup)

    def build(self):
        return build_site.build(self.site.root)

    def test_original_article_page_has_reading_features_and_metadata(self):
        self.site.write("fixture-article", original_entry("fixture-article", updated="2027-02-01", linkedin_url="https://www.linkedin.com/feed/update/x/"))
        page = self.build()["writing/fixture-article/index.html"]
        self.assertEqual(len(re.findall(r"<h1[\s>]", page)), 1)
        self.assertIn('<link rel="canonical" href="https://joelstrickland.dev/writing/fixture-article/">', page)
        self.assertIn('<time datetime="2027-01-15">15 January 2027</time>', page)
        self.assertIn("Updated <time", page)
        self.assertIn('class="article-toc"', page)
        self.assertIn('<h2 id="first-section">First section<a class="headerlink"', page)
        self.assertIn('<div class="highlight"><pre><span></span><code><span class="k">def</span>', page)
        self.assertIn('\n    <span class="k">return</span> <span class="n">agent</span>', page)
        self.assertIn('<div class="table-wrap" tabindex="0"', page)
        self.assertIn('<img loading="lazy" decoding="async" alt="Diagram of the loop"', page)
        self.assertIn("<figcaption>", page)
        self.assertIn('class="footnote"', page)
        self.assertIn("Discuss this article on LinkedIn", page)
        self.assertNotIn("<script>alert", page)
        self.assertIn("&lt;script&gt;alert", page)
        self.assertNotIn("{{", page)
        ld = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S).group(1))
        self.assertEqual(ld["@type"], "BlogPosting")
        self.assertEqual((ld["datePublished"], ld["dateModified"]), ("2027-01-15", "2027-02-01"))
        self.assertNotIn("katex", page)

    def test_short_articles_have_no_table_of_contents_and_math_is_opt_in(self):
        self.site.write("short", original_entry("short", body="Just a paragraph with \\(x\\).", math="true"))
        page = self.build()["writing/short/index.html"]
        self.assertNotIn('class="article-toc"', page)
        self.assertIn('katex.min.js" integrity="sha384-', page)

    def test_body_h1_is_rejected(self):
        self.site.write("bad", original_entry("bad", body="# A second title"))
        with self.assertRaisesRegex(build_site.BuildError, "only H1"):
            self.build()

    def test_feed_and_sitemap_only_list_published_originals(self):
        self.site.write("external-only", writing_entry("external-only"))
        outputs = self.build()
        self.assertNotIn("feed.xml", outputs)
        self.assertNotIn("feed.xml", outputs["index.html"])

        self.site.write("published-article", original_entry("published-article"))
        self.site.write("draft-article", original_entry("draft-article", status="draft"))
        outputs = self.build()
        self.assertNotIn("writing/draft-article/index.html", outputs)
        self.assertIn('href="/feed.xml"', outputs["index.html"])
        self.assertIn('href="/feed.xml"', outputs["writing/index.html"])
        channel = ET.fromstring(outputs["feed.xml"].encode("utf-8")).find("channel")
        items = channel.findall("item")
        self.assertEqual([i.findtext("link") for i in items], ["https://joelstrickland.dev/writing/published-article/"])
        self.assertEqual(items[0].findtext("pubDate"), "Fri, 15 Jan 2027 00:00:00 +0000")
        sitemap = outputs["sitemap.xml"]
        self.assertIn("/writing/published-article/</loc>", sitemap)
        self.assertNotIn("draft-article", sitemap)
        ET.fromstring(sitemap.encode("utf-8"))

    def test_preview_includes_drafts_marked_noindex(self):
        self.site.write("draft-article", original_entry("draft-article", status="draft"))
        page = build_site.build(self.site.root, include_drafts=True)["writing/draft-article/index.html"]
        self.assertIn('<meta name="robots" content="noindex">', page)
        self.assertIn("Draft preview", page)

    def test_removed_articles_are_detected_as_stale(self):
        self.site.write("kept", original_entry("kept"))
        outputs = self.build()
        for rel, content in outputs.items():
            path = self.site.root / rel
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8")
        (self.site.root / "_content" / "writing" / "kept.md").unlink()
        stale = build_site.stale_generated(self.site.root, self.build())
        self.assertEqual(stale, ["writing/kept/index.html", "feed.xml"])

    def test_related_entries_must_exist(self):
        self.site.write("post", original_entry("post", related="[missing-slug]"))
        with self.assertRaisesRegex(build_site.BuildError, "missing-slug"):
            self.build()


class RepositoryTests(unittest.TestCase):
    def test_learning_catalogue_and_backlinks(self):
        outputs = build_site.build(REPO)
        lab = outputs["learn/agent-engineering/index.html"]
        for url in ("/learn/", "/learn/agent-engineering/"):
            self.assertIn(f"https://joelstrickland.dev{url}</loc>", outputs["sitemap.xml"])
            self.assertIn(f'rel="canonical" href="https://joelstrickland.dev{url}"', outputs[url[1:] + "index.html"])
        for page in ("learn/index.html", "writing/index.html", "portfolio/index.html", "index.html"):
            self.assertIn('href="/learn/agent-engineering/"', outputs[page])
        self.assertIn('/portfolio/#langchain-production-agents', lab)
        self.assertIn('Agent governance at scale', lab)
        self.assertRegex(lab, r'/learn/lab.js\?v=[a-f0-9]{10}')

    def test_lifecycle_content_is_available_before_enhancement(self):
        outputs = build_site.build(REPO)
        for page in ("index.html", "learn/agent-engineering/index.html"):
            text = outputs[page]
            self.assertEqual(text.count('class="loop-phase"'), 4)
            self.assertEqual(text.count('class="loop-detail"'), 4)
            self.assertEqual(text.count('class="cycle-centre"'), 1)
            self.assertIn('class="foundation"', text)
            self.assertIn('Continuous<br>improvement', text)
        self.assertNotIn('class="capability"', outputs["index.html"])

    def test_committed_output_is_up_to_date(self):
        outputs = build_site.build(REPO)
        stale = [rel for rel, content in outputs.items()
                 if not (REPO / rel).exists() or (REPO / rel).read_text(encoding="utf-8") != content]
        self.assertEqual(stale, [], "run: python scripts/build_site.py")


if __name__ == "__main__":
    unittest.main()
