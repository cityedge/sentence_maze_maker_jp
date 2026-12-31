"""Validate the complete public bundle without requiring a Git checkout."""
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import tempfile
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("distribution", ROOT / "tools/build_archives.py")
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


def local_links(base, docs):
    for source in docs:
        text = source.read_text(encoding="utf-8")
        for link in re.findall(r"\[[^\]]*\]\(([^)]+)\)", text):
            if link.startswith(("https://", "http://", "#", "sandbox:")):
                continue
            target = (source.parent / link.split("#")[0]).resolve()
            if not target.is_relative_to(base.resolve()) or not target.exists():
                yield f"{source.name}: {link}"


class DistributionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = ROOT / "tests/tmp"
        temp.mkdir(parents=True, exist_ok=True)
        cls.work = Path(tempfile.mkdtemp(dir=temp, prefix="distribution-"))
        cls.report = builder.build(cls.work)
        cls.browser = cls.work / cls.report["browser"]["file"]
        with ZipFile(cls.browser) as z:
            z.extractall(cls.work)
        cls.extracted = cls.browser.with_suffix("")

    def test_archives_and_guide(self):
        sums = (self.work / "SHA256SUMS.txt").read_text(encoding="utf-8").splitlines()
        self.assertEqual(len(sums), 7)
        guide = (ROOT / "docs/INSTALL.md").read_text(encoding="utf-8")
        self.assertEqual(sorted(p.name for p in self.work.glob("*.zip")),
                         sorted(re.findall(r"sentence-maze-[\w.-]+\.zip", guide)))
        again = builder.build(self.work / "rebuilt")
        self.assertEqual(again, self.report)
        for line in sums:
            sha, name = line.split("  ")
            self.assertEqual(sha, hashlib.sha256((self.work / name).read_bytes()).hexdigest())
            with ZipFile(self.work / name) as z:
                self.assertIsNone(z.testzip())
                self.assertEqual(len(z.namelist()), len(set(z.namelist())))
                for path in z.namelist():
                    self.assertFalse(set(path.split("/")) & {"gpt", ".venv", "tests", "output", "node_modules", ".."})
                    self.assertNotIn(b"chatgpt.com/g/", z.read(path))

    def test_offline_files_and_versions(self):
        base = self.extracted
        self.assertEqual(self.report["studioVersion"], "2.0.0")
        for source in ["index.html", "editor/index.html"]:
            text = (base / source).read_text(encoding="utf-8")
            self.assertIn("const APP_VERSION='2.0.0'", text)
            self.assertNotIn("aiGptUrl", text)
            self.assertNotRegex(text, r"<script\b[^>]*\bsrc=")
        listing = (base / "MANIFEST_SHA256.txt").read_text(encoding="utf-8")
        self.assertEqual(len(listing.splitlines()), len(builder.BROWSER_FILES)+1)
        for line in listing.splitlines():
            sha, name = line.split("  ")
            self.assertEqual(sha, hashlib.sha256((base / name).read_bytes()).hexdigest())
        self.assertEqual(list(local_links(base, base.rglob("*.md"))), [])
        for name in ["simple.maze-project.json", "simple.textmaze"]:
            data = json.loads((base / "samples" / name).read_text(encoding="utf-8"))
            self.assertEqual(data["formatVersion"], self.report["dataFormatVersion"])

    def test_document_links(self):
        docs = list(ROOT.glob("*.md"))
        for folder in ["docs", "samples", "editor", "plugin"]:
            docs.extend((ROOT / folder).rglob("*.md"))
        docs.extend((ROOT / "tests").glob("*.md"))
        self.assertEqual(list(local_links(ROOT, docs)), [])


if __name__ == "__main__":
    unittest.main()
