"""Build the browser bundle, five-skill plugin and skill ZIPs from maintained sources."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "plugin"
VERSION = "2.0.0"
BROWSER_FILES = (
    "index.html", "LICENSE", "USER_GUIDE.md", "FILE_FORMATS.md", "PRIVACY.md",
    "editor/index.html", "editor/README.md", "editor/RECOVERY_LOAD_SPEC.md", "editor/PREVIEW_OUTPUT_SPEC.md",
    "editor/samples/README.md", "editor/samples/sample-invalid-maze-ai-result.json",
    "editor/samples/sample-preview-adaptation-report.json", "editor/samples/sample-preview-maze-ai-result.json",
    "editor/samples/sample-result-missing-closers.json.txt", "editor/samples/sample-result-truncated-string.json.txt",
    "samples/README.md", "samples/sample.textmaze", "samples/sample-maze-project.json",
    "samples/simple.textmaze", "samples/simple.maze-project.json", "images/simple.png", "images/sample_maze.png",
    "samples/ai-exchange/sample-maze-ai-request.json", "samples/ai-exchange/sample-maze-ai-result.json",
    "samples/sample-design-presets.textmaze-designs", "samples/sample-generation-presets.textmaze-generations",
    "samples/sample-writing-presets.textmaze-writings",
    "schemas/maze-project.schema.json", "schemas/maze-ai-request.schema.json",
    "schemas/maze-ai-result.schema.json", "schemas/text-maze-data.schema.json",
)
SKILL_NAME = "sentence-maze-maker"
IDEAS_NAME = "sentence-maze-ideas"
RENDERER_NAME = "sentence-maze-renderer"
STRUCTURE_NAME = "sentence-maze-structure"
AUTO_NAME = "sentence-maze-simple-auto"
AUTO_FILES = ("SKILL.md", "LICENSE", "agents/openai.yaml", "references/AUTONOMOUS.md")
SKILL_FILES = (
    "SKILL.md", "LICENSE", "agents/openai.yaml",
    "scripts/run_maze_validator.py", "scripts/maze_data_validator.py", "scripts/requirements.txt",
    "references/RUNTIME.md", "references/IDEA_INTAKE.md", "references/PROJECT_WORKFLOW.md", "references/GENERATION_WORKFLOW.md", "references/MAZE_AI_WRITING_RULES.md",
    "references/maze-ai-request.schema.json", "references/maze-ai-result.schema.json",
)
IDEAS_FILES = ("SKILL.md", "LICENSE", "agents/openai.yaml")
RENDERER_FILES = ("SKILL.md", "LICENSE", "agents/openai.yaml", "references/RUNTIME.md", "references/PRESENTATION.md", "scripts/present_maze.py",
                  "scripts/render_maze.py", "scripts/export_png.cjs", "scripts/export_native.cjs", "assets/preview.html", "assets/render-model.js",
                  "assets/preview.js", "assets/maze-core.js", "assets/core-source.json")
STRUCTURE_FILES = ("SKILL.md", "LICENSE", "agents/openai.yaml", "references/RUNTIME.md", "references/PRESETS.md",
                   "scripts/maze_project.cjs", "scripts/maze_quality.cjs", "scripts/maze_presets.cjs", "assets/maze-core.js", "assets/core-source.json")


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def checksums(files: dict[str, bytes]) -> bytes:
    return "".join(f"{digest(data)}  {name}\n" for name, data in sorted(files.items())).encode("utf-8")


def _skill_version(skill: Path) -> str:
    # Build-time only: the distributed skill does not need PyYAML.
    import yaml
    frontmatter = yaml.safe_load((skill / "SKILL.md").read_text(encoding="utf-8").split("---", 2)[1])
    if frontmatter["name"] != skill.name:
        raise ValueError("Skill directory and frontmatter name differ")
    return frontmatter["metadata"]["version"]


def _write_zip(path: Path, files: dict[str, bytes]) -> dict:
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name, data in sorted(files.items()):
            info = zipfile.ZipInfo(name, date_time=(2026, 11, 15, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compresslevel=9)
    return {"file": path.name, "sha256": digest(path.read_bytes()), "bytes": path.stat().st_size,
            "entries": {name: digest(data) for name, data in sorted(files.items())}}


def build(output_dir: Path) -> dict:
    skill = SOURCE / "skills" / SKILL_NAME
    ideas = SOURCE / "skills" / IDEAS_NAME
    renderer = SOURCE / "skills" / RENDERER_NAME
    structure = SOURCE / "skills" / STRUCTURE_NAME
    auto = SOURCE / "skills" / AUTO_NAME
    manifest = json.loads((SOURCE / "plugin.json").read_text(encoding="utf-8"))
    version = _skill_version(skill)
    ideas_version = _skill_version(ideas)
    renderer_version = _skill_version(renderer)
    structure_version = _skill_version(structure)
    auto_version = _skill_version(auto)
    contents = {name: (skill / name).read_bytes() for name in SKILL_FILES}
    ideas_contents = {name: (ideas / name).read_bytes() for name in IDEAS_FILES}
    renderer_contents = {name: (renderer / name).read_bytes() for name in RENDERER_FILES}
    structure_contents = {name: (structure / name).read_bytes() for name in STRUCTURE_FILES}
    auto_contents = {name: (auto / name).read_bytes() for name in AUTO_FILES}
    plugin_name = manifest["name"]
    plugin_files = {f"{plugin_name}/{name}": (SOURCE / name).read_bytes()
                    for name in ("plugin.json", "LICENSE", "assets/studio-icon.png")}
    plugin_files.update({f"{plugin_name}/skills/{SKILL_NAME}/{name}": data for name, data in contents.items()})
    plugin_files.update({f"{plugin_name}/skills/{IDEAS_NAME}/{name}": data for name, data in ideas_contents.items()})
    plugin_files.update({f"{plugin_name}/skills/{RENDERER_NAME}/{name}": data for name, data in renderer_contents.items()})
    plugin_files.update({f"{plugin_name}/skills/{STRUCTURE_NAME}/{name}": data for name, data in structure_contents.items()})
    plugin_files.update({f"{plugin_name}/skills/{AUTO_NAME}/{name}": data for name, data in auto_contents.items()})
    skill_files = {f"{SKILL_NAME}/{name}": data for name, data in contents.items()}
    ideas_files = {f"{IDEAS_NAME}/{name}": data for name, data in ideas_contents.items()}
    renderer_files = {f"{RENDERER_NAME}/{name}": data for name, data in renderer_contents.items()}
    structure_files = {f"{STRUCTURE_NAME}/{name}": data for name, data in structure_contents.items()}
    auto_files = {f"{AUTO_NAME}/{name}": data for name, data in auto_contents.items()}
    output_dir = output_dir.resolve()
    if output_dir == SOURCE or SOURCE in output_dir.parents:
        raise ValueError("Write release archives outside the authoring directory")
    output_dir.mkdir(parents=True, exist_ok=True)
    folder = f"sentence-maze-studio-browser-v{VERSION}"
    browser = {name: (ROOT / name).read_bytes() for name in BROWSER_FILES}
    browser["README.md"] = (ROOT / "docs/BROWSER.md").read_bytes()
    browser["MANIFEST_SHA256.txt"] = checksums(browser)
    report = {
        "studioVersion": VERSION,
        "browser": _write_zip(output_dir / f"{folder}.zip", {f"{folder}/{k}": v for k, v in browser.items()}),
        "plugin": _write_zip(output_dir / f"sentence-maze-studio-plugin-v{manifest['version']}.zip", plugin_files),
        "skill": _write_zip(output_dir / f"sentence-maze-maker-skill-v{version}.zip", skill_files),
        "consultation": _write_zip(output_dir / f"sentence-maze-ideas-skill-v{ideas_version}.zip", ideas_files),
        "renderer": _write_zip(output_dir / f"sentence-maze-renderer-skill-v{renderer_version}.zip", renderer_files),
        "structure": _write_zip(output_dir / f"sentence-maze-structure-skill-v{structure_version}.zip", structure_files),
        "auto": _write_zip(output_dir / f"sentence-maze-simple-auto-skill-v{auto_version}.zip", auto_files),
        "pluginVersion": manifest["version"], "skillVersion": version,
        "consultationVersion": ideas_version,
        "rendererVersion": renderer_version,
        "structureVersion": structure_version,
        "autoVersion": auto_version,
        "dataFormatVersion": "1.0.0-draft.2",
    }
    (output_dir / f"sentence-maze-studio-v{VERSION}.json").write_bytes(
        (json.dumps(report, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
    (output_dir / "SHA256SUMS.txt").write_bytes(checksums({
        item["file"]: (output_dir / item["file"]).read_bytes()
        for item in report.values() if isinstance(item, dict)}))
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    result = build(args.output_dir)
    print(json.dumps({kind: {key: value for key, value in entry.items() if key != "entries"}
                      for kind, entry in result.items() if isinstance(entry, dict)}, ensure_ascii=False, indent=2))
