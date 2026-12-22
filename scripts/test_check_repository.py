#!/usr/bin/env python3
"""Each rule is broken once on purpose. A rule that stays green when broken checks nothing."""
import hashlib
import json
import subprocess
import tempfile
import unittest
from pathlib import Path

from check_repository import main

KEY = "sk-or-v1-" + "0a" * 32  # built here so that this file does not contain a match


class Rules(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.git("init", "-q")
        self.write("prompts/judges/a/v1.md", "---\nversion: 1\n---\n\na prompt\n")
        sha = hashlib.sha256(b"a prompt").hexdigest()
        self.write("runs/r1/protocol.md", f"prompt {sha}")
        self.budget = {"calls": [{"inputTokens": 3, "outputTokens": 2, "costUsd": 0.5}] * 2,
                       "totals": {"calls": 2, "inputTokens": 6, "outputTokens": 4, "costUsd": 1.0}}
        self.write("runs/r1/budget.json", json.dumps(self.budget))
        self.write("frontend/src/a.ts", "const verdicts = 3;")
        self.commit()

    def git(self, *args):
        subprocess.run(["git", "-C", str(self.root), "-c", "user.name=t", "-c", "user.email=t@t", *args], check=True, capture_output=True)

    def write(self, name, text):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf8")

    def commit(self):
        self.git("add", "-A")
        self.git("commit", "-qm", "x")

    def run_check(self, *flags):
        return main([*flags, str(self.root)])

    def test_a_clean_repository_passes(self):
        self.assertEqual(0, self.run_check("--history"))

    def test_a_key_in_a_file_fails(self):
        self.write("notes.txt", KEY)
        self.commit()
        self.assertEqual(1, self.run_check())

    def test_a_key_deleted_later_still_fails_on_history(self):
        self.write("notes.txt", KEY)
        self.commit()
        (self.root / "notes.txt").unlink()
        self.commit()
        self.assertEqual(0, self.run_check())
        self.assertEqual(1, self.run_check("--history"))

    def test_a_staged_key_fails_before_the_commit(self):
        self.write("notes.txt", KEY)
        self.git("add", "-A")
        self.assertEqual(1, self.run_check("--staged"))

    def test_AC05_combining_verdicts_fails(self):
        self.write("frontend/src/a.ts", "const x = 'The majority found';")
        self.assertEqual(1, self.run_check())

    def test_AC13_totals_that_do_not_add_up_fail(self):
        self.budget["totals"]["costUsd"] = 0.9
        self.write("runs/r1/budget.json", json.dumps(self.budget))
        self.assertEqual(1, self.run_check())

    def test_a_third_file_in_a_run_fails(self):
        self.write("runs/r1/summary.md", "x")
        self.assertEqual(1, self.run_check())

    def test_AC11_editing_a_used_prompt_fails(self):
        self.write("prompts/judges/a/v1.md", "another prompt")
        self.assertEqual(1, self.run_check())


if __name__ == "__main__":
    unittest.main()
