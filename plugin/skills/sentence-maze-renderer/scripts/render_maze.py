"""Build an offline HTML preview, then validate and export PNG without a browser.

Python 3.10+ standard library only. PNG uses Node + native Canvas by default.
The optional browser backend requires explicit selection. Inputs are never modified.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys

SKILL = Path(__file__).resolve().parents[1]
OUTPUT_NAMES = ("maze.html", "maze.png", "maze.maze-project.json", "maze.textmaze", "render-report.json")


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def build_html(project, result=None, request=None, *, mode="text", cell_size=None, scale=None):
    if not isinstance(project, dict) or project.get("documentType") != "maze-project":
        raise ValueError("maze-project.json with cell coordinates is required; maze-ai-request alone cannot be drawn")
    if result is None and not project.get("content"):
        raise ValueError("Provide maze-ai-result.json or a completed project containing content")
    payload = {"project": project, "result": result, "request": request,
               "options": {"mode": mode, "cellSize": cell_size, "scale": scale}}
    # Escape HTML parser delimiters even in JSON data; never interpolate text into executable code.
    encoded = json.dumps(payload, ensure_ascii=False, allow_nan=False).replace("&", "\\u0026").replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    assets = SKILL / "assets"
    template = (assets / "preview.html").read_text(encoding="utf-8")
    # Replace payload last so input text containing a template marker is kept literally.
    return template.replace("@@CORE@@", (assets / "maze-core.js").read_text(encoding="utf-8")).replace(
        "@@MODEL@@", (assets / "render-model.js").read_text(encoding="utf-8")).replace(
        "@@PREVIEW@@", (assets / "preview.js").read_text(encoding="utf-8")).replace("@@PAYLOAD@@", encoded)


def exporter_command(args):
    node = shutil.which(args.node)
    if not node:
        raise RuntimeError("Node is unavailable; open maze.html in a browser to validate and save PNG")
    script = "export_native.cjs" if args.png_backend == "native" else "export_png.cjs"
    command = [node, str(SKILL / "scripts" / script)]
    if args.png_backend == "native":
        if args.canvas_module:
            command.extend(["--canvas-module", str(args.canvas_module.resolve())])
        if args.font_file:
            command.extend(["--font-file", str(args.font_file.resolve())])
    elif args.playwright_module:
        command.extend(["--playwright-module", str(args.playwright_module.resolve())])
    return command


def run_exporter(command):
    completed = subprocess.run(command, capture_output=True, text=True, encoding="utf-8", timeout=120)
    try:
        report = json.loads(completed.stdout)
    except (ValueError, TypeError):
        raise RuntimeError("PNG exporter failed: " + (completed.stderr or completed.stdout)[-2000:])
    return report, completed.returncode


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", type=Path)
    parser.add_argument("--result", type=Path)
    parser.add_argument("--request", type=Path)
    parser.add_argument("--output-dir", type=Path)
    parser.add_argument("--mode", choices=("text", "answer", "structure", "labels"), default="text")
    parser.add_argument("--cell-size", type=int, choices=range(8, 81), metavar="8..80")
    parser.add_argument("--scale", type=int, choices=(1, 2))
    parser.add_argument("--html-only", action="store_true")
    parser.add_argument("--check-env", action="store_true")
    parser.add_argument("--png-backend", choices=("native", "browser"), default="native")
    parser.add_argument("--canvas-module", type=Path, help="Actual installed @napi-rs/canvas or canvas directory")
    parser.add_argument("--font-file", type=Path, help="Japanese font file for native PNG only; canonical settings stay unchanged")
    parser.add_argument("--node", default="node", help="Node executable name or actual path")
    parser.add_argument("--playwright-module", type=Path, help="Optional actual Playwright package directory")
    args = parser.parse_args()
    out = None
    created_html = False
    try:
        if args.check_env:
            report, code = run_exporter(exporter_command(args) + ["--check-env"])
            report.update(htmlAvailable=True, scope="environment-only")
        else:
            if not args.project or not args.output_dir:
                parser.error("--project and --output-dir are required")
            inputs = [p.resolve() for p in (args.project, args.result, args.request) if p]
            out = args.output_dir.resolve()
            if out == SKILL or SKILL in out.parents:
                raise ValueError("Write outputs outside the distributed skill directory")
            for name in OUTPUT_NAMES:
                target = out / name
                if target.resolve() in inputs or target.exists():
                    raise FileExistsError(f"Output already exists or would replace an input: {target}; use a new output directory")
            result = read_json(args.result) if args.result else None
            request = read_json(args.request) if args.request else None
            for supplied, data, document_type in ((args.result, result, "maze-ai-result"),
                                                   (args.request, request, "maze-ai-request")):
                if supplied and (not isinstance(data, dict) or data.get("documentType") != document_type):
                    raise ValueError(f"Expected {document_type} object in {supplied}; an invalid file is not an omitted input")
            html = build_html(read_json(args.project), result, request,
                              mode=args.mode, cell_size=args.cell_size, scale=args.scale)
            out.mkdir(parents=True, exist_ok=True)
            (out / "maze.html").write_text(html, encoding="utf-8")
            created_html = True
            report = {"ok": True, "status": "awaiting-browser", "validated": False, "html": str(out / "maze.html")}
            code = 0
            if not args.html_only:
                report, code = run_exporter(exporter_command(args) + ["--html", str(out / "maze.html"), "--output-dir", str(out)])
                report["html"] = str(out / "maze.html")
        if out:
            (out / "render-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    except (ValueError, OSError, RuntimeError, subprocess.TimeoutExpired) as error:
        code = 2
        report = {"ok": False, "status": "incomplete", "validated": False, "error": str(error)}
        if created_html:
            report["html"] = str(out / "maze.html")
        # Do not overwrite an earlier run's report on preflight failure.
        if created_html and not (out / "render-report.json").exists():
            (out / "render-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=True, indent=2))
    return code


if __name__ == "__main__":
    sys.exit(main())
