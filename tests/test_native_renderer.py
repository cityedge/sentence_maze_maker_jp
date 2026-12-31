"""Real native Canvas integration, without a browser. Set MAZE_CANVAS_MODULE_PATH."""
from __future__ import annotations
import copy
import hashlib
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest

from test_renderer import SOURCE, ROOT, APP, SKILL


def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


@unittest.skipUnless(os.environ.get("MAZE_CANVAS_MODULE_PATH"), "Set the actual native Canvas module path")
class NativeRendererTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        base = ROOT / "tests/tmp/sentence-maze-native"
        base.mkdir(parents=True, exist_ok=True)
        cls.work = Path(tempfile.mkdtemp(prefix="native-", dir=base))
        cls.project = read(APP / "samples/sample-maze-project.json")
        cls.result = read(APP / "samples/ai-exchange/sample-maze-ai-result.json")
        cls.request = read(APP / "samples/ai-exchange/sample-maze-ai-request.json")
        cls.runs = []

    @classmethod
    def tearDownClass(cls):
        output = ROOT / "output/sentence-maze-native" / cls.work.name
        output.mkdir(parents=True, exist_ok=True)
        (output / "checks.json").write_text(json.dumps({"work": str(cls.work), "runs": cls.runs}, ensure_ascii=False, indent=2), encoding="utf-8")

    def render(self, name, *, project=None, result=None, request=None, args=(), expected=0, skill=SKILL):
        dest = self.work / name
        dest.mkdir(parents=True, exist_ok=True)
        command = [sys.executable, "-B", str(skill / "scripts/render_maze.py"), "--output-dir", str(dest / "out")]
        inputs = {}
        for key, value in (("project", project if project is not None else self.project), ("result", result), ("request", request)):
            if value is not None:
                filename = dest / (key + ".json")
                filename.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")
                inputs[filename] = filename.read_bytes()
                command += ["--" + key, str(filename)]
        proc = subprocess.run(command + list(args), capture_output=True, encoding="utf-8", timeout=60)
        self.assertEqual(proc.returncode, expected, proc.stdout + proc.stderr)
        report = json.loads(proc.stdout)
        for filename, before in inputs.items():
            self.assertEqual(filename.read_bytes(), before)
        self.runs.append({"name": name, "code": proc.returncode, "report": report})
        if expected:
            for filename in ("maze.png", "maze.maze-project.json", "maze.textmaze"):
                self.assertFalse((dest / "out" / filename).exists())
        else:
            self.assertEqual(report["backend"], "native-canvas")
            self.assertFalse(report["browserUsed"])
            self.assertTrue(report["validated"])
            png = Path(report["png"]).read_bytes()
            self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
            self.assertEqual(struct.unpack(">II", png[16:24]), (report["width"], report["height"]))
        return report

    def test_portable_skill_without_browser_bridge(self):
        isolated = self.work / "日本語 単独描画"
        shutil.copytree(SKILL, isolated)
        (isolated / "scripts/export_png.cjs").unlink()  # Standard path must not need this file.
        report = self.render("portable", project=self.project, skill=isolated)
        self.assertEqual((report["width"], report["height"]), (1564, 860))
        self.assertEqual(read(report["project"]), self.project)

    def test_simple_v1_project_preserved(self):
        fixture = APP / "samples/simple.maze-project.json"
        before = fixture.read_bytes()
        project = read(fixture)
        report = self.render("fixture", project=project)
        self.assertEqual((report["width"], report["height"]), (988, 1244))
        self.assertEqual(read(report["project"]), project)
        self.assertEqual(fixture.read_bytes(), before)
        self.assertGreater(report["glyphsChecked"], 100)

    def test_four_modes_preserve_project_and_dimensions(self):
        hashes = set()
        for mode in ("text", "answer", "structure", "labels"):
            report = self.render("mode-" + mode, args=("--mode", mode))
            self.assertEqual((report["width"], report["height"]), (1564, 860))
            self.assertEqual(read(report["project"]), self.project)
            hashes.add(hashlib.sha256(Path(report["png"]).read_bytes()).hexdigest())
        self.assertEqual(len(hashes), 4)

    def test_result_integration_and_rejections(self):
        project = copy.deepcopy(self.project)
        project["content"] = None
        valid = self.render("integration", project=project, result=self.result, request=self.request)
        saved = read(valid["project"])
        self.assertEqual(saved["content"]["textBySegment"], self.result["textBySegment"])
        self.assertEqual(saved["maze"], project["maze"])
        cases = [("title-tab", lambda p, r: r.update(title="月\tの夜")),
                 ("id", lambda p, r: r.update(projectId="different")),
                 ("hash", lambda p, r: r.update(contractHash="sha256:" + "0" * 64)),
                 ("length", lambda p, r: r["textBySegment"].update(M01="あ")),
                 ("unicode-held", lambda p, r: r["textBySegment"].update(M01="\u00a0" + r["textBySegment"]["M01"][1:])),
                 ("stale", lambda p, r: p["creativeRequest"].update(requestText="変更")),
                 ("size", lambda p, r: p["presentation"]["title"].update(fontSize=999999))]
        for name, mutate in cases:
            p, r = copy.deepcopy(project), copy.deepcopy(self.result)
            mutate(p, r)
            report = self.render("reject-" + name, project=p, result=r, request=self.request, expected=1)
            self.assertEqual(report["status"], "rejected")

    def test_warning_and_nfd_contract_unchanged(self):
        p, r, req = copy.deepcopy(self.project), copy.deepcopy(self.result), copy.deepcopy(self.request)
        p["content"] = None
        p["creativeRequest"]["requestText"] = "か\u3099く"
        req["contract"]["creativeRequest"] = p["creativeRequest"]
        canonical = json.dumps(req["contract"], ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        digest = "sha256:" + hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        req["contractHash"] = r["contractHash"] = p["aiState"]["lastRequest"]["contractHash"] = digest
        r["textBySegment"]["W01"] = r["textBySegment"]["W01"][:-1] + "。"
        report = self.render("warning-nfd", project=p, result=r, request=req)
        self.assertTrue(report["validation"]["warnings"])
        self.assertEqual(read(report["project"])["aiState"]["lastRequest"]["contractHash"], digest)

    def test_font_failure_is_infrastructure_not_content_error(self):
        report = self.render("absent-font", args=("--font-file", str(self.work / "absent-font.ttf")), expected=2)
        self.assertEqual(report["status"], "incomplete")
        self.assertTrue(Path(report["html"]).is_file())
        command = ["node", "-e", "const e=require(process.argv[1]);const c=require(process.argv[2]);try {e.checkGlyphs(c,new Map([['40px sans-serif',new Set(['\\u0378'])]]));process.exit(1)}catch(x){if(!x.message.includes('missing-glyphs'))throw x}", str(SKILL / "scripts/export_native.cjs"), os.environ["MAZE_CANVAS_MODULE_PATH"]]
        result = subprocess.run(command, capture_output=True, encoding="utf-8")
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_no_child_process_and_html_scripts_are_not_executed(self):
        report = self.render("hostile", project=self.project)
        html = Path(report["html"])
        marker = self.work / "unexpected-script.txt"
        html.write_text(html.read_text(encoding="utf-8") + "<script>require('node:fs').writeFileSync(" + json.dumps(str(marker)) + ",'bad')</script>", encoding="utf-8")
        options = {"--html": str(html), "--output-dir": str(self.work / "guarded"), "--canvas-module": os.environ["MAZE_CANVAS_MODULE_PATH"]}
        guard = "const cp=require('node:child_process');for(const k of ['spawn','spawnSync','exec','execSync','execFile','execFileSync','fork'])cp[k]=()=>{throw Error('child process prohibited')};require(process.argv[1]).run(JSON.parse(process.argv[2])).then(r=>{if(!r.ok)throw Error(JSON.stringify(r));console.log(JSON.stringify(r))}).catch(e=>{console.error(e);process.exitCode=1});"
        proc = subprocess.run(["node", "-e", guard, str(SKILL / "scripts/export_native.cjs"), json.dumps(options)], capture_output=True, encoding="utf-8")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertFalse(json.loads(proc.stdout)["browserUsed"])
        self.assertFalse(marker.exists())

    def test_png_options_and_transparency_do_not_change_project(self):
        project = copy.deepcopy(self.project)
        project["presentation"]["backgrounds"]["outer"]["transparent"] = True
        project["presentation"]["backgrounds"]["inner"]["transparent"] = True
        report = self.render("transparent", project=project, args=("--cell-size", "40", "--scale", "1"))
        self.assertEqual(read(report["project"]), project)
        code = "const c=require(process.argv[1]);c.loadImage(process.argv[2]).then(img=>{const a=c.createCanvas(img.width,img.height);const x=a.getContext('2d');x.drawImage(img,0,0);if(x.getImageData(0,0,1,1).data[3]!==0)process.exit(1)})"
        proc = subprocess.run(["node", "-e", code, os.environ["MAZE_CANVAS_MODULE_PATH"], report["png"]], capture_output=True, encoding="utf-8")
        self.assertEqual(proc.returncode, 0, proc.stderr)

if __name__ == "__main__":
    unittest.main(verbosity=2)
