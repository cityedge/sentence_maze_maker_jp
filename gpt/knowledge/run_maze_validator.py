#!/usr/bin/env python3
from __future__ import annotations


import argparse
import dataclasses
import importlib.util
import json
import shutil
import sys
import tempfile
from pathlib import Path
from typing import Any, Iterable


REQUEST_SCHEMA_NAME = "maze-ai-request.schema.json"
RESULT_SCHEMA_NAME = "maze-ai-result.schema.json"
VALIDATOR_NAME = "maze_data_validator.py"
HERE = Path(__file__).resolve().parent




def _unique_paths(paths: Iterable[Path]) -> list[Path]:
    seen: set[Path] = set()
    result: list[Path] = []
    for path in paths:
        try:
            resolved = path.expanduser().resolve()
        except OSError:
            continue
        if resolved not in seen:
            seen.add(resolved)
            result.append(resolved)
    return result




def _search_roots() -> list[Path]:
    return _unique_paths([HERE, Path("/mnt/data"), Path.cwd()])




def _find_file(filename: str, *, exclude: Path | None = None) -> Path:
    candidates: list[Path] = []
    for root in _search_roots():
        direct = root / filename
        if direct.is_file():
            candidates.append(direct)
        try:
            candidates.extend(path for path in root.rglob(filename) if path.is_file())
        except OSError:
            pass


    unique = _unique_paths(candidates)
    if exclude is not None:
        excluded = exclude.resolve()
        unique = [path for path in unique if path != excluded]


    if not unique:
        searched = "\n".join(f"  - {root}" for root in _search_roots())
        raise FileNotFoundError(f"{filename} が見つかりません。検索場所:\n{searched}")


    unique.sort(key=lambda path: (len(path.parts), str(path)))
    return unique[0]




def _load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8-sig") as handle:
        return json.load(handle)




def _json_schema_errors(instance: Any, schema_path: Path) -> list[str]:
    try:
        from jsonschema import Draft202012Validator
    except ImportError as exc:
        raise RuntimeError("jsonschema パッケージが利用できません") from exc


    schema = _load_json(schema_path)
    validator = Draft202012Validator(schema)
    errors = sorted(validator.iter_errors(instance), key=lambda item: list(item.absolute_path))
    result: list[str] = []
    for error in errors:
        location = "/" + "/".join(str(part) for part in error.absolute_path)
        if location == "/":
            location = "<root>"
        result.append(f"{location}: {error.message}")
    return result




def _build_runtime() -> tuple[tempfile.TemporaryDirectory[str], Path, Path, Path]:
    source_validator = _find_file(VALIDATOR_NAME, exclude=Path(__file__))
    source_request_schema = _find_file(REQUEST_SCHEMA_NAME)
    source_result_schema = _find_file(RESULT_SCHEMA_NAME)


    temporary = tempfile.TemporaryDirectory(prefix="maze-validator-runtime-")
    base = Path(temporary.name)
    tools_dir = base / "tools"
    schemas_dir = base / "schemas"
    tools_dir.mkdir(parents=True)
    schemas_dir.mkdir(parents=True)


    runtime_validator = tools_dir / VALIDATOR_NAME
    runtime_request_schema = schemas_dir / REQUEST_SCHEMA_NAME
    runtime_result_schema = schemas_dir / RESULT_SCHEMA_NAME


    shutil.copy2(source_validator, runtime_validator)
    shutil.copy2(source_request_schema, runtime_request_schema)
    shutil.copy2(source_result_schema, runtime_result_schema)


    return temporary, runtime_validator, runtime_request_schema, runtime_result_schema




def _load_validator_module(runtime_validator: Path) -> Any:
    spec = importlib.util.spec_from_file_location("_maze_data_validator_runtime", runtime_validator)
    if spec is None or spec.loader is None:
        raise RuntimeError("参照バリデーターを読み込めません")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module




