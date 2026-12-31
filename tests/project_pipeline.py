"""Exercise unpacked plugin/standalone ZIPs: seven presets and modes -> writing fixture -> PNG/HTML -> inline response.

The text is a synthetic capacity fixture. This does not simulate LLM conversations or literary quality.
"""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import zipfile

from test_structure import SOURCE, ROOT, PRESETS, candidate, load, read


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--canvas-module", type=Path, required=True)
    args = parser.parse_args()
    base = ROOT / "tests/tmp/sentence-maze-project-pipeline"
    base.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix="run-", dir=base))
    output = ROOT / "output/sentence-maze-project-pipeline" / work.name
    output.mkdir(parents=True, exist_ok=True)
    builder = load("pipeline_builder", ROOT / "tools/build_archives.py")
    release = builder.build(work / "archives")
    roots = {}
    for kind in ("plugin", "structure", "skill", "renderer"):
        info = release[kind]
        archive = work / "archives" / info["file"]
        assert hashlib.sha256(archive.read_bytes()).hexdigest() == info["sha256"]
        target = work / ("展開 " + kind)
        with zipfile.ZipFile(archive) as z:
            assert z.testzip() is None
            z.extractall(target)
        roots[kind] = next(target.iterdir())

    runs = []
    def run(command):
        completed = subprocess.run([str(x) for x in command], capture_output=True, encoding="utf-8", timeout=120)
        assert completed.returncode == 0, completed.stdout + completed.stderr
        report = json.loads(completed.stdout)
        assert report["ok"], report
        return report

    cases = [("plugin", p, "standard") for p in PRESETS] + [("standalone", "compactSquare", "standard"),
             ("plugin", None, "simple-auto"), ("plugin", "compactSquare", "simple-auto")]
    for mode, preset, workflow in cases:
        dest = output / (mode + "-" + (preset or "default") + "-" + workflow)
        if mode == "plugin":
            skills = roots["plugin"] / "skills"
            structure, maker, renderer = (skills / name for name in (builder.STRUCTURE_NAME, builder.SKILL_NAME, builder.RENDERER_NAME))
        else:
            structure, maker, renderer = roots["structure"], roots["skill"], roots["renderer"]
        cli = structure / "scripts/maze_project.cjs"
        seed = "quality-calibration-3" if mode == "standalone" else "pipeline-check"
        preset_args = ["--preset", preset] if preset else []
        gen = run(["node", cli, "generate", "--mode", workflow, *preset_args, "--seed", seed, "--output-dir", dest / "01-structure"])
        assert gen["mode"] == workflow
        assert gen["preset"] == (preset or "simplePortrait")
        assert gen["quality"]["attempts"][-1]["accepted"]
        if mode == "standalone":
            assert gen["quality"]["attemptCount"] > 1 and not gen["quality"]["attempts"][0]["accepted"]
        project_before = read(gen["files"]["project"])
        # Represents a return from consultation: recovering the request must retain its identity.
        prepared = run(["node", cli, "prepare", "--project", gen["files"]["project"], "--output-dir", dest / "02-prepared"])
        assert prepared["requestId"] == gen["requestId"] and not prepared["requestIssued"]
        request = read(prepared["files"]["request"])
        result = candidate(request)
        result_path = dest / "candidate.maze-ai-result.json"
        result_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        validation = run([sys.executable, "-B", maker / "scripts/run_maze_validator.py", "validate-pair",
                          prepared["files"]["request"], result_path])
        merged = run(["node", cli, "integrate", "--project", prepared["files"]["project"], "--request", prepared["files"]["request"],
                      "--result", result_path, "--output-dir", dest / "03-written"])
        completed_project = read(merged["files"]["project"])
        assert completed_project["maze"] == project_before["maze"]
        assert completed_project["content"]["textBySegment"] == result["textBySegment"]
        png = run([sys.executable, "-B", renderer / "scripts/render_maze.py", "--project", merged["files"]["project"],
                   "--output-dir", dest / "04-rendered", "--canvas-module", args.canvas_module])
        assert png["status"] == "rendered" and png["validated"]
        assert png["backend"] == "native-canvas" and png["browserUsed"] is False
        raw = Path(png["png"]).read_bytes()
        assert raw[:8] == b"\x89PNG\r\n\x1a\n"
        assert struct.unpack(">II", raw[16:24]) == (png["width"], png["height"])
        assert read(png["project"])["maze"] == project_before["maze"]
        assert read(png["project"])["content"] == completed_project["content"]
        assert read(gen["files"]["project"]) == project_before
        presentation = subprocess.run([sys.executable, "-B", str(renderer / "scripts/present_maze.py"), "--mode", workflow,
                                       "--report", str(dest / "04-rendered/render-report.json")], capture_output=True, encoding="utf-8", timeout=15)
        assert presentation.returncode == 0, presentation.stderr
        assert "![文章迷路](<" in presentation.stdout and "[HTMLを開く・印刷する]" in presentation.stdout
        assert "maze.maze-project.json" not in presentation.stdout and "maze.textmaze" not in presentation.stdout
        assert len(presentation.stdout.strip().split("\n\n")) == (2 if workflow == "simple-auto" else 3)
        (dest / "final-response.md").write_text(presentation.stdout, encoding="utf-8")
        runs.append({"mode": mode, "workflow": workflow, "preset": gen["preset"], "inlineMarkdown": True, "projectsHidden": True,
                     "quality": gen["quality"], "requestId": request["requestId"], "validatedPair": validation["ok"],
                     "integrated": merged["status"], "render": png, "pngSha256": hashlib.sha256(raw).hexdigest()})

    report = {"ok": True, "text": "synthetic capacity fixture; conversations and literary quality are not automated", "runs": runs,
              "archives": {key: value["sha256"] for key, value in release.items() if isinstance(value, dict)}}
    (output / "pipeline-cases.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"ok": True, "pipelines": len(runs), "output": str(output)}, ensure_ascii=True, indent=2))


if __name__ == "__main__":
    main()
