"""タイトルのタブ拒否と、HANDOFFで保留された検証仕様の回帰試験。"""
from __future__ import annotations

import copy
import importlib.util
import json
import sys
import unittest
from pathlib import Path

sys.dont_write_bytecode = True
APP = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("maze_validator", APP / "plugin/skills/sentence-maze-maker/scripts/maze_data_validator.py")
validator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(validator)
validator.SCHEMA_DIR = APP / "schemas"


class TitleTabTests(unittest.TestCase):
    def setUp(self):
        self.request = json.loads((APP / "samples/ai-exchange/sample-maze-ai-request.json").read_text(encoding="utf-8"))
        self.result = json.loads((APP / "samples/ai-exchange/sample-maze-ai-result.json").read_text(encoding="utf-8"))

    def test_tabs_rejected_without_mutating_input(self):
        for title in ("\t森の物語", "森\t物語", "森の物語\t", "森\t\t物語"):
            with self.subTest(title=repr(title)):
                self.result["title"] = title
                original = copy.deepcopy(self.result)
                report = validator.validate_result(self.request, self.result)
                self.assertFalse(report["valid"])
                self.assertIn("title:tab", report["errors"])
                self.assertIn("title", report["repairTargets"])
                self.assertEqual(self.result, original)

    def test_valid_titles_and_length_boundaries(self):
        for title in ("森の物語", "森 物語", "森　物語", "森\\t物語", "森鳥", "𠮷" * 40):
            with self.subTest(title=title):
                self.result["title"] = title
                self.assertTrue(validator.validate_result(self.request, self.result)["valid"])
        for title in ("森", "森" * 41, "森\n物語", "森\r物語", "か\u3099く"):
            with self.subTest(title=repr(title)):
                self.result["title"] = title
                self.assertFalse(validator.validate_result(self.request, self.result)["valid"])

    def test_normal_pair_and_preview_title(self):
        self.assertTrue(validator.validate_request(self.request)["valid"])
        self.assertTrue(validator.validate_result(self.request, self.result)["valid"])
        self.result["title"] = "森■物語"
        self.assertTrue(validator.validate_result(self.request, self.result)["valid"])

    def test_deferred_unicode_sets_unchanged(self):
        for char in ("\u00a0", "©", "\ufe0e"):
            with self.subTest(char=repr(char)):
                candidate = copy.deepcopy(self.result)
                candidate["textBySegment"]["M01"] = char + candidate["textBySegment"]["M01"][1:]
                self.assertTrue(validator.validate_result(self.request, candidate)["valid"])
        self.result["decorationTextById"]["K01"] = "々"
        self.assertFalse(validator.validate_result(self.request, self.result)["valid"])
        self.result["decorationTextById"]["K01"] = "﨑"
        self.assertTrue(validator.validate_result(self.request, self.result)["valid"])

    def test_deferred_hash_normalization_unchanged(self):
        nfd = copy.deepcopy(self.request["contract"])
        nfc = copy.deepcopy(nfd)
        nfd["creativeRequest"]["requestText"] = "か\u3099く"
        nfc["creativeRequest"]["requestText"] = "がく"
        self.assertEqual(validator.compute_contract_hash(nfd), validator.compute_contract_hash(nfc))

    def test_punctuation_is_still_a_warning(self):
        self.result["textBySegment"]["W01"] = self.result["textBySegment"]["W01"][:-1] + "。"
        last_main = self.request["contract"]["slots"]["main"][-1]["id"]
        self.result["textBySegment"][last_main] = self.result["textBySegment"][last_main][:-1] + "森"
        report = validator.validate_result(self.request, self.result)
        self.assertTrue(report["valid"])
        self.assertIn("W01:terminal-punctuation", report["warnings"])
        self.assertIn("mainRoute:completion-review", report["warnings"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
