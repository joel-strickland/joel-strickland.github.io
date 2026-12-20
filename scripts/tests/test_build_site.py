"""Tests for scripts/build_site.py. Run: python -m unittest discover -s scripts/tests"""

import shutil
import sys
import tempfile
import unittest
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
    "index.html": ["profile-links", "featured-writing", "selected-work", "contact-links"],
    "cv.html": [],
    "404.html": [],
    "writing/index.html": ["writing-index"],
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
        (self.root / "styles.css").write_text("body{}", encoding="utf-8")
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

    def test_drafts_never_appear_in_any_output(self):
        self.site.write("published-one", writing_entry("published-one", homepage="featured"))
        self.site.write("secret-draft", writing_entry("secret-draft", status="draft", homepage="featured"))
        outputs = self.build()
        for path, content in outputs.items():
            self.assertNotIn("secret-draft", content, path)
        self.assertIn("published-one", outputs["writing/index.html"])
        self.assertIn("published-one", outputs["index.html"])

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
        self.assertIn('<article class="work-card work-card-lead" id="legacy-anchor">', home)
        self.assertIn('href="/portfolio/#example-case"', home)

    def test_text_fields_escape_raw_html(self):
        self.site.write("post", writing_entry("post", description='"<script>alert(1)</script>"'))
        index = self.build()["writing/index.html"]
        self.assertNotIn("<script>", index)
        self.assertIn("&lt;script&gt;", index)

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

    def test_asset_versions_follow_file_content(self):
        first = self.build()["index.html"]
        (self.site.root / "styles.css").write_text("body{color:red}", encoding="utf-8")
        second = self.build()["index.html"]
        self.assertNotIn("styles.css?v=0", first)
        self.assertNotEqual(first, second)


class RepositoryTests(unittest.TestCase):
    def test_committed_output_is_up_to_date(self):
        outputs = build_site.build(REPO)
        stale = [rel for rel, content in outputs.items()
                 if not (REPO / rel).exists() or (REPO / rel).read_text(encoding="utf-8") != content]
        self.assertEqual(stale, [], "run: python scripts/build_site.py")


if __name__ == "__main__":
    unittest.main()
