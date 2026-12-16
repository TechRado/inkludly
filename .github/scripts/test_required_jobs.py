#!/usr/bin/env python3
"""cancelled und skipped beenden den Status-Job mit exit 1."""

from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))

from required_jobs import failing_jobs  # noqa: E402

_spec = importlib.util.spec_from_file_location(
    "sensitive_guard", Path(__file__).resolve().parent / "sensitive-guard.py"
)
assert _spec and _spec.loader
sensitive_guard = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sensitive_guard)
is_sensitive = sensitive_guard.is_sensitive
label_failure = sensitive_guard.label_failure


def _job_script(workflow: Path, job_name: str) -> str:
    text = workflow.read_text()
    marker = f"  {job_name}:"
    start = text.index(marker)
    heredoc = text.index("python3 - <<'PY'", start)
    body = text.index("\n", heredoc) + 1
    end = text.index("\n          PY", body)
    return text[body:end]


class RequiredJobsTest(unittest.TestCase):
    def test_only_success_is_green(self) -> None:
        self.assertEqual(failing_jobs({"lint": "success", "test": "success"}), [])

    def test_cancelled_is_red(self) -> None:
        self.assertEqual(failing_jobs({"lint": "cancelled", "test": "success"}), ["lint"])

    def test_skipped_is_red(self) -> None:
        self.assertEqual(failing_jobs({"e2e": "skipped"}), ["e2e"])

    def test_failure_and_empty_are_red(self) -> None:
        self.assertEqual(
            failing_jobs({"build": "failure", "migrations": "", "typecheck": "success"}),
            ["build", "migrations"],
        )

    def test_ci_status_exits_1_before_any_green_exit(self) -> None:
        script = _job_script(ROOT / ".github/workflows/ci.yml", "ci-status")
        self.assertIn('value != "success"', script)
        self.assertLess(script.index("SystemExit(1)"), script.index("SystemExit(0)"))

    def test_e2e_comment_exits_1_before_any_green_exit(self) -> None:
        script = _job_script(ROOT / ".github/workflows/e2e.yml", "e2e-comment")
        self.assertIn('!= "success"', script)
        self.assertNotIn('result in ("failure", "cancelled")', script)
        self.assertLess(script.index("SystemExit(1)"), script.index("SystemExit(0)"))

    def test_comment_script_fails_closed_without_network(self) -> None:
        env = os.environ.copy()
        for key in ("GH_TOKEN", "GITHUB_TOKEN", "PR_NUMBER", "REPO", "HEAD_REPO"):
            env.pop(key, None)
        env.update(
            {
                "LINT": "cancelled",
                "TYPECHECK": "success",
                "TEST": "skipped",
                "BUILD": "success",
                "MIGRATIONS": "success",
            }
        )
        result = subprocess.run(
            [sys.executable, str(ROOT / ".github/scripts/ci-status-comment.py")],
            env=env,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("lint", result.stdout)
        self.assertIn("test", result.stdout)

    def test_rls_and_auth_paths_are_sensitive(self) -> None:
        self.assertTrue(is_sensitive("supabase/migrations/20261216000500_accept_ai_skill_suggestion.sql"))
        self.assertTrue(is_sensitive("supabase/rollbacks/20261216000500_rollback.sql"))
        self.assertTrue(is_sensitive("supabase/functions/verify-certificate/index.ts"))
        self.assertTrue(is_sensitive("src/pages/Auth.tsx"))
        self.assertFalse(is_sensitive("src/pages/Suche.tsx"))

    def test_missing_label_fails_and_main_push_does_not(self) -> None:
        migration = ["supabase/migrations/20261216000500_accept_ai_skill_suggestion.sql"]
        self.assertIsNotNone(label_failure(migration, [], on_main=False))
        self.assertIsNotNone(label_failure(migration, None, on_main=False))
        self.assertIsNone(label_failure(migration, ["sensitive"], on_main=False))
        self.assertIsNone(label_failure(migration, [], on_main=True))
        self.assertIsNone(label_failure([], [], on_main=False))

    def test_sensitive_job_exits_1_without_label(self) -> None:
        env = os.environ.copy()
        for key in ("GH_TOKEN", "GITHUB_TOKEN", "PR_NUMBER", "REPO", "HEAD_REPO"):
            env.pop(key, None)
        env.update(
            {
                "CHANGED_NAME_STATUS": "A\tsupabase/migrations/20261216000500_accept_ai_skill_suggestion.sql\n",
                "PR_LABELS": "",
                "GITHUB_REF": "refs/heads/feature",
                "GITHUB_EVENT_NAME": "push",
            }
        )
        result = subprocess.run(
            [sys.executable, str(ROOT / ".github/scripts/sensitive-guard.py")],
            env=env,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("ohne Label sensitive", result.stderr)

        env["PR_LABELS"] = "sensitive"
        ok = subprocess.run(
            [sys.executable, str(ROOT / ".github/scripts/sensitive-guard.py")],
            env=env,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)


if __name__ == "__main__":
    unittest.main()
