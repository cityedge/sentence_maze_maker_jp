"""Copy the maker engine verbatim, disabling only its desktop-page initialization."""
from pathlib import Path
import hashlib
import json

SOURCE = Path(__file__).resolve().parents[1] / "plugin"
APP = SOURCE.parent / "index.html"
TARGET = SOURCE / "skills/sentence-maze-renderer/assets"
TARGETS = (TARGET, SOURCE / "skills/sentence-maze-structure/assets")
STARTUP = "if(typeof document!=='undefined') document.addEventListener('DOMContentLoaded',init);"
REPLACEMENT = "// Renderer package: the original maker page initialization is disabled."


QUALITY = SOURCE / "skills/sentence-maze-structure/scripts/maze_quality.cjs"
BEGIN = "// BEGIN finished-layout quality"
END = "// END finished-layout quality"


def sync_quality(html):
    if html.count(BEGIN) != 1 or html.count(END) != 1:
        raise ValueError("Missing or ambiguous quality section")
    script = QUALITY.read_text(encoding="utf-8")
    if script.count("module.exports = ") != 1 or "</script" in script.lower():
        raise ValueError("Review quality module before embedding")
    script = script.replace("module.exports = ", "return ")
    return (html.split(BEGIN)[0] + BEGIN + "\nconst mazeQuality=(()=>{\n" + script.rstrip()
            + "\n})();\n" + END + html.split(END)[1])


def expected():
    original = APP.read_bytes()
    html = original.decode("utf-8-sig").replace("\r\n", "\n")
    if html != sync_quality(html):
        raise ValueError("Run tools/sync_renderer_core.py to update browser quality checks")
    engine = html.split("<script>", 1)[1].split("</script>", 1)[0].strip() + "\n"
    if engine.count(STARTUP) != 1:
        raise ValueError("Maker initialization changed; review extraction before updating")
    engine = engine.replace(STARTUP, REPLACEMENT).encode("utf-8")
    # Git may check out the same HTML with CRLF. Hash the same normalized source
    # used for extraction, so provenance is independent of checkout settings.
    provenance = {"source": "index.html", "sourceSha256": hashlib.sha256(html.encode("utf-8")).hexdigest(),
                  "engineSha256": hashlib.sha256(engine).hexdigest(),
                  "change": "Normalize source newlines to LF and disable DOMContentLoaded init only; algorithms unchanged."}
    return engine, provenance


if __name__ == "__main__":
    APP.write_bytes(sync_quality(APP.read_text(encoding="utf-8")).encode("utf-8"))
    engine, provenance = expected()
    for target in TARGETS:
        target.mkdir(parents=True, exist_ok=True)
        (target / "maze-core.js").write_bytes(engine)
        (target / "core-source.json").write_bytes((json.dumps(provenance, indent=2) + "\n").encode("utf-8"))
    print(json.dumps(provenance))