def _normalise_report(value: Any) -> Any:
    if dataclasses.is_dataclass(value):
        return dataclasses.asdict(value)
    if isinstance(value, dict):
        return {key: _normalise_report(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_normalise_report(item) for item in value]
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    if hasattr(value, "__dict__"):
        return {
            key: _normalise_report(item)
            for key, item in vars(value).items()
            if not key.startswith("_")
        }
    return repr(value)




def _report_ok(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    if dataclasses.is_dataclass(value):
        value = dataclasses.asdict(value)
    if isinstance(value, dict):
        if "ok" in value:
            return bool(value["ok"])
        if "valid" in value:
            return bool(value["valid"])
        if "errors" in value:
            return not bool(value["errors"])
    if hasattr(value, "ok"):
        return bool(getattr(value, "ok"))
    if hasattr(value, "valid"):
        return bool(getattr(value, "valid"))
    if isinstance(value, (list, tuple)) and value and isinstance(value[0], bool):
        return value[0]
    if value is None:
        return True
    raise RuntimeError("バリデーターの合否形式を判定できません")




def _call_function_variants(function: Any, variants: list[tuple[Any, ...]]) -> Any:
    failures: list[str] = []
    for args in variants:
        try:
            return function(*args)
        except Exception as exc:
            failures.append(f"{type(exc).__name__}: {exc}")
    details = "\n".join(f"  - {failure}" for failure in failures)
    raise RuntimeError(f"参照バリデーターの関数呼び出しに失敗しました:\n{details}")




def _find_callable(module: Any, names: tuple[str, ...]) -> tuple[str, Any] | None:
    for name in names:
        function = getattr(module, name, None)
        if callable(function):
            return name, function
    return None




def _identity_errors(request_data: Any, result_data: Any) -> list[str]:
    errors: list[str] = []
    for key in ("formatVersion", "projectId", "mazeRevision", "requestId", "contractHash"):
        if request_data.get(key) != result_data.get(key):
            errors.append(
                f"{key}: request={request_data.get(key)!r}, result={result_data.get(key)!r}"
            )
    return errors




def validate_request(request_path: Path) -> tuple[bool, dict[str, Any]]:
    request_data = _load_json(request_path)
    temporary, runtime_validator, request_schema, _ = _build_runtime()
    try:
        schema_errors = _json_schema_errors(request_data, request_schema)
        if schema_errors:
            return False, {"schemaErrors": schema_errors}


        module = _load_validator_module(runtime_validator)
        found = _find_callable(
            module,
            ("validate_request", "validate_ai_request", "validate_spec"),
        )
        if found is None:
            return True, {
                "schemaValidation": "passed",
                "semanticValidation": "not_exposed_by_reference_validator",
            }


        name, function = found
        report = _call_function_variants(
            function,
            [
                (request_data,),
                (request_path,),
                (str(request_path),),
            ],
        )
        return _report_ok(report), {
            "schemaValidation": "passed",
            "semanticFunction": name,
            "semanticReport": _normalise_report(report),
        }
    finally:
        temporary.cleanup()




def validate_pair(request_path: Path, result_path: Path) -> tuple[bool, dict[str, Any]]:
    request_data = _load_json(request_path)
    result_data = _load_json(result_path)
    temporary, runtime_validator, request_schema, result_schema = _build_runtime()
    try:
        request_errors = _json_schema_errors(request_data, request_schema)
        result_errors = _json_schema_errors(result_data, result_schema)
        identity_errors = _identity_errors(request_data, result_data)
        if request_errors or result_errors or identity_errors:
            return False, {
                "requestSchemaErrors": request_errors,
                "resultSchemaErrors": result_errors,
                "identityErrors": identity_errors,
            }


        module = _load_validator_module(runtime_validator)
        found = _find_callable(
            module,
            (
                "validate_pair",
                "validate_result",
                "validate_ai_result",
                "validate_result_against_request",
                "validate_request_result_pair",
                "validate_content",
            ),
        )
        if found is None:
            raise RuntimeError(
                "参照バリデーターにrequest/resultペア検証用の公開関数がありません"
            )


        name, function = found
        report = _call_function_variants(
            function,
            [
                (request_data, result_data),
                (result_data, request_data),
                (result_data,),
                (request_path, result_path),
                (str(request_path), str(result_path)),
            ],
        )
        return _report_ok(report), {
            "requestSchemaValidation": "passed",
            "resultSchemaValidation": "passed",
            "identityValidation": "passed",
            "semanticFunction": name,
            "pairReport": _normalise_report(report),
        }
    finally:
        temporary.cleanup()




def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="ChatGPT Knowledgeの平坦配置でも参照バリデーターを実行する互換ランチャー"
    )
    subparsers = parser.add_subparsers(dest="command", required=True)


    request_parser = subparsers.add_parser("validate-request")
    request_parser.add_argument("request", type=Path)


    pair_parser = subparsers.add_parser("validate-pair")
    pair_parser.add_argument("request", type=Path)
    pair_parser.add_argument("result", type=Path)


    return parser




def main() -> int:
    args = _parser().parse_args()
    try:
        if args.command == "validate-request":
            ok, report = validate_request(args.request.resolve())
        else:
            ok, report = validate_pair(args.request.resolve(), args.result.resolve())
    except Exception as exc:
        output = {
            "ok": False,
            "infrastructureError": True,
            "launcherError": f"{type(exc).__name__}: {exc}",
        }
        print(json.dumps(output, ensure_ascii=False, indent=2))
        return 2


    output = {"ok": ok, "infrastructureError": False, "report": report}
    print(json.dumps(output, ensure_ascii=False, indent=2))
    return 0 if ok else 1




if __name__ == "__main__":
    raise SystemExit(main())