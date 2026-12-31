"""Runtime, compatibility, and independent-package regression tests."""
from __future__ import annotations

import copy
import hashlib
import importlib.util
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

import yaml

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "plugin"
APP = ROOT
SKILL = SOURCE / "skills/sentence-maze-maker"
IDEAS = SOURCE / "skills/sentence-maze-ideas"
RENDERER = SOURCE / "skills/sentence-maze-renderer"
STRUCTURE = SOURCE / "skills/sentence-maze-structure"
AUTO = SOURCE / "skills/sentence-maze-simple-auto"


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def digest(data):
    return hashlib.sha256(data).hexdigest()


def normalized_text(path):
    return path.read_bytes().decode("utf-8-sig").replace("\r\r\n", "\n").replace("\r\n", "\n")


class SkillPackageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        base = ROOT / "tests/tmp/sentence-maze-skill-release"
        base.mkdir(parents=True, exist_ok=True)
        cls.work = Path(tempfile.mkdtemp(prefix="run-", dir=base)).resolve()
        assert cls.work.is_relative_to(base.resolve())
        cls.output = ROOT / "output/sentence-maze-skill-release" / ("v" + read_json(SOURCE / "plugin.json")["version"])
        cls.output.mkdir(parents=True, exist_ok=True)
        cls.runs = []
        cls.request = read_json(APP / "samples/ai-exchange/sample-maze-ai-request.json")
        cls.result = read_json(APP / "samples/ai-exchange/sample-maze-ai-result.json")
        cls.app_before = {str(p.relative_to(APP)): digest(p.read_bytes()) for p in [APP / "index.html", APP / "editor/index.html", *APP.glob("samples/**/*"), *APP.glob("schemas/*")] if p.is_file()}
        cls.builder = load_module("skill_archive_builder", ROOT / "tools/build_archives.py")
        cls.release = cls.builder.build(cls.work / "archives")
        cls.runner = load_module("skill_runner", SKILL / "scripts/run_maze_validator.py")
        cls.reference = load_module("current_app_reference", APP / "plugin/skills/sentence-maze-maker/scripts/maze_data_validator.py")
        cls.reference.SCHEMA_DIR = APP / "schemas"

    @classmethod
    def tearDownClass(cls):
        after = {str(p.relative_to(APP)): digest(p.read_bytes()) for p in [APP / "index.html", APP / "editor/index.html", *APP.glob("samples/**/*"), *APP.glob("schemas/*")] if p.is_file()}
        app_unchanged = cls.app_before == after
        report = {"runtimeCalls": len(cls.runs), "cases": cls.runs, "workDirectory": str(cls.work),
                  "appUnchanged": app_unchanged, "release": cls.release}
        (cls.output / "runtime-cases.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        assert app_unchanged, "Existing app changed"

    def fixture(self, label, value):
        path = self.work / (label + ".json")
        path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        return path

    def run_cli(self, label, command="validate-pair", request=None, result=None, expected=0,
                skill=SKILL, cwd=None, no_site=False):
        args = [sys.executable, "-B"] + (["-S"] if no_site else [])
        args += [str(skill / "scripts/run_maze_validator.py"), command]
        inputs = []
        if command != "check-env":
            inputs.append(request if isinstance(request, Path) else self.fixture(label + "-request", self.request if request is None else request))
        if command == "validate-pair":
            inputs.append(result if isinstance(result, Path) else self.fixture(label + "-result", self.result if result is None else result))
        args.extend(map(str, inputs))
        before = [p.read_bytes() for p in inputs]
        env = os.environ.copy()
        env.pop("PYTHONPATH", None)
        env.update({"PYTHONDONTWRITEBYTECODE": "1", "PYTHONIOENCODING": "utf-8", "PYTHONNOUSERSITE": "1",
                    "TMP": str(self.work), "TEMP": str(self.work)})
        proc = subprocess.run(args, cwd=cwd or self.work, env=env, capture_output=True,
                              text=True, encoding="utf-8", timeout=30)
        report = json.loads(proc.stdout)
        self.runs.append({"name": label, "exitCode": proc.returncode, "expected": expected, "output": report})
        self.assertEqual(proc.returncode, expected, (label, report, proc.stderr))
        self.assertEqual(report["ok"], expected == 0)
        self.assertEqual(report["infrastructureError"], expected == 2)
        self.assertEqual([p.read_bytes() for p in inputs], before, "Validation must not rewrite inputs")
        return report

    def clone_skill(self, name):
        target = self.work / name
        shutil.copytree(SKILL, target)
        return target

    def test_manifest_and_yaml(self):
        manifest = read_json(SOURCE / "plugin.json")
        self.assertEqual(manifest["name"], "cityedge-sentence-maze-studio")
        self.assertEqual(manifest["version"], "0.11.1")
        self.assertEqual(manifest["$schema"], "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json")
        interface = manifest["extensions"]["com.openai"]["interface"]
        self.assertLessEqual(len(interface["shortDescription"]), 30)
        self.assertEqual(interface["capabilities"], ["skills"])
        front = yaml.safe_load((SKILL / "SKILL.md").read_text(encoding="utf-8").split("---", 2)[1])
        self.assertEqual(front["name"], SKILL.name)
        self.assertEqual(front["metadata"]["version"], "1.4.1")
        ui = yaml.safe_load((SKILL / "agents/openai.yaml").read_text(encoding="utf-8"))
        self.assertTrue(ui.get("policy", {}).get("allow_implicit_invocation", True))
        self.assertTrue(25 <= len(ui["interface"]["short_description"]) <= 64)
        self.assertIn("$sentence-maze-maker", ui["interface"]["default_prompt"])
        ideas_front = yaml.safe_load((IDEAS / "SKILL.md").read_text(encoding="utf-8").split("---", 2)[1])
        self.assertEqual(ideas_front["name"], IDEAS.name)
        self.assertEqual(ideas_front["metadata"]["version"], "1.2.0")
        ideas_ui = yaml.safe_load((IDEAS / "agents/openai.yaml").read_text(encoding="utf-8"))
        self.assertTrue(ideas_ui.get("policy", {}).get("allow_implicit_invocation", True))
        self.assertTrue(25 <= len(ideas_ui["interface"]["short_description"]) <= 64)
        self.assertIn("$sentence-maze-ideas", ideas_ui["interface"]["default_prompt"])
        auto_front = yaml.safe_load((AUTO / "SKILL.md").read_text(encoding="utf-8").split("---", 2)[1])
        self.assertEqual((auto_front["name"], auto_front["metadata"]["version"]), (AUTO.name, "1.0.0"))
        auto_ui = yaml.safe_load((AUTO / "agents/openai.yaml").read_text(encoding="utf-8"))
        self.assertTrue(auto_ui.get("policy", {}).get("allow_implicit_invocation", True))
        self.assertTrue(25 <= len(auto_ui["interface"]["short_description"]) <= 64)
        self.assertIn("$sentence-maze-simple-auto", auto_ui["interface"]["default_prompt"])

    def test_plugin_identity_and_prompts(self):
        manifest = read_json(SOURCE / "plugin.json")
        self.assertEqual(manifest["author"]["name"], "cityedge")
        interface = manifest["extensions"]["com.openai"]["interface"]
        self.assertEqual(interface["displayName"], "文章迷路スタジオ")
        for key in ("composerIcon", "logo"):
            self.assertEqual((SOURCE / interface[key]).read_bytes()[:4], b"\x89PNG")
        self.assertIn("maze-ai-request.json をアップロードします。", interface["defaultPrompt"])

    def test_all_skill_links_stay_inside_skill(self):
        for skill in (SKILL, IDEAS, RENDERER, STRUCTURE, AUTO):
            for path in skill.rglob("*.md"):
                for link in re.findall(r"\[[^\]]*\]\(([^)]+)\)", path.read_text(encoding="utf-8")):
                    target = (path.parent / link.split("#", 1)[0]).resolve()
                    with self.subTest(file=path.name, link=link):
                        self.assertTrue(target.is_relative_to(skill.resolve()))
                        self.assertTrue(target.is_file())

    def test_reference_semantics_and_creative_workflow_preserved(self):
        # Lock down the v1 validation semantics, including the title-tab fix.
        pinned = {
            "scripts/maze_data_validator.py": "2c0a3edc899aa2bbc47937711de0fd543d0005a354f2c1fa27cc66555a5004ec",
            "references/MAZE_AI_WRITING_RULES.md": "e2b0d98097c70d230a8563fae0fe90cfe0e90be83e051fc7d1197a7b8dc60e4c"
        }
        for name, sha in pinned.items():
            self.assertEqual(digest(normalized_text(SKILL / name).encode("utf-8")), sha)
        for name in ("maze-ai-request.schema.json", "maze-ai-result.schema.json"):
            self.assertEqual(read_json(SKILL / "references" / name), read_json(APP / "schemas" / name))
        workflow = normalized_text(SKILL / "references/GENERATION_WORKFLOW.md")
        for term in ("正解", "分岐", "独立"):
            self.assertIn(term, workflow)

    def test_environment_and_valid_pair(self):
        env = self.run_cli("environment", command="check-env")["report"]
        self.assertEqual(env["scope"], "environment-only")
        self.assertEqual(Path(env["validator"]), SKILL / "scripts/maze_data_validator.py")
        self.run_cli("valid-request", command="validate-request")
        report = self.run_cli("valid-pair")
        self.assertEqual(report["report"]["pairReport"], self.reference.validate_result(self.request, self.result))

    def test_title_tabs_rejected(self):
        for number, title in enumerate(("\t森の物語", "森\t物語", "森の物語\t", "森\t\t物語", "\t\t")):
            with self.subTest(title=repr(title)):
                result = copy.deepcopy(self.result)
                result["title"] = title
                output = self.run_cli(f"title-tab-{number}", result=result, expected=1)
                self.assertIn("title:tab", output["report"]["pairReport"]["errors"])
                self.assertIn("title", output["report"]["pairReport"]["repairTargets"])

    def test_idea_plan_leaves_request_contract_unchanged(self):
        # Construct a valid empty-idea fixture, as if it had been issued by the maker.
        request = copy.deepcopy(self.request)
        request["requestId"] = "req_consultation_fixture"
        request["contract"]["creativeRequest"]["requestText"] = ""
        request["contractHash"] = self.reference.compute_contract_hash(request["contract"])
        issued = copy.deepcopy(request)
        result = copy.deepcopy(self.result)
        result.update({key: request[key] for key in ("projectId", "mazeRevision", "requestId", "contractHash")})
        result["contentDesign"]["theme"] = "相談で選んだ、森の中の小さな冒険。"
        self.run_cli("empty-idea-request", command="validate-request", request=request)
        self.run_cli("consulted-plan-existing-contract", request=request, result=result)
        self.assertEqual(request, issued)
        self.assertEqual(self.reference.compute_contract_hash(request["contract"]), issued["contractHash"])
        altered_request = copy.deepcopy(request)
        altered_request["contract"]["creativeRequest"]["requestText"] = result["contentDesign"]["theme"]
        self.run_cli("consultation-must-not-rewrite-contract", command="validate-request", request=altered_request, expected=1)
        altered_result = copy.deepcopy(result)
        altered_result["ideaBrief"] = "独自フィールドは不可"
        self.run_cli("consultation-must-not-add-result-fields", request=request, result=altered_result, expected=1)

    def test_title_boundaries(self):
        for number, title in enumerate(("森の物語", "森 物語", "森　物語", "森\\t物語", "森鳥", "𠮷" * 40)):
            result = copy.deepcopy(self.result)
            result["title"] = title
            self.run_cli(f"valid-title-{number}", result=result)
        for number, title in enumerate(("森", "森" * 41, "森\n物語", "森\r物語", "か\u3099く")):
            result = copy.deepcopy(self.result)
            result["title"] = title
            self.run_cli(f"invalid-title-{number}", result=result, expected=1)

    def test_invalid_results_rejected(self):
        mutations = {
            "identity": lambda x: x.update(requestId="req_other"),
            "hash": lambda x: x.update(contractHash="sha256:" + "0" * 64),
            "missing": lambda x: x["textBySegment"].pop("M01"),
            "extra": lambda x: x["textBySegment"].update(M99="余"),
            "length": lambda x: x["textBySegment"].update(M01=x["textBySegment"]["M01"] + "余"),
            "tab": lambda x: x["textBySegment"].update(M01="\t" + x["textBySegment"]["M01"][1:]),
            "space": lambda x: x["textBySegment"].update(M01=" " + x["textBySegment"]["M01"][1:]),
            "emoji": lambda x: x["textBySegment"].update(M01="😀" + x["textBySegment"]["M01"][1:]),
            "kanji": lambda x: x["decorationTextById"].update(K01="あ"),
            "missing-kanji": lambda x: x["decorationTextById"].clear(),
            "schema": lambda x: x.update(unexpected=True),
        }
        for name, mutate in mutations.items():
            with self.subTest(case=name):
                result = copy.deepcopy(self.result)
                mutate(result)
                output = self.run_cli("bad-result-" + name, result=result, expected=1)
                if "pairReport" in output["report"]:
                    self.assertEqual(output["report"]["pairReport"], self.reference.validate_result(self.request, result))

    def test_invalid_requests_rejected(self):
        mutations = {
            "type": lambda x: x.update(documentType="maze-project"),
            "hash": lambda x: x.update(contractHash="sha256:" + "0" * 64),
            "length": lambda x: x["contract"]["slots"]["main"][0].update(requiredLength=0),
            "missing": lambda x: x.pop("contract"),
        }
        for name, mutate in mutations.items():
            request = copy.deepcopy(self.request)
            mutate(request)
            self.run_cli("bad-request-" + name, command="validate-request", request=request, expected=1)

    def test_deferred_unicode_and_hash_semantics(self):
        for number, char in enumerate(("\u00a0", "©", "\ufe0e")):
            result = copy.deepcopy(self.result)
            result["textBySegment"]["M01"] = char + result["textBySegment"]["M01"][1:]
            self.run_cli(f"held-unicode-{number}", result=result)
        for char, expected in (("々", 1), ("﨑", 0)):
            result = copy.deepcopy(self.result)
            result["decorationTextById"]["K01"] = char
            self.run_cli("held-kanji-" + str(ord(char)), result=result, expected=expected)
        request = copy.deepcopy(self.request)
        request["contract"]["creativeRequest"]["requestText"] = "か\u3099く"
        raw = json.dumps(request["contract"], ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        request["contractHash"] = "sha256:" + digest(raw.encode("utf-8"))
        self.run_cli("held-nfd-hash-mismatch", command="validate-request", request=request, expected=1)
        request["contractHash"] = self.reference.compute_contract_hash(request["contract"])
        self.run_cli("held-nfd-normalized-hash", command="validate-request", request=request)

    def test_punctuation_stays_warning(self):
        result = copy.deepcopy(self.result)
        for sid in ("W01", "F01"):
            result["textBySegment"][sid] = result["textBySegment"][sid][:-1] + "。"
        last = self.request["contract"]["slots"]["main"][-1]["id"]
        result["textBySegment"][last] = result["textBySegment"][last][:-1] + "森"
        report = self.run_cli("held-warnings", result=result)["report"]["pairReport"]
        self.assertEqual(report, self.reference.validate_result(self.request, result))
        for warning in ("W01:terminal-punctuation", "F01:terminal-punctuation", "mainRoute:completion-review"):
            self.assertIn(warning, report["warnings"])

    def test_foreign_files_are_not_loaded(self):
        cwd = self.work / "unrelated cwd"
        cwd.mkdir()
        (cwd / "maze_data_validator.py").write_text('raise AssertionError("Foreign code was executed")\n', encoding="utf-8")
        for name in ("maze-ai-request.schema.json", "maze-ai-result.schema.json"):
            (cwd / name).write_text("false", encoding="utf-8")
        self.run_cli("foreign-files-valid", cwd=cwd)
        result = copy.deepcopy(self.result)
        result["title"] = "森\t物語"
        self.run_cli("foreign-files-tab", cwd=cwd, result=result, expected=1)

    def test_missing_bundled_files_do_not_search_elsewhere(self):
        cwd = self.work / "tempting fallback"
        cwd.mkdir()
        for rel in ("scripts/maze_data_validator.py", "references/maze-ai-request.schema.json", "references/maze-ai-result.schema.json"):
            shutil.copy2(SKILL / rel, cwd / Path(rel).name)
        for number, rel in enumerate(("scripts/maze_data_validator.py", "references/maze-ai-request.schema.json", "references/maze-ai-result.schema.json")):
            skill = self.clone_skill("missing-" + str(number))
            (skill / rel).unlink()
            output = self.run_cli("missing-bundle-" + str(number), skill=skill, cwd=cwd, expected=2)
            self.assertIn("同梱ファイル", output["launcherError"])

    def test_missing_dependency_and_malformed_json(self):
        for command in ("check-env", "validate-request", "validate-pair"):
            output = self.run_cli("no-jsonschema-" + command, command=command, no_site=True, expected=2)
            self.assertIn("jsonschema", output["launcherError"])
        path = self.work / "malformed.json"
        path.write_text('{"documentType":', encoding="utf-8")
        self.run_cli("inherited-json-error", command="validate-request", request=path, expected=2)

    def test_materialized_resources_and_bom_input(self):
        target = self.work / "取得したリソース standalone"
        for rel in ("scripts/run_maze_validator.py", "scripts/maze_data_validator.py",
                    "references/maze-ai-request.schema.json", "references/maze-ai-result.schema.json"):
            (target / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(SKILL / rel, target / rel)
        request = self.work / "依頼 空白 BOM.json"
        request.write_text(json.dumps(self.request, ensure_ascii=False), encoding="utf-8-sig")
        self.run_cli("materialized-files", skill=target, request=request)
        report = self.run_cli("materialized-environment", command="check-env", skill=target)["report"]
        self.assertEqual(Path(report["skillRoot"]), target)

    def test_archives_are_standalone_and_identical(self):
        contents = {}
        plugin_ideas = None
        plugin_renderer = None
        plugin_structure = None
        plugin_auto = None
        for kind in ("plugin", "skill", "consultation", "renderer", "structure", "auto"):
            info = self.release[kind]
            archive_path = self.work / "archives" / info["file"]
            self.assertEqual(digest(archive_path.read_bytes()), info["sha256"])
            with zipfile.ZipFile(archive_path) as archive:
                self.assertIsNone(archive.testzip())
                self.assertEqual(len(archive.namelist()), len(set(archive.namelist())))
                names = [PurePosixPath(name) for name in archive.namelist()]
                self.assertEqual(len({p.parts[0] for p in names}), 1)
                self.assertTrue(all(not p.is_absolute() and ".." not in p.parts for p in names))
                self.assertFalse(any(set(p.parts) & {".venv", "__pycache__", "tests", "output", "lookup", "instructions"} for p in names))
                extracted = self.work / ("ZIP 展開 " + kind)
                archive.extractall(extracted)
                for name in archive.namelist():
                    data = archive.read(name)
                    self.assertEqual(digest(data), info["entries"][name])
                    if not name.endswith(".png"):
                        self.assertFalse(data.startswith(b"\xef\xbb\xbf"))
                        data.decode("utf-8")
                if kind in ("consultation", "renderer", "structure", "auto"):
                    name, files = {"consultation": (self.builder.IDEAS_NAME, self.builder.IDEAS_FILES),
                                   "renderer": (self.builder.RENDERER_NAME, self.builder.RENDERER_FILES),
                                   "structure": (self.builder.STRUCTURE_NAME, self.builder.STRUCTURE_FILES),
                                   "auto": (self.builder.AUTO_NAME, self.builder.AUTO_FILES)}[kind]
                    prefix = name + "/"
                    contents[kind] = {name[len(prefix):]: archive.read(name) for name in archive.namelist()}
                    self.assertEqual(set(contents[kind]), set(files))
                    front = yaml.safe_load(contents[kind]["SKILL.md"].decode("utf-8").split("---", 2)[1])
                    self.assertEqual(front["name"], name)
                    if kind == "consultation":
                        self.assertFalse(any(name.endswith(".py") for name in archive.namelist()))
                    elif kind == "renderer":
                        self.check_renderer_archive(extracted / prefix, "standalone-renderer")
                    elif kind == "structure":
                        self.check_structure_archive(extracted / prefix, "standalone-structure")
                    continue
                if kind == "plugin":
                    skill_prefix = names[0].parts[0] + "/skills/"
                    self.assertEqual({p.parts[2] for p in names if len(p.parts) > 2 and p.parts[1] == "skills"},
                                     {self.builder.SKILL_NAME, self.builder.IDEAS_NAME, self.builder.RENDERER_NAME, self.builder.STRUCTURE_NAME, self.builder.AUTO_NAME})
                    auto_prefix = skill_prefix + self.builder.AUTO_NAME + "/"
                    plugin_auto = {name[len(auto_prefix):]: archive.read(name) for name in archive.namelist() if name.startswith(auto_prefix)}
                    ideas_prefix = skill_prefix + self.builder.IDEAS_NAME + "/"
                    plugin_ideas = {name[len(ideas_prefix):]: archive.read(name) for name in archive.namelist() if name.startswith(ideas_prefix)}
                    renderer_prefix = skill_prefix + self.builder.RENDERER_NAME + "/"
                    plugin_renderer = {name[len(renderer_prefix):]: archive.read(name) for name in archive.namelist() if name.startswith(renderer_prefix)}
                    self.check_renderer_archive(extracted / renderer_prefix, "plugin-renderer")
                    structure_prefix = skill_prefix + self.builder.STRUCTURE_NAME + "/"
                    plugin_structure = {name[len(structure_prefix):]: archive.read(name) for name in archive.namelist() if name.startswith(structure_prefix)}
                    self.check_structure_archive(extracted / structure_prefix, "plugin-structure")
                prefix = names[0].parts[0] + ("/skills/sentence-maze-maker/" if kind == "plugin" else "/")
                contents[kind] = {name[len(prefix):]: archive.read(name) for name in archive.namelist() if name.startswith(prefix)}
                skill = extracted / prefix
                self.run_cli("archive-environment-" + kind, command="check-env", skill=skill)
                self.run_cli("archive-pair-" + kind, skill=skill)
                result = copy.deepcopy(self.result)
                result["title"] = "森\t物語"
                self.run_cli("archive-tab-" + kind, skill=skill, result=result, expected=1)
        self.assertEqual(contents["plugin"], contents["skill"])
        self.assertEqual(plugin_ideas, contents["consultation"])
        self.assertEqual(plugin_renderer, contents["renderer"])
        self.assertEqual(plugin_structure, contents["structure"])
        self.assertEqual(plugin_auto, contents["auto"])
        self.assertEqual(set(contents["skill"]), set(self.builder.SKILL_FILES))
        rebuilt = self.builder.build(self.work / "rebuilt")
        for kind in ("plugin", "skill", "consultation", "renderer", "structure", "auto"):
            self.assertEqual(rebuilt[kind]["sha256"], self.release[kind]["sha256"])

    def check_renderer_archive(self, skill, label):
        out = self.work / label
        completed = subprocess.run([sys.executable, "-B", str(skill / "scripts/render_maze.py"),
                                    "--project", str(APP / "samples/sample-maze-project.json"),
                                    "--output-dir", str(out), "--html-only"], capture_output=True, encoding="utf-8")
        self.assertEqual(completed.returncode, 0, completed.stderr + completed.stdout)
        report = json.loads(completed.stdout)
        self.assertEqual(report["status"], "awaiting-browser")
        self.assertFalse(report["validated"])
        self.assertTrue((out / "maze.html").is_file())

    def check_structure_archive(self, skill, label):
        out = self.work / label
        completed = subprocess.run(["node", str(skill / "scripts/maze_project.cjs"), "generate",
                                    "--preset", "compactSquare", "--seed", "zip-test", "--output-dir", str(out)],
                                   capture_output=True, encoding="utf-8")
        self.assertEqual(completed.returncode, 0, completed.stderr + completed.stdout)
        report = json.loads(completed.stdout)
        self.assertEqual(report["status"], "generated")
        self.assertTrue(Path(report["files"]["project"]).is_file())
        request = read_json(Path(report["files"]["request"]))
        self.assertEqual(request["projectId"], report["projectId"])
        self.assertEqual(request["contractHash"], self.reference.compute_contract_hash(request["contract"]))


if __name__ == "__main__":
    unittest.main(verbosity=2)
