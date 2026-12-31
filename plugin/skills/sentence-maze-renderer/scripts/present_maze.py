"""Format a verified render for chat. Hosts still need to attach the actual files.

Python 3.10+, standard library. This does not upload, render, or claim that the
chat client successfully displayed an image. No input files are modified.
"""
from __future__ import annotations
import argparse
import json
from pathlib import Path
import re
import sys


def file_for(report, key):
    value = report.get(key)
    if not isinstance(value, str) or not value:
        raise ValueError("Missing render file: " + key)
    path = Path(value)
    if not path.is_absolute() or not path.is_file():
        raise ValueError("Render file must exist at an absolute path: " + key)
    return path


def target(uri, local):
    value = uri if uri is not None else local.as_posix()
    if not value or any(ord(c) < 32 or c in '<>' for c in value):
        raise ValueError("Invalid attachment URI")
    if re.match(r"(?i)^(javascript|data|vbscript):", value):
        raise ValueError("Unsupported attachment URI")
    # Angle brackets preserve spaces and parentheses in local paths and host URIs.
    return "<" + value + ">"


def presentation(report, *, mode="standard", png_uri=None, html_uri=None,
                 inline_unavailable=False, include_projects=False, project_uri=None, textmaze_uri=None):
    if mode not in ("standard", "simple-auto"):
        raise ValueError("Unknown presentation mode")
    if not isinstance(report, dict) or report.get("ok") is not True or report.get("status") != "rendered" or report.get("validated") is not True:
        raise ValueError("A successful, validated PNG render is required")
    png, html = file_for(report, "png"), file_for(report, "html")
    with png.open("rb") as stream:
        if stream.read(8) != b"\x89PNG\r\n\x1a\n":
            raise ValueError("Render output is not PNG")
    if (project_uri is not None or textmaze_uri is not None) and not include_projects:
        raise ValueError("Project links require --include-projects")
    lines = []
    if mode == "standard":
        project = json.loads(file_for(report, "project").read_text(encoding="utf-8-sig"))
        title = project.get("content", {}).get("title", "文章迷路")
        if not isinstance(title, str) or any(ord(c) < 32 for c in title):
            raise ValueError("Invalid title")
        lines.append(re.sub(r"([\\`*_{}\[\]()<>#+.!|~-])", r"\\\1", title))
    image_label = "[問題画像（PNG）]" if inline_unavailable else "![文章迷路]"
    lines.extend([image_label + "(" + target(png_uri, png) + ")", "[HTMLを開く・印刷する](" + target(html_uri, html) + ")"])
    if include_projects:
        lines.extend(["[プロジェクトJSON](" + target(project_uri, file_for(report, "project")) + ")",
                      "[作品データ](" + target(textmaze_uri, file_for(report, "textmaze")) + ")"])
    return "\n\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, required=True)
    parser.add_argument("--mode", choices=("standard", "simple-auto"), default="standard")
    parser.add_argument("--png-uri")
    parser.add_argument("--html-uri")
    parser.add_argument("--inline-unavailable", action="store_true", help="Only after the host cannot display the real PNG inline")
    parser.add_argument("--include-projects", action="store_true", help="Only when the user requests project/data files")
    parser.add_argument("--project-uri")
    parser.add_argument("--textmaze-uri")
    args = parser.parse_args()
    try:
        report = json.loads(args.report.read_text(encoding="utf-8-sig"))
        result = presentation(report, **{key: value for key, value in vars(args).items() if key != "report"})
    except (OSError, ValueError, TypeError, AttributeError) as error:
        print("Presentation unavailable: " + str(error), file=sys.stderr)
        return 2
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stdout.write(result)
    return 0


if __name__ == "__main__":
    sys.exit(main())
