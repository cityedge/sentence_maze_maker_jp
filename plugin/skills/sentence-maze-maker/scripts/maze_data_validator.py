from __future__ import annotations

import copy
import hashlib
import json
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

from jsonschema import Draft202012Validator, FormatChecker

FORMAT_VERSION = "1.0.0-draft.2"
BASE = Path(__file__).resolve().parents[1]
SCHEMA_DIR = BASE / "schemas"

SCHEMA_FILES = {
    "maze-project": "maze-project.schema.json",
    "maze-ai-request": "maze-ai-request.schema.json",
    "maze-ai-result": "maze-ai-result.schema.json",
}

TERMINAL_DEFAULT = ["。", "！", "？", "!", "?"]


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def load_json(path: str | Path) -> Any:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def canonical_json(value: Any) -> str:
    """TMJ canonical JSON v1: UTF-8, NFC strings, sorted keys, no insignificant spaces."""
    def normalize(v: Any) -> Any:
        if isinstance(v, str):
            return unicodedata.normalize("NFC", v)
        if isinstance(v, list):
            return [normalize(x) for x in v]
        if isinstance(v, dict):
            return {k: normalize(v[k]) for k in sorted(v)}
        return v
    return json.dumps(normalize(value), ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)


def compute_contract_hash(contract: dict[str, Any]) -> str:
    digest = hashlib.sha256(canonical_json(contract).encode("utf-8")).hexdigest()
    return f"sha256:{digest}"


def schema_errors(document: Any, document_type: str | None = None) -> list[str]:
    if not isinstance(document, dict):
        return ["schema:$:document must be an object"]
    doc_type = document_type or document.get("documentType")
    filename = SCHEMA_FILES.get(doc_type)
    if not filename:
        return [f"schema:$:unknown documentType {doc_type!r}"]
    schema = load_json(SCHEMA_DIR / filename)
    validator = Draft202012Validator(schema, format_checker=FormatChecker())
    out: list[str] = []
    for error in sorted(validator.iter_errors(document), key=lambda e: list(e.absolute_path)):
        path = "$" + "".join(f"[{p}]" if isinstance(p, int) else f".{p}" for p in error.absolute_path)
        out.append(f"schema:{path}:{error.message}")
    return out


def _seq(prefix: str, count: int) -> list[str]:
    width = max(2, len(str(count)))
    return [f"{prefix}{i:0{width}d}" for i in range(1, count + 1)]


def _cell_key(cell: list[int]) -> tuple[int, int]:
    return int(cell[0]), int(cell[1])


def _manhattan(a: list[int], b: list[int]) -> int:
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


def _path_continuous(path: list[list[int]]) -> bool:
    return all(_manhattan(path[i - 1], path[i]) == 1 for i in range(1, len(path)))


def _connected(cells: Iterable[tuple[int, int]]) -> bool:
    cells = set(cells)
    if not cells:
        return False
    stack = [next(iter(cells))]
    seen = {stack[0]}
    while stack:
        x, y = stack.pop()
        for n in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
            if n in cells and n not in seen:
                seen.add(n); stack.append(n)
    return seen == cells


def _ends_with(text: str, marks: list[str]) -> bool:
    return any(text.endswith(mark) for mark in marks)


def _contains_forbidden_emoji(text: str) -> bool:
    # Deliberately conservative and aligned with the existing application policy.
    for ch in text:
        cp = ord(ch)
        if (0x1F000 <= cp <= 0x1FAFF) or (0x2600 <= cp <= 0x27BF) or cp in (0xFE0F, 0x200D):
            return True
    return False


def _is_single_kanji(text: str) -> bool:
    if len(text) != 1:
        return False
    cp = ord(text)
    return (0x3400 <= cp <= 0x4DBF) or (0x4E00 <= cp <= 0x9FFF) or (0xF900 <= cp <= 0xFAFF)


