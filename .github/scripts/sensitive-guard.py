#!/usr/bin/env python3
"""Erkennt sensible Pfade, setzt Labels und schreibt die Job-Summary.

Fehlt das Label `sensitive` an einem PR oder Branch-Push, endet der Job rot.
Ein Push auf main hat kein PR-Label; dort bleibt der QC-Issue die Meldung.
Fork-PRs bekommen keine Schreibaktionen,
weil deren Token nur lesen darf. Es wird kein pull_request_target verwendet
und kein Code aus dem PR mit einem Schreibtoken ausgeführt, außer diesem
Skript selbst (bei Forks ist der Token ohnehin read-only).
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import github_api  # noqa: E402

MARKER = "<!-- inkludly-sensitive -->"
SENSITIVE_EXACT = {
    "supabase/config.toml",
    "src/pages/Auth.tsx",
    "src/pages/Datenschutz.tsx",
    "src/pages/AGB.tsx",
    "src/pages/Impressum.tsx",
    "src/pages/PasswortZuruecksetzen.tsx",
    "src/hooks/useAuth.tsx",
    "src/components/ProtectedRoute.tsx",
}
SENSITIVE_PREFIXES = (
    "supabase/migrations/",
    "supabase/rollbacks/",
    "supabase/functions/",
    "src/integrations/supabase/",
    ".github/workflows/",
)


def is_sensitive(path: str) -> bool:
    if path in SENSITIVE_EXACT:
        return True
    return any(path.startswith(prefix) for prefix in SENSITIVE_PREFIXES)


def label_failure(paths: list[str], labels: list[str] | None, *, on_main: bool) -> str | None:
    """None, wenn kein Label nötig ist oder `sensitive` bereits steht.

    RLS-Policies liegen in supabase/migrations und supabase/rollbacks.
    Auth-Dateien stehen in SENSITIVE_EXACT. Ein Push auf main ist ausgenommen.
    """
    if on_main or not paths:
        return None
    if labels is None:
        return "Sensible Pfade ohne Label sensitive: kein PR, an dem das Label stehen kann."
    if "sensitive" not in labels:
        return "Sensible Pfade ohne Label sensitive."
    return None


def load_diff() -> str:
    if "CHANGED_NAME_STATUS" in os.environ:
        return os.environ["CHANGED_NAME_STATUS"]
    base = os.environ.get("BASE_SHA", "")
    head = os.environ.get("HEAD_SHA") or "HEAD"
    if not base or base == "0" * 40:
        subprocess.check_call(["git", "fetch", "--no-tags", "origin", "main"])
        base = subprocess.check_output(
            ["git", "merge-base", "HEAD", "origin/main"], text=True
        ).strip()
    elif subprocess.call(["git", "cat-file", "-e", f"{base}^{{commit}}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) != 0:
        subprocess.call(["git", "fetch", "--no-tags", "origin", base])
    return subprocess.check_output(
        ["git", "diff", "--name-status", "--find-renames", f"{base}...{head}"],
        text=True,
    )


def parse(diff: str) -> list[tuple[str, list[str]]]:
    rows: list[tuple[str, list[str]]] = []
    for line in diff.splitlines():
        if not line.strip():
            continue
        parts = line.split("\t")
        rows.append((parts[0], parts[1:]))
    return rows


def function_name(path: str) -> str | None:
    prefix = "supabase/functions/"
    if not path.startswith(prefix):
        return None
    rest = path[len(prefix):]
    name = rest.split("/", 1)[0]
    return name or None


def bullet(items: list[str], empty: str) -> str:
    if not items:
        return f"- {empty}"
    return "\n".join(f"- `{item}`" for item in items)


def write_summary(text: str) -> None:
    print(text)
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a", encoding="utf-8") as handle:
            handle.write(text + "\n")


def permission_hint(exc: Exception) -> None:
    write_summary(
        "GitHub-Schreibzugriff nicht möglich "
        f"({exc}). Labels, Kommentare und QC-Issues brauchen in "
        "Settings → Actions → General die Workflow-Berechtigung **Read and write permissions**. "
        "Ohne das Label `sensitive` endet der Job danach trotzdem rot."
    )


def main() -> int:
    diff = load_diff()
    rows = parse(diff)

    sensitive_paths: list[str] = []
    new_migrations: list[str] = []
    changed_migrations: list[str] = []
    functions: list[str] = []

    for status, paths in rows:
        for path in paths:
            if is_sensitive(path) and path not in sensitive_paths:
                sensitive_paths.append(path)
            if path.startswith("supabase/migrations/"):
                if status.startswith("A"):
                    if path not in new_migrations:
                        new_migrations.append(path)
                else:
                    label = f"{status} {path}"
                    if label not in changed_migrations:
                        changed_migrations.append(label)
            name = function_name(path)
            if name and name not in functions:
                functions.append(name)

    sensitive = bool(sensitive_paths)
    shared = "_shared" in functions
    deploy_note = (
        "`_shared` hat sich geändert, dadurch sind alle Edge Functions neu zu deployen."
        if shared
        else "Geänderte Edge Functions brauchen einen manuellen Deploy. Dieser Workflow pusht keine Migrationen."
    )

    summary = [
        "### Sensible Änderungen",
        "Ohne Label `sensitive` endet dieser Job rot. Ein Push auf main ist die Ausnahme.",
        "",
        "Neue Migrationen:",
        bullet(new_migrations, "keine"),
        "",
        "Geänderte oder gelöschte Migrationen (der Job `migrations` macht daraus einen harten Fehler):",
        bullet(changed_migrations, "keine"),
        "",
        "Edge Functions:",
        bullet(functions, "keine"),
        "",
        deploy_note if functions else "Keine Edge Function geändert.",
        "",
        "Sensible Pfade:" if sensitive else "Keine sensiblen Pfade.",
    ]
    if sensitive:
        summary.append(bullet(sensitive_paths, "keine"))
    write_summary("\n".join(summary))

    event = os.environ.get("GITHUB_EVENT_NAME", "")
    ref = os.environ.get("GITHUB_REF", "")
    repo = os.environ.get("REPO") or os.environ.get("GITHUB_REPOSITORY", "")
    pr = os.environ.get("PR_NUMBER", "")
    sha = os.environ.get("HEAD_SHA") or os.environ.get("GITHUB_SHA", "")
    server = os.environ.get("GITHUB_SERVER_URL", "https://github.com")
    run_url = os.environ.get("RUN_URL", "")

    if pr and repo and github_api.token() and github_api.same_repo():
        try:
            github_api.ensure_label(
                repo,
                "sensitive",
                "FBCA04",
                "Sensibler Bereich. Blockiert den Merge nicht. QC prüft nach dem Merge.",
            )
            github_api.ensure_label(
                repo,
                "safe-to-merge",
                "0E8A16",
                "Dieser PR ändert keine sensiblen Pfade.",
            )
            if sensitive:
                github_api.add_labels(repo, pr, ["sensitive"])
                github_api.remove_label(repo, pr, "safe-to-merge")
                body = "\n".join(
                    [
                        MARKER,
                        "Sensibel – Qualitätskontrolle prüft nach dem Merge.",
                        "",
                        "Ohne das Label `sensitive` ist dieser Job rot.",
                        "",
                        "Neue Migrationen:",
                        bullet(new_migrations, "keine"),
                        "",
                        "Edge Functions (manueller Deploy nötig, kein automatisches db push):",
                        bullet(functions, "keine"),
                        "",
                        deploy_note if functions else "Keine Edge Function geändert.",
                        "",
                        "Pfade:",
                        bullet(sensitive_paths, "keine"),
                        "",
                        f"Lauf: {run_url}" if run_url else "",
                    ]
                ).strip() + "\n"
                github_api.upsert_comment(repo, pr, MARKER, body)
            else:
                github_api.add_labels(repo, pr, ["safe-to-merge"])
                github_api.remove_label(repo, pr, "sensitive")
                if github_api.comment_exists(repo, pr, MARKER):
                    github_api.upsert_comment(
                        repo,
                        pr,
                        MARKER,
                        "\n".join(
                            [
                                MARKER,
                                "Keine sensiblen Pfade mehr in diesem PR.",
                                "",
                                "Label: `safe-to-merge`.",
                                "",
                                f"Lauf: {run_url}" if run_url else "",
                            ]
                        ).strip()
                        + "\n",
                    )
        except github_api.GitHubWriteError as exc:
            permission_hint(exc)
    elif pr and not github_api.same_repo():
        write_summary(
            "Fork-PR: Labels und Kommentare werden nicht gesetzt. "
            "Der Workflow läuft mit `pull_request` und einem read-only Token, nicht mit `pull_request_target`."
        )

    if event == "push" and ref == "refs/heads/main" and sensitive and repo and sha and github_api.token():
        try:
            github_api.ensure_label(
                repo,
                "sensitive",
                "FBCA04",
                "Sensibler Bereich. Blockiert den Merge nicht. QC prüft nach dem Merge.",
            )
            if github_api.issue_exists_for_sha(repo, sha):
                write_summary(f"QC-Issue für `{sha}` existiert bereits.")
            else:
                short = sha[:7]
                issue_body = "\n".join(
                    [
                        "Sensibel – Qualitätskontrolle prüft nach dem Merge.",
                        "",
                        f"Commit: {server}/{repo}/commit/{sha}",
                        "",
                        "Neue Migrationen:",
                        bullet(new_migrations, "keine"),
                        "",
                        "Edge Functions (manueller Deploy nötig):",
                        bullet(functions, "keine"),
                        "",
                        "Pfade:",
                        bullet(sensitive_paths, "keine"),
                        "",
                        f"Lauf: {run_url}" if run_url else "",
                        "",
                        f"SHA: {sha}",
                    ]
                ).strip() + "\n"
                github_api.create_issue(repo, f"QC-Prüfung nötig ({short})", issue_body, ["sensitive"])
                write_summary(f"QC-Issue für `{short}` angelegt.")
        except github_api.GitHubWriteError as exc:
            permission_hint(exc)

    on_main = ref == "refs/heads/main"
    labels: list[str] | None = []
    if "PR_LABELS" in os.environ:
        labels = [item for item in os.environ["PR_LABELS"].split(",") if item]
    elif sensitive and not on_main:
        number = pr
        if not number and repo and sha and github_api.token():
            try:
                number = github_api.open_pull_number(repo, sha)
            except github_api.GitHubWriteError as exc:
                print(f"PR zur SHA nicht lesbar ({exc}).", file=sys.stderr)
                return 1
        if not number:
            labels = None
        elif not github_api.token():
            print("Kein Token, Label sensitive kann nicht geprüft werden.", file=sys.stderr)
            return 1
        else:
            try:
                labels = github_api.pull_labels(repo, number)
            except github_api.GitHubWriteError as exc:
                print(f"Labels nicht lesbar ({exc}).", file=sys.stderr)
                return 1
    message = label_failure(sensitive_paths, labels, on_main=on_main)
    if message:
        print(message, file=sys.stderr)
        write_summary(message)
        return 1
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except subprocess.CalledProcessError as exc:
        print(f"Git-Aufruf fehlgeschlagen: {exc}", file=sys.stderr)
        raise SystemExit(1)
