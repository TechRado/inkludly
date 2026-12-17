#!/usr/bin/env python3
"""PR-Kommentar, wenn CI rot ist. Bei einem späteren grünen Lauf wird derselbe Kommentar aktualisiert.

Der Job ci-status checkt dieses Skript aus und führt es aus.
Nur success ist grün. cancelled zählt als Fehler, auch bei Label setzen.
Der Kommentar darf einen roten Lauf nicht auf exit 0 heben.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import github_api  # noqa: E402
from required_jobs import failing_jobs  # noqa: E402

MARKER = "<!-- inkludly-ci-status -->"
JOBS = ("lint", "typecheck", "test", "build", "migrations", "label_setzen")


def main() -> int:
    pr = os.environ.get("PR_NUMBER", "")
    repo = os.environ.get("REPO") or os.environ.get("GITHUB_REPOSITORY", "")
    run_url = os.environ.get("RUN_URL", "")
    failed = failing_jobs({name: os.environ.get(name.upper(), "") for name in JOBS})

    def finish() -> int:
        if failed:
            print("CI ist rot: " + ", ".join(failed))
            return 1
        return 0

    if not pr or not repo or not github_api.same_repo() or not github_api.token():
        print("Kommentar übersprungen.")
        return finish()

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
                return finish()
        except github_api.GitHubWriteError as exc:
            print(f"Kommentar übersprungen: {exc}")
            return finish()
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
        return finish()
    print(f"CI-Kommentar {result}.")
    return finish()


if __name__ == "__main__":
    raise SystemExit(main())
