#!/usr/bin/env python3
"""Legt bei einem roten Live-Smoke-Lauf ein Issue an. Gleicher Commit nur einmal."""

from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import github_api  # noqa: E402


def main() -> int:
    repo = os.environ.get("REPO") or os.environ.get("GITHUB_REPOSITORY", "")
    sha = os.environ.get("HEAD_SHA") or os.environ.get("GITHUB_SHA", "")
    run_url = os.environ.get("RUN_URL", "")
    server = os.environ.get("GITHUB_SERVER_URL", "https://github.com")
    if not repo or not sha or not github_api.token():
        print("Issue übersprungen: Repo, Commit oder Token fehlt.")
        return 0
    try:
        if github_api.issue_exists_for_sha(repo, sha):
            print(f"Issue für {sha} existiert bereits.")
            return 0
        short = sha[:7]
        body = "\n".join(
            [
                "Live-Smoke-Test rot.",
                "",
                "Der lesende Check gegen die Live-Seite ist fehlgeschlagen. Es wurde nichts registriert und nichts geschrieben.",
                "",
                f"Commit: {server}/{repo}/commit/{sha}",
                f"Lauf: {run_url}",
                "",
                f"SHA: {sha}",
            ]
        ) + "\n"
        github_api.create_issue(repo, f"Live-Smoke-Test rot ({short})", body, [])
        print(f"Issue für {short} angelegt.")
    except github_api.GitHubWriteError as exc:
        print(f"Issue konnte nicht angelegt werden: {exc}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
