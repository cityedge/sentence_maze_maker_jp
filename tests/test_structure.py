"""Canonical project lifecycle, seven presets, contracts, standalone runtime, and frozen semantics."""
from __future__ import annotations
import copy
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

import jsonschema
import yaml

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "plugin"
APP = ROOT
SKILL = SOURCE / "skills/sentence-maze-structure"
PRESETS = ("compactLandscape", "standardLandscape", "compactSquare", "standardSquare", "compactPortrait", "standardPortrait", "simplePortrait")


def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


def candidate(request):
    """Synthetic capacity fixture, not a claim about authored language quality."""
    result = {key: request[key] for key in ("formatVersion", "projectId", "mazeRevision", "requestId", "contractHash")}
    result.update(documentType="maze-ai-result", title="構造連携試験", contentDesign={
        "theme": "容量とデータ連携の機械試験", "writerPersona": "試験用", "mainRoutePlan": "全区間を確認する",
        "wrongRouteApproach": "分岐長を確認する", "fillerApproach": "独立文長を確認する"}, textBySegment={}, decorationTextById={})
    slots = request["contract"]["slots"]
    for slot in slots["main"] + [b["wrongSegment"] for b in slots["branches"]] + slots["fillers"]:
        result["textBySegment"][slot["id"]] = "あ" * slot["requiredLength"]
    last = slots["main"][-1]["id"]
    result["textBySegment"][last] = result["textBySegment"][last][:-1] + "。"
    result["decorationTextById"] = {slot["id"]: "森" for slot in slots["decorations"]}
    return result


class StructureTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        base = ROOT / "tests/tmp/sentence-maze-structure"
        base.mkdir(parents=True, exist_ok=True)
        cls.work = Path(tempfile.mkdtemp(prefix="regression-", dir=base))
        cls.runs = []
        cls.sample = read(APP / "samples/sample-maze-project.json")
        cls.sample_request = read(APP / "samples/ai-exchange/sample-maze-ai-request.json")
        cls.sample_result = read(APP / "samples/ai-exchange/sample-maze-ai-result.json")
        cls.reference = load("structure_reference", APP / "plugin/skills/sentence-maze-maker/scripts/maze_data_validator.py")
        cls.reference.SCHEMA_DIR = APP / "schemas"
        cls.schemas = {name: jsonschema.Draft202012Validator(read(APP / ("schemas/" + name + ".schema.json")),
                                                            format_checker=jsonschema.FormatChecker())
                       for name in ("maze-project", "maze-ai-request", "maze-ai-result")}

    @classmethod
    def tearDownClass(cls):
        out = ROOT / "output/sentence-maze-structure"
        out.mkdir(parents=True, exist_ok=True)
        (out / "regression.json").write_text(json.dumps({"calls": len(cls.runs), "runs": cls.runs, "work": str(cls.work)},
                                                        ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    def file(self, label, value, bom=False):
        target = self.work / (label + ".json")
        target.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8-sig" if bom else "utf-8")
        return target

    def run_cli(self, label, command, *, expected=0, skill=SKILL, **options):
        out = self.work / label
        if command not in ("check-env", "list-presets"):
            options["output-dir"] = out
        args = ["node", str(skill / "scripts/maze_project.cjs"), command]
        inputs = {}
        for key, value in options.items():
            args.append("--" + key)
            if value is not True:
                args.append(str(value))
            if key in ("project", "request", "result", "creative-request"):
                inputs[Path(value)] = Path(value).read_bytes()
        completed = subprocess.run(args, cwd=self.work, capture_output=True, encoding="utf-8", timeout=30)
        self.assertEqual(completed.returncode, expected, completed.stdout + completed.stderr)
        self.assertEqual(completed.stderr, "")
        report = json.loads(completed.stdout)
        self.runs.append({"label": label, "code": completed.returncode, "report": report})
        for p, data in inputs.items():
            self.assertEqual(p.read_bytes(), data, "Input changed: " + str(p))
        return report

    def test_skill_and_source_provenance(self):
        sync = load("structure_sync", ROOT / "tools/sync_renderer_core.py")
        engine, provenance = sync.expected()
        self.assertEqual((SKILL / "assets/maze-core.js").read_bytes(), engine)
        self.assertEqual(read(SKILL / "assets/core-source.json"), provenance)
        self.assertEqual((SKILL / "LICENSE").read_text(encoding="utf-8"), (APP / "LICENSE").read_text(encoding="utf-8"))
        front = yaml.safe_load((SKILL / "SKILL.md").read_text(encoding="utf-8").split("---", 2)[1])
        self.assertEqual(front["name"], SKILL.name)
        self.assertEqual(front["metadata"]["version"], "1.3.1")
        ui = yaml.safe_load((SKILL / "agents/openai.yaml").read_text(encoding="utf-8"))["interface"]
        self.assertTrue(25 <= len(ui["short_description"]) <= 64)
        self.assertIn("$sentence-maze-structure", ui["default_prompt"])

    def test_start_modes_defaults_and_size_overrides_are_independent(self):
        cases = [("normal", {}, "standard", "compactSquare", (21, 21)),
                 ("simple-auto", {"mode": "simple-auto"}, "simple-auto", "simplePortrait", (13, 17)),
                 ("normal-simple", {"mode": "standard", "preset": "simplePortrait"}, "standard", "simplePortrait", (13, 17)),
                 ("auto-square", {"mode": "simple-auto", "size": "21x21"}, "simple-auto", "compactSquare", (21, 21)),
                 ("auto-landscape", {"mode": "simple-auto", "preset": "compactLandscape", "size": "24×18"}, "simple-auto", "compactLandscape", (24, 18))]
        for label, args, mode, preset, dims in cases:
            report = self.run_cli(label, "generate", seed="mode-check", **args)
            self.assertEqual((report["mode"], report["preset"]), (mode, preset))
            project = read(report["files"]["project"])
            self.schemas["maze-project"].validate(project)
            params = project["maze"]["generation"]["parameters"]
            self.assertEqual((params["gridWidth"], params["gridHeight"]), dims)
            self.assertNotIn("mode", project)
            self.assertNotIn("mode", read(report["files"]["request"])["contract"])
            if preset == "simplePortrait":
                self.assertEqual((params["mainTarget"], params["branchCount"], params["fillerMax"]), (100, 3, 24))
        for index, args in enumerate(({"mode": "other"}, {"size": "15x15"}, {"size": "13"},
                                      {"preset": "compactSquare", "size": "13x17"})):
            self.run_cli("bad-start-" + str(index), "generate", expected=1, **args)
            self.assertFalse((self.work / ("bad-start-" + str(index))).exists())

    def test_finished_layout_quality_regressions(self):
        proc = subprocess.run(["node", "--test", str(ROOT / "tests/quality_regression.cjs")],
                              capture_output=True, encoding="utf-8", timeout=30)
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)

    def test_rejected_candidate_retries_and_records_reproducible_actual_seed(self):
        seed = "quality-calibration-3"
        projects = []
        for index in range(2):
            report = self.run_cli("quality-retry-" + str(index), "generate", seed=seed)
            quality = report["quality"]
            self.assertEqual(quality["requestedSeed"], seed)
            self.assertFalse(quality["attempts"][0]["accepted"])
            self.assertTrue(quality["attempts"][-1]["accepted"])
            self.assertGreater(quality["attemptCount"], 1)
            self.assertLessEqual(quality["attemptCount"], quality["maxAttempts"])
            self.assertNotEqual(report["seed"], seed)
            self.assertEqual(report["seed"], quality["acceptedSeed"])
            project = read(report["files"]["project"])
            self.schemas["maze-project"].validate(project)
            self.assertEqual(project["maze"]["generation"]["seed"], report["seed"])
            self.assertNotIn("quality", project)
            self.assertEqual(read(Path(report["files"]["project"]).with_name("project-report.json"))["quality"], quality)
            projects.append(project)
        actual_seed = projects[0]["maze"]["generation"]["seed"]
        replay = self.run_cli("quality-actual-seed", "generate", seed=actual_seed)
        self.assertEqual(replay["quality"]["attemptCount"], 1)
        for project in [projects[1], read(replay["files"]["project"])]:
            self.assertEqual(project["maze"]["layout"], projects[0]["maze"]["layout"])
            self.assertEqual(project["maze"]["structure"], projects[0]["maze"]["structure"])

    def test_quality_exhaustion_returns_diagnostics_without_project_files(self):
        isolated = self.work / "forced-poor-generator"
        shutil.copytree(SKILL, isolated)
        # Fault injection only in a disposable copy: every retry returns a known
        # valid but monotonous layout. The maintained engine remains untouched.
        engine = isolated / "assets/maze-core.js"
        with engine.open("a", encoding="utf-8", newline="\n") as stream:
            stream.write("\nconst originalCoreForQualityTest = globalThis.MazeCore;\n"
                         "globalThis.MazeCore = {...originalCoreForQualityTest, generateV1Project: "
                         "(config, ...rest) => originalCoreForQualityTest.generateV1Project("
                         "{...config, seed: 'quality-calibration-0'}, ...rest)};\n")
        report = self.run_cli("quality-exhausted", "generate", skill=isolated,
                              preset="standardLandscape", seed="budget-test", expected=2)
        self.assertFalse(report["ok"])
        self.assertEqual(report["status"], "incomplete")
        self.assertIn("quality:exhausted", report["errors"][0])
        self.assertIsNone(report["quality"]["acceptedSeed"])
        self.assertEqual(report["quality"]["attemptCount"], 8)
        self.assertTrue(all(not row["accepted"] for row in report["quality"]["attempts"]))
        self.assertFalse((self.work / "quality-exhausted").exists())

    def test_seven_presets_schema_and_repeatability(self):
        catalog = self.run_cli("presets", "list-presets")["presets"]
        self.assertEqual(tuple(catalog), PRESETS)
        dimensions = ((24,18), (28,20), (21,21), (24,24), (16,28), (18,32), (13,17))
        for preset, dims in zip(PRESETS, dimensions):
            originals = []
            for repetition, seed in enumerate(("same-seed", "same-seed", "different-seed")):
                report = self.run_cli(preset + str(repetition), "generate", preset=preset, seed=seed)
                self.assertTrue(report["quality"]["attempts"][-1]["accepted"])
                project, request = read(report["files"]["project"]), read(report["files"]["request"])
                self.schemas["maze-project"].validate(project)
                self.schemas["maze-ai-request"].validate(request)
                self.assertEqual(project["maze"]["generation"]["presetId"], preset)
                params = project["maze"]["generation"]["parameters"]
                self.assertEqual((params["gridWidth"], params["gridHeight"]), dims)
                self.assertEqual(request["contractHash"], self.reference.compute_contract_hash(request["contract"]))
                self.assertIsNone(project["content"])
                self.assertEqual(request["projectId"], project["projectId"])
                self.assertEqual(request["requestId"], project["aiState"]["lastRequest"]["requestId"])
                for slot in request["contract"]["slots"]["main"]:
                    self.assertEqual(slot["requiredLength"], len(project["maze"]["layout"]["segmentCells"][slot["id"]]))
                originals.append(project)
            self.assertEqual(originals[0]["maze"]["layout"], originals[1]["maze"]["layout"])
            self.assertNotEqual(originals[0]["projectId"], originals[1]["projectId"])
            self.assertNotEqual(originals[0]["maze"]["layout"], originals[2]["maze"]["layout"])

    def test_resume_reuses_exact_request_and_project(self):
        source = self.file("resume-input", self.sample, bom=True)
        report = self.run_cli("resume", "prepare", project=source)
        self.assertFalse(report["requestIssued"])
        self.assertEqual(read(report["files"]["request"]), self.sample_request)
        self.assertEqual(read(report["files"]["project"]), self.sample)
        report2 = self.run_cli("resume-again", "prepare", project=report["files"]["project"])
        self.assertEqual(report2["requestId"], report["requestId"])

    def test_missing_stamp_and_explicit_renewal(self):
        for label, stamp, options in (("no-stamp", None, {}), ("renew", self.sample["aiState"]["lastRequest"], {"renew-request": True})):
            project = copy.deepcopy(self.sample)
            project["aiState"]["lastRequest"] = stamp
            report = self.run_cli(label, "prepare", project=self.file(label + "-input", project), **options)
            output = read(report["files"]["project"])
            self.assertTrue(report["requestIssued"])
            self.assertTrue(report["clearedContent"])
            self.assertIsNone(output["content"])
            self.assertIsNone(output["aiState"]["lastResultImport"])
            self.assertNotEqual(report["requestId"], self.sample_request["requestId"])
            for key in ("maze", "presentation", "creativeRequest", "writingRules", "projectId"):
                self.assertEqual(output[key], self.sample[key])

    def test_changed_contract_rejects_until_explicit_renewal(self):
        project = copy.deepcopy(self.sample)
        project["creativeRequest"]["requestText"] = "新しい希望"
        p = self.file("changed", project)
        self.run_cli("stale", "prepare", project=p, expected=1)
        self.run_cli("stale-import", "integrate", project=p, result=self.file("old-result", self.sample_result), expected=1)
        renewed = self.run_cli("changed-renew", "prepare", project=p, **{"renew-request": True})
        self.run_cli("old-result-rejected", "integrate", project=renewed["files"]["project"], result=self.work / "old-result.json", expected=1)

    def test_integrate_generated_request_then_resume(self):
        gen = self.run_cli("integration-generation", "generate", seed="integration")
        original = read(gen["files"]["project"])
        request = read(gen["files"]["request"])
        result = candidate(request)
        self.schemas["maze-ai-result"].validate(result)
        self.assertEqual(self.reference.validate_result(request, result)["errors"], [])
        merged = self.run_cli("integration", "integrate", project=gen["files"]["project"],
                              request=gen["files"]["request"], result=self.file("candidate", result))
        project = read(merged["files"]["project"])
        self.schemas["maze-project"].validate(project)
        self.assertEqual(project["content"]["textBySegment"], result["textBySegment"])
        for key in ("maze", "presentation", "creativeRequest", "writingRules", "attribution", "projectId"):
            self.assertEqual(project[key], original[key])
        resumed = self.run_cli("integration-resume", "prepare", project=merged["files"]["project"])
        self.assertEqual(read(resumed["files"]["project"]), project)
        self.assertEqual(read(resumed["files"]["request"]), request)

    def test_invalid_results_leave_no_output(self):
        source = self.file("bad-import-project", self.sample)
        mutations = {"tab": lambda r: r.update(title="森\tの扉"),
                     "id": lambda r: r.update(requestId="req_other"),
                     "revision": lambda r: r.update(mazeRevision=2),
                     "length": lambda r: r["textBySegment"].update(M01="余"),
                     "extra": lambda r: r.update(extra="余")}
        for name, mutate in mutations.items():
            result = copy.deepcopy(self.sample_result)
            mutate(result)
            report = self.run_cli("reject-" + name, "integrate", project=source,
                                  result=self.file("bad-" + name, result), expected=1)
            self.assertFalse(report["ok"])
            self.assertFalse((self.work / ("reject-" + name)).exists())
        other = copy.deepcopy(self.sample_request)
        other["createdAt"] = "2026-11-16T00:00:00Z"
        self.run_cli("other-request", "integrate", project=source, result=self.file("valid-result", self.sample_result),
                     request=self.file("other-request-input", other), expected=1)

    def test_invalid_structure_and_metadata(self):
        project = copy.deepcopy(self.sample)
        project["maze"]["layout"]["segmentCells"]["M01"][1] = project["maze"]["layout"]["segmentCells"]["M01"][0]
        self.run_cli("overlap", "prepare", project=self.file("overlap-input", project), expected=1)
        for name, options in (("unknown", {"preset": "unknown"}), ("tab-name", {"project-name": "森\tの扉"}),
                              ("tab-author", {"author": "名\t前"}), ("empty-seed", {"seed": " "}),
                              ("override", {"width": 33})):
            self.run_cli(name, "generate", expected=1, **options)
        self.run_cli("invalid-creative", "generate", expected=1, **{"creative-request": self.file("invalid-creative-input", None)})

    def test_deferred_unicode_and_nfd_hash_remain_js_behavior(self):
        creative = self.file("nfd-creative", {"requestText": "か\u3099く", "contentRestrictions": []})
        generated = self.run_cli("nfd", "generate", **{"creative-request": creative})
        request = read(generated["files"]["request"])
        raw = json.dumps(request["contract"], ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        self.assertEqual(request["contractHash"], "sha256:" + hashlib.sha256(raw.encode()).hexdigest())
        self.assertNotEqual(request["contractHash"], self.reference.compute_contract_hash(request["contract"]))
        source = self.file("unicode-project", self.sample)
        for index, char in enumerate(("\u00a0", "©", "\ufe0e")):
            result = copy.deepcopy(self.sample_result)
            result["textBySegment"]["M01"] = char + result["textBySegment"]["M01"][1:]
            self.run_cli("unicode-" + str(index), "integrate", expected=1, project=source, result=self.file("unicode-input" + str(index), result))
        result = copy.deepcopy(self.sample_result)
        result["textBySegment"]["W01"] = result["textBySegment"]["W01"][:-1] + "。"
        result["decorationTextById"]["K01"] = "々"
        report = self.run_cli("warning-kanji", "integrate", project=source, result=self.file("warning-kanji-input", result))
        self.assertIn("W01:terminal-punctuation", report["warnings"])

    def test_portable_files_missing_engine_and_output_collision(self):
        materialized = self.work / "実在場所 spaces"
        for rel in ("scripts/maze_project.cjs", "scripts/maze_quality.cjs", "scripts/maze_presets.cjs", "assets/maze-core.js"):
            target = materialized / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(SKILL / rel, target)
        report = self.run_cli("portable", "generate", skill=materialized)
        snapshot = {p.name: p.read_bytes() for p in (self.work / "portable").iterdir()}
        self.run_cli("portable", "generate", skill=materialized, expected=2)
        self.assertEqual(snapshot, {p.name: p.read_bytes() for p in (self.work / "portable").iterdir()})
        self.assertTrue(report["seed"])
        self.run_cli("env", "check-env", skill=materialized)
        (materialized / "assets/maze-core.js").unlink()
        # A plausible foreign engine in cwd must not be used as a fallback.
        (self.work / "maze-core.js").write_text("throw new Error('foreign code');", encoding="utf-8")
        report = self.run_cli("missing", "check-env", skill=materialized, expected=2)
        self.assertIn("ENOENT", report["errors"][0])


if __name__ == "__main__":
    unittest.main(verbosity=2)
