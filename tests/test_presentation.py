"""Final-response formatting; native rendering itself is checked in the ZIP pipeline."""
from __future__ import annotations
import copy
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from test_structure import SOURCE, ROOT, load

SKILL = SOURCE / "skills/sentence-maze-renderer"


class PresentationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        base = ROOT / "tests/tmp/sentence-maze-presentation"
        base.mkdir(parents=True, exist_ok=True)
        cls.work = Path(tempfile.mkdtemp(prefix="日本語 spaces-", dir=base))
        cls.module = load("maze_presentation", SKILL / "scripts/present_maze.py")
        # Known PNG fixture for the formatter, not an authored maze.
        shutil.copy2(SOURCE / "assets/studio-icon.png", cls.work / "image.png")
        (cls.work / "preview.html").write_text("<!doctype html><title>試験</title>", encoding="utf-8")
        (cls.work / "project.json").write_text(json.dumps({"content": {"title": "朝の[郵便] *迷路*"}}), encoding="utf-8")
        (cls.work / "work.textmaze").write_text("{}", encoding="utf-8")
        cls.report = dict(ok=True, status="rendered", validated=True, png=str(cls.work / "image.png"),
                          html=str(cls.work / "preview.html"), project=str(cls.work / "project.json"), textmaze=str(cls.work / "work.textmaze"))

    def test_both_modes_embed_images_and_hide_project_links(self):
        for mode in ("standard", "simple-auto"):
            before = copy.deepcopy(self.report)
            result = self.module.presentation(self.report, mode=mode)
            self.assertIn("![文章迷路](<", result)
            self.assertIn("[HTMLを開く・印刷する](<", result)
            self.assertNotIn("project.json", result)
            self.assertNotIn("textmaze", result)
            self.assertNotIn("```", result)
            self.assertEqual(len(result.strip().split("\n\n")), 2 if mode == "simple-auto" else 3)
            self.assertEqual(before, self.report)
        self.assertIn(r"朝の\[郵便\] \*迷路\*", self.module.presentation(self.report))

    def test_host_uris_and_explicit_fallback(self):
        result = self.module.presentation(self.report, mode="simple-auto", png_uri="sandbox:/fixture/image.png", html_uri="sandbox:/fixture/view.html")
        self.assertIn("![文章迷路](<sandbox:/fixture/image.png>)", result)
        self.assertNotIn(self.work.as_posix(), result)
        fallback = self.module.presentation(self.report, mode="simple-auto", inline_unavailable=True)
        self.assertNotIn("![", fallback)
        self.assertIn("[問題画像（PNG）]", fallback)
        self.assertEqual(len(fallback.strip().split("\n\n")), 2)

    def test_projects_are_only_included_when_requested(self):
        with self.assertRaises(ValueError):
            self.module.presentation(self.report, project_uri="sandbox:/fixture/project.json")
        result = self.module.presentation(self.report, mode="simple-auto", include_projects=True,
                                          project_uri="sandbox:/fixture/project.json", textmaze_uri="sandbox:/fixture/work.textmaze")
        self.assertIn("[プロジェクトJSON](<sandbox:/fixture/project.json>)", result)
        self.assertIn("[作品データ]", result)

    def test_incomplete_missing_or_invalid_files_do_not_look_successful(self):
        for updates in ({"status": "awaiting-browser"}, {"validated": False}, {"ok": False},
                        {"png": str(self.work / "missing.png")}, {"png": "relative.png"},
                        {"png": self.report["html"]}):
            with self.assertRaises(ValueError):
                self.module.presentation({**self.report, **updates})
        for uri in ("javascript:alert(1)", "x\n![injected]", "<not-a-uri>"):
            with self.assertRaises(ValueError):
                self.module.presentation(self.report, png_uri=uri)

    def test_portable_cli_is_utf8_and_read_only(self):
        isolated = self.work / "present_maze.py"
        shutil.copy2(SKILL / "scripts/present_maze.py", isolated)
        report_file = self.work / "render-report.json"
        report_file.write_text(json.dumps(self.report, ensure_ascii=False), encoding="utf-8")
        before = {p: p.read_bytes() for p in self.work.iterdir() if p.is_file()}
        proc = subprocess.run([sys.executable, "-B", str(isolated), "--report", str(report_file), "--mode", "simple-auto"],
                              cwd=self.work, capture_output=True, encoding="utf-8", timeout=10)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertTrue(proc.stdout.startswith("![文章迷路]"))
        for p, data in before.items():
            self.assertEqual(p.read_bytes(), data)


if __name__ == "__main__":
    unittest.main(verbosity=2)
