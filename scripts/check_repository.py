#!/usr/bin/env python3
"""Rules about the repository itself that no compiler checks.

Usage: check_repository.py [--history] [--staged] [root]
Prints every broken rule and exits 1 when there is one.
"""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

SECRETS = {
    "OpenRouter key": r"sk-or-v1-[0-9a-f]{32,}",
    "Anthropic key": r"sk-ant-[A-Za-z0-9_-]{24,}",
    "OpenAI key": r"sk-(?:proj-)?[A-Za-z0-9]{40,}",
    "GitHub token": r"gh[pousr]_[A-Za-z0-9]{36,}",
    "private key": r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
    "database URL with password": r"postgres(?:ql)?://[^:\s/]+:[^@\s]{6,}@(?!localhost|127\.0\.0\.1)",
}
# Names that would mean somebody started adding the verdicts up.
COMBINED = r"(?i)\b(majority|consensus|overall[ _-]?verdict|final[ _-]?verdict|verdict[ _-]?(?:count|tally|score|total)|combined[ _-]?verdict)\b"
CODE = {".cs", ".ts", ".tsx", ".css"}
RUN_FILES = {"protocol.md", "budget.json"}


def secrets_in(text, where):
    return [f"{where}: looks like a secret ({name})" for name, p in SECRETS.items() if re.search(p, text)]


def git(root, *args):
    return subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, errors="replace", check=True).stdout


def check_secrets(root, history, staged):
    if staged:
        added = "\n".join(l[1:] for l in git(root, "diff", "--cached", "-U0").splitlines() if l.startswith("+"))
        return secrets_in(added, "staged changes")
    out = []
    for name in git(root, "ls-files", "-z").split("\0"):
        path = root / name
        if name and path.is_file():
            out += secrets_in(path.read_text(encoding="utf8", errors="replace"), name)
    if history:
        out += secrets_in(git(root, "log", "-p", "--all"), "git history")
    return out


def check_verdicts_apart(root):
    out = []
    for folder in ("backend", "frontend/src"):
        for path in (root / folder).rglob("*"):
            parts = set(path.parts)
            if path.suffix not in CODE or parts & {"bin", "obj", "node_modules", "dist"} or "test" in path.name.lower() or any("test" in p.lower() for p in path.relative_to(root).parts):
                continue
            for n, line in enumerate(path.read_text(encoding="utf8", errors="replace").splitlines(), 1):
                if m := re.search(COMBINED, line):
                    out.append(f"{path.relative_to(root)}:{n}: '{m[0]}' suggests the verdicts are being combined (AC-05)")
    return out


def prompt_sha(path):
    """The hash the engine records: the text the model gets, without the front matter."""
    text = path.read_text(encoding="utf8").replace("\r\n", "\n")
    return hashlib.sha256(re.sub(r"\A---\n.*?\n---\n", "", text, flags=re.S).strip().encode()).hexdigest()


def check_runs(root):
    """Each run is two files, its totals add up, and its prompts still have the text it used."""
    out, runs = [], root / "runs"
    known = {prompt_sha(p) for p in (root / "prompts").glob("*/*/v*.md")}
    for run in sorted(p for p in runs.glob("*") if p.is_dir()):
        names = {p.name for p in run.iterdir()}
        if names != RUN_FILES:
            out.append(f"runs/{run.name}: holds {sorted(names)}, expected exactly {sorted(RUN_FILES)}")
            continue
        budget = json.loads((run / "budget.json").read_text(encoding="utf8"))
        calls, totals = budget["calls"], budget["totals"]
        if totals["calls"] != len(calls):
            out.append(f"runs/{run.name}: totals count {totals['calls']} calls, the log has {len(calls)}")
        for field in ("inputTokens", "outputTokens", "costUsd"):
            if abs(sum(c[field] for c in calls) - totals[field]) > 1e-6:
                out.append(f"runs/{run.name}: total {field} is not the sum of its calls (AC-13)")
        for sha in set(re.findall(r"\b[0-9a-f]{64}\b", (run / "protocol.md").read_text(encoding="utf8"))) - known:
            out.append(f"runs/{run.name}: used a prompt whose text no longer exists ({sha[:12]}). Add a new version instead of editing one")
    return out


def main(argv):
    flags = {a for a in argv if a.startswith("--")}
    rest = [a for a in argv if not a.startswith("--")]
    root = Path(rest[0] if rest else Path(__file__).parent.parent).resolve()
    problems = check_secrets(root, "--history" in flags, "--staged" in flags)
    if "--staged" not in flags:
        problems += check_verdicts_apart(root) + check_runs(root)
    print("\n".join(problems) or "Repository rules hold.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
