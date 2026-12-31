"""Inventory the staged public sources. Never include local test runs or the index itself."""
import argparse
import hashlib
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "MANIFEST_SHA256.txt"


def inventory():
    paths = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")
    rows = []
    for name in sorted(set(paths) - {"", MANIFEST.name}):
        data = (ROOT / name).read_bytes()
        rows.append(f"{hashlib.sha256(data).hexdigest()}  {name}\n")
    return "".join(rows).encode("utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    subprocess.run(["git", "diff", "--quiet", "--", ".", ":(exclude)MANIFEST_SHA256.txt"],
                   cwd=ROOT, check=True)
    content = inventory()
    if args.check:
        if MANIFEST.read_bytes() != content:
            raise SystemExit("Stale source inventory")
    else:
        MANIFEST.write_bytes(content)
    print(f"Verified {len(content.splitlines())} sources")
