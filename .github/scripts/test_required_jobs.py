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

    def test_ci_status_calls_the_script(self) -> None:
        text = (ROOT / ".github/workflows/ci.yml").read_text()
        job = text[text.index("  ci-status:"):]
        self.assertIn("python3 .github/scripts/ci-status-comment.py", job)
        self.assertNotIn("python3 - <<'PY'", job)

    def test_required_check_names_stay_put(self) -> None:
        text = (ROOT / ".github/workflows/ci.yml").read_text()
        for name in ("lint", "typecheck", "test", "build", "migrations"):
            self.assertIn(f"name: {name}\n", text)
        e2e = (ROOT / ".github/workflows/e2e.yml").read_text()
        self.assertIn("name: e2e\n", e2e)
        self.assertIn("name: Label setzen\n", text)
        self.assertIn("name: Label prüfen\n", text)
        self.assertNotIn("name: sensitive\n", text)
        self.assertNotIn("name: sensitive-apply\n", text)

    def test_sensitive_runs_when_apply_is_cancelled(self) -> None:
        text = (ROOT / ".github/workflows/ci.yml").read_text()
        job = text[text.index("  sensitive:\n"): text.index("  sensitive-apply:")]
        self.assertIn("!cancelled()", job)
        self.assertNotIn("if: always()", job)
        self.assertIn("needs.sensitive-apply.result == 'cancelled'", job)
        self.assertIn("exit 1", job)
        status = text[text.index("  ci-status:"):]
        self.assertIn("LABEL_SETZEN:", status)
        self.assertIn("sensitive-apply", status)

    def test_sensitive_apply_compares_branch_pushes_with_main(self) -> None:
        text = (ROOT / ".github/workflows/ci.yml").read_text()
        job = text[text.index("  sensitive-apply:"): text.index("  ci-status:")]
        self.assertIn("|| 'main'", job)
        self.assertIn("page += 1", job)

    def test_comment_pages_follow_the_next_link(self) -> None:
        import github_api

        self.assertEqual(
            github_api.next_link('<https://api.github.com/items?page=2>; rel="next"'),
            "/items?page=2",
        )
        pages = {
            "/items?per_page=100": ([{"id": 1}], '<https://api.github.com/items?page=2>; rel="next"'),
            "/items?page=2": ([{"id": 2}], ""),
        }

        def fake(method, path, payload=None, allow=()):
            body, link = pages[path]
            return 200, body, {"Link": link}

        original = github_api._request_raw
        github_api._request_raw = fake
        try:
            status, items = github_api.list_all("/items?per_page=100")
        finally:
            github_api._request_raw = original
        self.assertEqual(status, 200)
        self.assertEqual([item["id"] for item in items or []], [1, 2])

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
                "LABEL_SETZEN": "cancelled",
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
        self.assertIn("label_setzen", result.stdout)

    def test_rls_and_auth_paths_are_sensitive(self) -> None:
        self.assertTrue(is_sensitive("supabase/migrations/20261216000500_accept_ai_skill_suggestion.sql"))
        self.assertTrue(is_sensitive("supabase/rollbacks/20261216000500_rollback.sql"))
        self.assertTrue(is_sensitive("supabase/functions/verify-certificate/index.ts"))
        self.assertTrue(is_sensitive("src/pages/Auth.tsx"))
        self.assertTrue(is_sensitive(".github/scripts/ci-status-comment.py"))
        self.assertTrue(is_sensitive(".github/actions/setup-bun/action.yml"))
        self.assertFalse(is_sensitive("src/pages/Suche.tsx"))

    def test_missing_label_fails_and_main_push_does_not(self) -> None:
        migration = ["supabase/migrations/20261216000500_accept_ai_skill_suggestion.sql"]
        self.assertIsNotNone(label_failure(migration, [], on_main=False))
        self.assertIsNotNone(label_failure(migration, None, on_main=False))
        self.assertIsNone(label_failure(migration, ["sensitive"], on_main=False))
        self.assertIsNone(label_failure(migration, [], on_main=True))
        self.assertIsNone(label_failure([], [], on_main=False))

    def test_push_without_pr_warns_and_pull_request_fails(self) -> None:
        env = os.environ.copy()
        for key in ("GH_TOKEN", "GITHUB_TOKEN", "PR_NUMBER", "REPO", "HEAD_REPO", "PR_LABELS"):
            env.pop(key, None)
        env.update(
            {
                "CHANGED_NAME_STATUS": "A\tsupabase/migrations/20261216000500_accept_ai_skill_suggestion.sql\n",
                "GITHUB_REF": "refs/heads/feature",
                "GITHUB_EVENT_NAME": "push",
            }
        )
        warned = subprocess.run(
            [sys.executable, str(ROOT / ".github/scripts/sensitive-guard.py")],
            env=env,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(warned.returncode, 0, warned.stdout + warned.stderr)
        self.assertIn("::warning::", warned.stdout)
        self.assertIn("kein PR", warned.stdout)

        env["GITHUB_EVENT_NAME"] = "pull_request"
        env["PR_LABELS"] = ""
        failed = subprocess.run(
            [sys.executable, str(ROOT / ".github/scripts/sensitive-guard.py")],
            env=env,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(failed.returncode, 1, failed.stdout + failed.stderr)

        env["PR_LABELS"] = "sensitive"
        ok = subprocess.run(
            [sys.executable, str(ROOT / ".github/scripts/sensitive-guard.py")],
            env=env,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)

    def test_preview_job_is_skipped_without_secrets(self) -> None:
        text = (ROOT / ".github/workflows/preview.yml").read_text()
        self.assertIn("needs.preview-secrets.outputs.ready == 'true'", text)
        self.assertIn("::warning::Preview übersprungen", text)
        self.assertNotIn("skip=true", text)


if __name__ == "__main__":
    unittest.main()
