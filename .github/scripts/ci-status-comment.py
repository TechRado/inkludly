#!/usr/bin/env python3
"""PR-Kommentar, wenn CI rot ist. Bei einem späteren grünen Lauf wird derselbe Kommentar aktualisiert."""

from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import github_api  # noqa: E402

MARKER = "<!-- inkludly-ci-status -->"
JOBS = ("lint", "typecheck", "test", "build", "migrations")


def main() -> int:
    pr = os.environ.get("PR_NUMBER", "")
    repo = os.environ.get("REPO") or os.environ.get("GITHUB_REPOSITORY", "")
    run_url = os.environ.get("RUN_URL", "")
    if not pr or not repo:
        print("Kein PR-Kontext.")
        return 0
    if not github_api.same_repo():
        print("Fork-PR: CI-Kommentar übersprungen (read-only Token, kein pull_request_target).")
        return 0
    if not github_api.token():
        print("Kein Token, Kommentar übersprungen.")
        return 0

    failed = [name for name in JOBS if os.environ.get(name.upper(), "") == "failure"]
    if failed:
        body = "\n".join(
            [
                MARKER,
                "CI ist rot.",
                "",
                "Fehlgeschlagen: " + ", ".join(f"`{name}`" for name in failed),
                "",
                f"Lauf: {run_url}",
            ]
        ) + "\n"
        action = "schreiben"
    else:
        try:
            if not github_api.comment_exists(repo, pr, MARKER):
                print("CI ist grün und es gibt keinen vorherigen Fehler-Kommentar.")
                return 0
        except github_api.GitHubWriteError as exc:
            print(f"Kommentar übersprungen: {exc}")
            return 0
        body = "\n".join(
            [
                MARKER,
                "CI ist grün.",
                "",
                "Die zuvor fehlgeschlagenen Checks sind durchgelaufen.",
                "",
                f"Lauf: {run_url}",
            ]
        ) + "\n"
        action = "aktualisieren"

    try:
        result = github_api.upsert_comment(repo, pr, MARKER, body)
    except github_api.GitHubWriteError as exc:
        print(f"Kommentar konnte nicht {action} werden: {exc}")
        print("Workflow permissions müssen Read and write sein. Der Job bleibt grün.")
        return 0
    print(f"CI-Kommentar {result}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
