import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build import ROOT, build, metadata


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        shutil.copytree(ROOT / "web", self.root / "web")
        shutil.copyfile(ROOT / "tool.json", self.root / "tool.json")
        shutil.copyfile(ROOT / "README.md", self.root / "README.md")

    def edit(self, **changes):
        tool = json.loads((self.root / "tool.json").read_text())
        tool.update(changes)
        (self.root / "tool.json").write_text(json.dumps(tool))

    def test_build_is_scoped_to_web_and_escapes_metadata(self):
        (self.root / "private.txt").write_text("must not publish")
        self.edit(title='<img src=x onerror="bad()">')
        build(self.root)
        page = (self.root / "dist/index.html").read_text()
        self.assertIn('&lt;img', page)
        self.assertNotIn('<img', page)
        self.assertNotIn('{{', page)
        self.assertIn('href="./style.css?v=flags"', page)
        self.assertFalse((self.root / "dist/private.txt").exists())
        self.assertTrue((self.root / "dist/.nojekyll").exists())

    def test_sitemap_contains_real_canonical_pages(self):
        import xml.etree.ElementTree as ET
        build(self.root)
        output = self.root / "dist"
        urls = ET.parse(output/"sitemap.xml").findall(".//{*}loc")
        self.assertEqual(len(urls), 2)
        for node in urls:
            url = node.text
            self.assertTrue(url.startswith("https://coolcode.ca/cancon-atlas/"))
            html = (output/url.removeprefix("https://coolcode.ca/cancon-atlas/")/"index.html").read_text()
            self.assertIn('rel="canonical" href="'+url+'"', html)
            self.assertIn('name="description"', html)

    def test_duration_counts_follow_the_full_edition_and_keep_blanks_distinct(self):
        from discovery import duration_note, comparison
        records = [['Song','Artist',decision,'','record','',time] for decision,time in
                   [('Yes','00:00'),('No','00:00'),('Yes',''),('No','04:49')]]
        note = duration_note(records)
        self.assertIn('2 of 4 rows (50.0%)',note)
        self.assertIn('1</strong> are marked non-Canadian',note)
        html = comparison('Song','Artist',list(enumerate(records,2)),'2026-12-01')
        self.assertIn('2 of 4 rows show 00:00',html)
        self.assertIn('Unknown (blank)',html)
        self.assertEqual(html.count('Unknown (00:00)'),2)
        self.assertIn('04:49',html)
        self.assertIn('row=5#record',html)
        self.assertIn('Show rows with a playing time (1)',html)

    def test_url_matches_tool_id(self):
        self.edit(url="/different/")
        with self.assertRaises(ValueError): metadata(self.root)

    def test_requires_a_source_sentence_and_a_guide_note(self):
        (self.root / "README.md").write_text("# A tool")
        with self.assertRaisesRegex(ValueError, "README note"):
            metadata(self.root)
        self.edit(data_info={"mode": "local", "detail": ""})
        with self.assertRaisesRegex(ValueError, "homepage card"):
            metadata(self.root)

    def test_browser_access_is_explicit(self):
        self.edit(access="install")
        with self.assertRaisesRegex(ValueError, "immediately usable"):
            metadata(self.root)

    def test_failed_build_keeps_existing_output(self):
        build(self.root)
        existing = (self.root / "dist/index.html").read_bytes()
        self.edit(source="javascript:bad()")
        with self.assertRaises(ValueError): build(self.root)
        self.assertEqual((self.root / "dist/index.html").read_bytes(), existing)




class ReviewTests(unittest.TestCase):
    def test_matching_labels_require_real_dates_positive_times_and_both_flags(self):
        from discovery import same_details
        def pair(day='2026-01-01', duration='03:41'):
            return [['Song','Act',flag,'English',flag,day,duration] for flag in ('Yes','No')]
        self.assertEqual(len(same_details(pair())),1)
        for values in [pair(duration='00:00'), pair(duration=''), pair(duration='03:60'),
                       pair('2026-02-29'), pair(''), pair()[:1] + pair(duration='03:42')[1:]]:
            self.assertFalse(same_details(values))

    def test_clarification_tracks_only_the_original_codes(self):
        from discovery import CLASSIFIED, clarification
        records=[[CLASSIFIED['title'],CLASSIFIED['artist'],'Yes','English',code] for code in CLASSIFIED['codes']]
        self.assertIn('7 Yes · 0 No',clarification(records+[['3 FOOT TALL','Classified','No','','NEW']],'2027-01-01'))
        self.assertIn('2 missing or unclear',clarification(records[1:]+records[1:2],'2027-01-01'))


if __name__ == "__main__": unittest.main()