def _validate_text_value(label: str, value: Any, required: int, rules: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    if not isinstance(value, str):
        return [f"{label}:not-string"]
    normalized = unicodedata.normalize("NFC", value)
    if value != normalized:
        errors.append(f"{label}:not-nfc")
    if len(normalized) != required:
        errors.append(f"{label}:length:{len(normalized)}/{required}")
    if rules.get("forbidLineBreaks") and ("\n" in normalized or "\r" in normalized):
        errors.append(f"{label}:line-break")
    if rules.get("forbidTabs") and "\t" in normalized:
        errors.append(f"{label}:tab")
    if rules.get("forbidSpaces") and (" " in normalized or "　" in normalized):
        errors.append(f"{label}:space")
    if rules.get("forbidEmoji") and _contains_forbidden_emoji(normalized):
        errors.append(f"{label}:emoji")
    return errors


def project_slot_contract(project: dict[str, Any]) -> dict[str, Any]:
    structure = project["maze"]["structure"]
    cells = project["maze"]["layout"]["segmentCells"]
    return {
        "main": [{"id": sid, "requiredLength": len(cells[sid])} for sid in structure["mainSegmentIds"]],
        "branches": [
            {
                "id": b["id"],
                "afterMainId": b["afterMainId"],
                "wrongSegment": {"id": b["wrongSegmentId"], "requiredLength": len(cells[b["wrongSegmentId"]])},
            }
            for b in structure["branches"]
        ],
        "fillers": [{"id": sid, "requiredLength": len(cells[sid])} for sid in structure["fillerSegmentIds"]],
        "decorations": [{"id": sid, "kind": "single_kanji", "requiredLength": 1} for sid in structure["decorationIds"]],
    }


def build_ai_request(project: dict[str, Any], request_id: str, created_at: str | None = None) -> dict[str, Any]:
    errors = validate_project(project)["errors"]
    if errors:
        raise ValueError("invalid project: " + "; ".join(errors[:8]))
    contract = {
        "creativeRequest": copy.deepcopy(project["creativeRequest"]),
        "writingRules": copy.deepcopy(project["writingRules"]),
        "slots": project_slot_contract(project),
    }
    return {
        "documentType": "maze-ai-request",
        "formatVersion": FORMAT_VERSION,
        "projectId": project["projectId"],
        "mazeRevision": project["maze"]["revision"],
        "requestId": request_id,
        "createdAt": created_at or utc_now(),
        "contractHash": compute_contract_hash(contract),
        "contract": contract,
    }


def validate_project(project: Any) -> dict[str, Any]:
    errors = schema_errors(project, "maze-project")
    warnings: list[str] = []
    if errors:
        return {"valid": False, "errors": errors, "warnings": warnings}
    maze = project["maze"]
    params = maze["generation"]["parameters"]
    w, h = params["gridWidth"], params["gridHeight"]
    if params["branchMin"] > params["branchMax"]:
        errors.append("generation.parameters:branchMin>branchMax")
    if params["fillerMin"] > params["fillerMax"]:
        errors.append("generation.parameters:fillerMin>fillerMax")
    if params["mainTarget"] > w * h:
        errors.append("generation.parameters:mainTarget>boardCells")

    structure, layout = maze["structure"], maze["layout"]
    main = structure["mainSegmentIds"]
    branches = structure["branches"]
    fillers = structure["fillerSegmentIds"]
    decorations = structure["decorationIds"]
    if params["branchCount"] != len(branches):
        errors.append(f"generation.parameters:branchCount:{params['branchCount']}/{len(branches)}")
    if not params["fillUnused"] and fillers:
        errors.append("generation.parameters:fillUnused-false-with-fillers")
    if main != _seq("M", len(main)):
        errors.append("maze.structure:main-id-sequence")
    if len(main) != len(branches) + 1:
        errors.append("maze.structure:main-count-must-equal-branches-plus-one")
    if [b["id"] for b in branches] != _seq("B", len(branches)):
        errors.append("maze.structure:branch-id-sequence")
    if [b["wrongSegmentId"] for b in branches] != _seq("W", len(branches)):
        errors.append("maze.structure:wrong-id-sequence")
    if fillers != _seq("F", len(fillers)):
        errors.append("maze.structure:filler-id-sequence")
    if decorations != _seq("K", len(decorations)):
        errors.append("maze.structure:decoration-id-sequence")
    for i, branch in enumerate(branches):
        if branch["afterMainId"] != main[i]:
            errors.append(f"{branch['id']}:afterMainId-order")

    segment_cells = layout["segmentCells"]
    expected_segments = set(main) | {b["wrongSegmentId"] for b in branches} | set(fillers)
    if set(segment_cells) != expected_segments:
        errors.append("maze.layout:segment-id-set")
    if set(layout["decorationCells"]) != set(decorations):
        errors.append("maze.layout:decoration-id-set")
    blocked_ids = list(layout["blockedRegions"])
    if blocked_ids != _seq("D", len(blocked_ids)):
        errors.append("maze.layout:blocked-id-sequence")

    occupied: dict[tuple[int,int], str] = {}
    def add_cell(cell: list[int], owner: str) -> None:
        x, y = cell
        if not (0 <= x < w and 0 <= y < h):
            errors.append(f"{owner}:out-of-bounds:{x},{y}")
            return
        key = (x,y)
        if key in occupied:
            errors.append(f"{owner}:overlap:{occupied[key]}:{x},{y}")
        else:
            occupied[key] = owner

    wrong_ids = {b["wrongSegmentId"] for b in branches}
    for sid, path in segment_cells.items():
        if not _path_continuous(path):
            errors.append(f"{sid}:path-not-continuous")
        if sid in wrong_ids and not (params["branchMin"] <= len(path) <= params["branchMax"]):
            errors.append(f"{sid}:length-outside-generation-range")
        if sid in set(fillers) and not (params["fillerMin"] <= len(path) <= params["fillerMax"]):
            errors.append(f"{sid}:length-outside-filler-range")
        for c in path:
            add_cell(c, sid)
    for kid, cell in layout["decorationCells"].items():
        add_cell(cell, kid)
    for did, region in layout["blockedRegions"].items():
        keys = [_cell_key(c) for c in region["cells"]]
        if not _connected(keys):
            errors.append(f"{did}:not-connected")
        for c in region["cells"]:
            add_cell(c, did)

    if len(occupied) != w * h:
        errors.append(f"maze.layout:board-coverage:{len(occupied)}/{w*h}")

    start, goal = layout["start"], layout["goal"]
    if segment_cells.get(main[0], [None])[0] != start["cell"]:
        errors.append("maze.layout:start-cell")
    if segment_cells.get(main[-1], [None])[-1] != goal["cell"]:
        errors.append("maze.layout:goal-cell")
    side_ok = {
        "west": lambda c: c[0] == 0,
        "east": lambda c: c[0] == w - 1,
        "north": lambda c: c[1] == 0,
        "south": lambda c: c[1] == h - 1,
    }
    if not side_ok[start["side"]](start["cell"]):
        errors.append("maze.layout:start-side-boundary")
    if not side_ok[goal["side"]](goal["cell"]):
        errors.append("maze.layout:goal-side-boundary")
    # Main segments and wrong branches must connect at their endpoints.
    for i, branch in enumerate(branches):
        source = segment_cells[main[i]][-1]
        next_main = segment_cells[main[i+1]][0]
        wrong = segment_cells[branch["wrongSegmentId"]][0]
        if _manhattan(source, next_main) != 1:
            errors.append(f"{branch['id']}:main-connect")
        if _manhattan(source, wrong) != 1:
            errors.append(f"{branch['id']}:wrong-connect")

    if project["content"] is not None:
        errors.extend(_validate_content_against_slots(
            project["content"]["title"], project["content"]["textBySegment"],
            project["content"]["decorationTextById"], project_slot_contract(project),
            project["writingRules"], warnings
        ))
        src = project["content"]["source"]
        if src["type"] == "ai":
            last = project["aiState"]["lastResultImport"]
            if last is None or last["requestId"] != src["requestId"] or last["contractHash"] != src["contractHash"]:
                errors.append("content.source:aiState-mismatch")
    return {"valid": not errors, "errors": errors, "warnings": warnings}


def validate_request(request: Any) -> dict[str, Any]:
    errors = schema_errors(request, "maze-ai-request")
    warnings: list[str] = []
    if errors:
        return {"valid": False, "errors": errors, "warnings": warnings}
    expected_hash = compute_contract_hash(request["contract"])
    if request["contractHash"] != expected_hash:
        errors.append(f"contractHash:mismatch:{request['contractHash']}/{expected_hash}")
    slots = request["contract"]["slots"]
    main, branches = slots["main"], slots["branches"]
    if [x["id"] for x in main] != _seq("M", len(main)):
        errors.append("slots.main:id-sequence")
    if len(main) != len(branches) + 1:
        errors.append("slots:main-count-must-equal-branches-plus-one")
    if [x["id"] for x in branches] != _seq("B", len(branches)):
        errors.append("slots.branches:id-sequence")
    if [x["wrongSegment"]["id"] for x in branches] != _seq("W", len(branches)):
        errors.append("slots.branches:wrong-id-sequence")
    for i, branch in enumerate(branches):
        if branch["afterMainId"] != main[i]["id"]:
            errors.append(f"{branch['id']}:afterMainId-order")
    if [x["id"] for x in slots["fillers"]] != _seq("F", len(slots["fillers"])):
        errors.append("slots.fillers:id-sequence")
    if [x["id"] for x in slots["decorations"]] != _seq("K", len(slots["decorations"])):
        errors.append("slots.decorations:id-sequence")
    writing_rules = request["contract"]["writingRules"]
    title = writing_rules["titlePolicy"]
    if title["minLength"] > title["maxLength"]:
        errors.append("writingRules.titlePolicy:minLength>maxLength")
    if not writing_rules["ruleSetVersion"].strip():
        errors.append("writingRules.ruleSetVersion:empty")
    return {"valid": not errors, "errors": errors, "warnings": warnings}


def _slot_lengths(slots: dict[str, Any]) -> dict[str, int]:
    out = {x["id"]: x["requiredLength"] for x in slots["main"]}
    out.update({x["wrongSegment"]["id"]: x["wrongSegment"]["requiredLength"] for x in slots["branches"]})
    out.update({x["id"]: x["requiredLength"] for x in slots["fillers"]})
    return out


def _apply_terminal_policy(label: str, text: str, policy: dict[str, Any], marks: list[str], warnings: list[str]) -> list[str]:
    errors: list[str] = []
    has = _ends_with(text, marks)
    mode = policy["terminalPunctuation"]
    if mode == "required" and not has:
        errors.append(f"{label}:terminal-required")
    elif mode == "forbidden" and has:
        errors.append(f"{label}:terminal-forbidden")
    elif mode == "prefer_omit" and has:
        warnings.append(f"{label}:terminal-punctuation")
    return errors


def _validate_content_against_slots(title: Any, texts: Any, decorations: Any, slots: dict[str, Any], writing_rules: dict[str, Any], warnings: list[str]) -> list[str]:
    errors: list[str] = []
    text_policy = writing_rules["textPolicy"]
    ending_policy = writing_rules["endingPolicy"]
    title_rule = writing_rules["titlePolicy"]
    marks = text_policy.get("terminalPunctuationMarks", TERMINAL_DEFAULT)
    lengths = _slot_lengths(slots)
    if not isinstance(texts, dict):
        return ["textBySegment:not-object"]
    if set(texts) != set(lengths):
        missing = sorted(set(lengths) - set(texts)); extra = sorted(set(texts) - set(lengths))
        if missing: errors.append("textBySegment:missing:" + ",".join(missing))
        if extra: errors.append("textBySegment:extra:" + ",".join(extra))
    for sid, required in lengths.items():
        if sid in texts:
            errors.extend(_validate_text_value(sid, texts[sid], required, text_policy))
            normalized = unicodedata.normalize("NFC", texts[sid]) if isinstance(texts[sid], str) else ""
            if sid.startswith("W"):
                errors.extend(_apply_terminal_policy(sid, normalized, ending_policy["wrong"], marks, warnings))
            elif sid.startswith("F"):
                errors.extend(_apply_terminal_policy(sid, normalized, ending_policy["filler"], marks, warnings))
    expected_k = {x["id"] for x in slots["decorations"]}
    if not isinstance(decorations, dict):
        errors.append("decorationTextById:not-object")
    else:
        missing = sorted(expected_k - set(decorations)); extra = sorted(set(decorations) - expected_k)
        if missing: errors.append("decorationTextById:missing:" + ",".join(missing))
        if extra: errors.append("decorationTextById:extra:" + ",".join(extra))
        for kid in expected_k & set(decorations):
            value = decorations[kid]
            errors.extend(_validate_text_value(kid, value, 1, text_policy))
            normalized = unicodedata.normalize("NFC", value) if isinstance(value, str) else ""
            if not _is_single_kanji(normalized):
                errors.append(f"{kid}:not-single-kanji")
    if not isinstance(title, str):
        errors.append("title:not-string")
    else:
        normalized = unicodedata.normalize("NFC", title)
        if normalized != title: errors.append("title:not-nfc")
        if not (title_rule["minLength"] <= len(normalized) <= title_rule["maxLength"]):
            errors.append(f"title:length:{len(normalized)}/{title_rule['minLength']}-{title_rule['maxLength']}")
        if title_rule.get("forbidLineBreaks") and ("\n" in normalized or "\r" in normalized):
            errors.append("title:line-break")
        if "\t" in normalized:
            errors.append("title:tab")
        errors.extend(_apply_terminal_policy("title", normalized, title_rule, marks, warnings))
    main_text = "".join(texts.get(x["id"], "") for x in slots["main"]) if isinstance(texts, dict) else ""
    if main_text:
        errors.extend(_apply_terminal_policy("mainRoute", main_text, ending_policy["main"], marks, warnings))
        if ending_policy["main"]["completion"] == "complete" and ending_policy["main"]["terminalPunctuation"] == "natural" and not _ends_with(main_text, marks):
            warnings.append("mainRoute:completion-review")
    return errors

def validate_result(request: Any, result: Any) -> dict[str, Any]:
    request_report = validate_request(request)
    errors = ["request:" + e for e in request_report["errors"]]
    warnings = ["request:" + w for w in request_report["warnings"]]
    errors.extend(schema_errors(result, "maze-ai-result"))
    if errors:
        return {"valid": False, "errors": errors, "warnings": warnings, "repairTargets": []}
    for key in ("projectId", "mazeRevision", "requestId", "contractHash"):
        if result[key] != request[key]:
            errors.append(f"envelope:{key}:mismatch")
    rules = request["contract"]["writingRules"]
    errors.extend(_validate_content_against_slots(
        result["title"], result["textBySegment"], result["decorationTextById"],
        request["contract"]["slots"], rules, warnings
    ))
    repair_set = {e.split(":",1)[0] for e in errors if re.match(r"^[MWFK][0-9]{2,4}:", e)}
    if any(e.startswith("title:") for e in errors): repair_set.add("title")
    if any(e.startswith("mainRoute:") for e in errors): repair_set.add("mainRoute")
    repair = sorted(repair_set)
    return {"valid": not errors, "errors": errors, "warnings": warnings, "repairTargets": repair}


def integrate_result(project: dict[str, Any], request: dict[str, Any], result: dict[str, Any], imported_at: str | None = None) -> dict[str, Any]:
    report = validate_result(request, result)
    if not report["valid"]:
        raise ValueError("invalid result: " + "; ".join(report["errors"][:8]))
    out = copy.deepcopy(project)
    at = imported_at or utc_now()
    out["content"] = {
        "title": unicodedata.normalize("NFC", result["title"]),
        "contentDesign": copy.deepcopy(result["contentDesign"]),
        "textBySegment": {k: unicodedata.normalize("NFC", v) for k,v in result["textBySegment"].items()},
        "decorationTextById": {k: unicodedata.normalize("NFC", v) for k,v in result["decorationTextById"].items()},
        "source": {"type":"ai","requestId":request["requestId"],"contractHash":request["contractHash"],"importedAt":at},
    }
    out["aiState"]["lastRequest"] = {"requestId":request["requestId"],"contractHash":request["contractHash"],"createdAt":request["createdAt"]}
    out["aiState"]["lastResultImport"] = {"requestId":request["requestId"],"contractHash":request["contractHash"],"importedAt":at}
    out["timestamps"]["updatedAt"] = at
    return out
