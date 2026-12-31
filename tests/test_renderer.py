"""Renderer packaging and infrastructure behavior; Canvas is tested in render_regression.cjs."""
from __future__ import annotations
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import yaml

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "plugin"
SKILL = SOURCE / "skills/sentence-maze-renderer"
APP = ROOT


def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


class RendererTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        base = ROOT / "tests/tmp/sentence-maze-renderer"
        base.mkdir(parents=True, exist_ok=True)
        cls.work = Path(tempfile.mkdtemp(prefix="python-", dir=base))
        cls.renderer = module("renderer", SKILL / "scripts/render_maze.py")
        cls.project = APP / "samples/sample-maze-project.json"

    def cli(self, label, *args):
        target = self.work / label
        proc = subprocess.run([sys.executable, "-B", str(SKILL / "scripts/render_maze.py"), "--project",
                               str(self.project), "--output-dir", str(target), *args], capture_output=True, encoding="utf-8")
        return proc.returncode, json.loads(proc.stdout), target

    def test_engine_provenance_and_license(self):
        sync = module("sync_renderer", ROOT / "tools/sync_renderer_core.py")
        engine, provenance = sync.expected()
        self.assertEqual((SKILL / "assets/maze-core.js").read_bytes(), engine)
        self.assertEqual(json.loads((SKILL / "assets/core-source.json").read_text(encoding="utf-8")), provenance)
        self.assertEqual((SKILL / "LICENSE").read_text(encoding="utf-8"), (APP / "LICENSE").read_text(encoding="utf-8"))

    def test_skill_metadata(self):
        front = yaml.safe_load((SKILL / "SKILL.md").read_text(encoding="utf-8").split("---", 2)[1])
        self.assertEqual(front["name"], SKILL.name)
        self.assertEqual(front["metadata"]["version"], "1.3.1")
        ui = yaml.safe_load((SKILL / "agents/openai.yaml").read_text(encoding="utf-8"))["interface"]
        self.assertTrue(25 <= len(ui["short_description"]) <= 64)
        self.assertIn("$sentence-maze-renderer", ui["default_prompt"])

    def test_no_node_preserves_unvalidated_html(self):
        code, report, out = self.cli("no-node", "--node", "no-such-maze-node-executable")
        self.assertEqual(code, 2)
        self.assertFalse(report["validated"])
        self.assertTrue((out / "maze.html").is_file())
        self.assertFalse((out / "maze.png").exists())

    def test_html_only_and_output_collision(self):
        before = self.project.read_bytes()
        code, report, out = self.cli("html-only", "--html-only")
        self.assertEqual(code, 0)
        self.assertFalse(report["validated"])
        self.assertEqual(report["status"], "awaiting-browser")
        files = {p.name: p.read_bytes() for p in out.iterdir()}
        code, report, _ = self.cli("html-only", "--html-only")
        self.assertEqual(code, 2)
        self.assertNotIn("html", report, "Do not advertise a previous run's file as a new result")
        self.assertEqual(files, {p.name: p.read_bytes() for p in out.iterdir()})
        self.assertEqual(before, self.project.read_bytes())

    def test_missing_playwright_preserves_html(self):
        code, report, out = self.cli("missing-playwright", "--png-backend", "browser", "--playwright-module", str(self.work / "absent-playwright"))
        self.assertEqual(code, 2)
        self.assertFalse(report["validated"])
        self.assertTrue((out / "maze.html").is_file())
        self.assertEqual(Path(report["html"]), out / "maze.html")

    def test_missing_native_canvas_preserves_html(self):
        code, report, out = self.cli("missing-canvas", "--canvas-module", str(self.work / "absent-canvas"))
        self.assertEqual(code, 2)
        self.assertEqual(report["backend"], "native-canvas")
        self.assertFalse(report["browserUsed"])
        self.assertTrue((out / "maze.html").is_file())
        self.assertFalse((out / "maze.png").exists())

    def test_supplied_null_file_is_not_silently_ignored(self):
        bad = self.work / "null.json"
        bad.write_text("null", encoding="utf-8")
        for kind in ("result", "request"):
            code, report, out = self.cli("null-" + kind, "--" + kind, str(bad), "--html-only")
            self.assertEqual(code, 2)
            self.assertFalse(report["validated"])
            self.assertFalse((out / "maze.html").exists())

    def test_request_without_coordinates_and_missing_result(self):
        request = json.loads((APP / "samples/ai-exchange/sample-maze-ai-request.json").read_text(encoding="utf-8"))
        with self.assertRaisesRegex(ValueError, "coordinates"):
            self.renderer.build_html(request)
        project = json.loads(self.project.read_text(encoding="utf-8"))
        project["content"] = None
        with self.assertRaisesRegex(ValueError, "result"):
            self.renderer.build_html(project)

    def test_payload_is_data_not_script_or_template(self):
        project = json.loads(self.project.read_text(encoding="utf-8"))
        title = "</script><script>x=1</script>"
        project["content"]["title"] = title
        project["creativeRequest"]["requestText"] = "@@CORE@@ & @@PREVIEW@@ @@MODEL@@ \u2028"
        html = self.renderer.build_html(project)
        self.assertNotIn(title, html)
        raw = html.split('<script id="maze-payload" type="application/json">')[1].split("</script>")[0]
        restored = json.loads(raw)
        self.assertEqual(restored["project"], project)


if __name__ == "__main__":
    unittest.main(verbosity=2)
