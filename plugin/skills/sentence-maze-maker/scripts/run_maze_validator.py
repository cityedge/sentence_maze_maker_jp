"""Portable skill entry point; validation semantics live in the bundled reference module."""
from __future__ import annotations

import argparse
import importlib.metadata
import importlib.util
import json
from pathlib import Path
import sys
from typing import Any

SKILL_ROOT = Path(__file__).resolve().parent.parent
VALIDATOR = SKILL_ROOT / "scripts" / "maze_data_validator.py"
SCHEMA_DIR = SKILL_ROOT / "references"
REQUEST_SCHEMA = SCHEMA_DIR / "maze-ai-request.schema.json"
RESULT_SCHEMA = SCHEMA_DIR / "maze-ai-result.schema.json"


def _load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8-sig") as handle:
        return json.load(handle)


def _load_runtime() -> Any:
    if sys.version_info < (3, 10):
        raise RuntimeError("Python 3.10以上が必要です")
    for path in (VALIDATOR, REQUEST_SCHEMA, RESULT_SCHEMA):
        if not path.is_file():
            raise FileNotFoundError(f"スキルの同梱ファイルが見つかりません: {path}")
    try:
        from jsonschema import Draft202012Validator, FormatChecker
    except ImportError as exc:
        raise RuntimeError("jsonschemaが利用できません。scripts/requirements.txtを確認してください") from exc
    for schema in (REQUEST_SCHEMA, RESULT_SCHEMA):
        Draft202012Validator.check_schema(_load_json(schema))

    spec = importlib.util.spec_from_file_location("_sentence_maze_skill_validator", VALIDATOR)
    if spec is None or spec.loader is None:
        raise RuntimeError("同梱バリデーターを読み込めません")
    module = importlib.util.module_from_spec(spec)
    previous = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(module)
    finally:
        sys.dont_write_bytecode = previous
    # The original module assumes a repository schemas/ directory. Bind only its
    # schema location; preserve all current validation rules and hash semantics.
    module.SCHEMA_DIR = SCHEMA_DIR
    return module


def _json_schema_errors(instance: Any, path: Path) -> list[str]:
    from jsonschema import Draft202012Validator
    validator = Draft202012Validator(_load_json(path))
    errors = sorted(validator.iter_errors(instance), key=lambda item: list(item.absolute_path))
    return [f"{'/' + '/'.join(str(part) for part in error.absolute_path) if error.absolute_path else '<root>'}: {error.message}"
            for error in errors]


def check_env() -> tuple[bool, dict[str, Any]]:
    _load_runtime()
    return True, {
        "scope": "environment-only",
        "python": sys.version.split()[0],
        "jsonschema": importlib.metadata.version("jsonschema"),
        "skillRoot": str(SKILL_ROOT),
        "validator": str(VALIDATOR),
        "requestSchema": str(REQUEST_SCHEMA),
        "resultSchema": str(RESULT_SCHEMA),
    }


def validate_request(request_path: Path) -> tuple[bool, dict[str, Any]]:
    request = _load_json(request_path)
    validator = _load_runtime()
    errors = _json_schema_errors(request, REQUEST_SCHEMA)
    if errors:
        return False, {"schemaErrors": errors}
    report = validator.validate_request(request)
    return report["valid"], {
        "schemaValidation": "passed", "semanticFunction": "validate_request", "semanticReport": report,
    }


def validate_pair(request_path: Path, result_path: Path) -> tuple[bool, dict[str, Any]]:
    request, result = _load_json(request_path), _load_json(result_path)
    validator = _load_runtime()
    request_errors = _json_schema_errors(request, REQUEST_SCHEMA)
    result_errors = _json_schema_errors(result, RESULT_SCHEMA)
    identity_errors = []
    # Preserve the original launcher's envelope precheck and report format.
    for key in ("formatVersion", "projectId", "mazeRevision", "requestId", "contractHash"):
        if request.get(key) != result.get(key):
            identity_errors.append(f"{key}: request={request.get(key)!r}, result={result.get(key)!r}")
    if request_errors or result_errors or identity_errors:
        return False, {"requestSchemaErrors": request_errors, "resultSchemaErrors": result_errors,
                       "identityErrors": identity_errors}
    report = validator.validate_result(request, result)
    return report["valid"], {
        "requestSchemaValidation": "passed", "resultSchemaValidation": "passed",
        "identityValidation": "passed", "semanticFunction": "validate_result", "pairReport": report,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="文章迷路メーカー・スキルの同梱検証器")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("check-env", help="同梱ファイルとPython依存関係を確認（依頼・結果の検証はしない）")
    request_parser = commands.add_parser("validate-request")
    request_parser.add_argument("request", type=Path)
    pair_parser = commands.add_parser("validate-pair")
    pair_parser.add_argument("request", type=Path)
    pair_parser.add_argument("result", type=Path)
    args = parser.parse_args()
    try:
        if args.command == "check-env":
            ok, report = check_env()
        elif args.command == "validate-request":
            ok, report = validate_request(args.request.resolve())
        else:
            ok, report = validate_pair(args.request.resolve(), args.result.resolve())
        output = {"ok": ok, "infrastructureError": False, "report": report}
        code = 0 if ok else 1
    except Exception as exc:
        # Keep the old infrastructure/content distinction and fallback protocol.
        output = {"ok": False, "infrastructureError": True, "launcherError": f"{type(exc).__name__}: {exc}"}
        code = 2
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(output, ensure_ascii=False, indent=2))
    return code


if __name__ == "__main__":
    raise SystemExit(main())
