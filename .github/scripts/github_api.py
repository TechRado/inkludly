"""Kleine GitHub-API-Helfer für Labels und PR-Kommentare.

Schreibfehler (fehlende Workflow-Rechte, Fork-PRs) werden gemeldet und nicht
als Ausnahme durchgereicht. Der Aufrufer entscheidet, dass der Job grün bleibt.
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request

API = "https://api.github.com"


class GitHubWriteError(RuntimeError):
    def __init__(self, status: int, detail: str):
        super().__init__(f"GitHub API {status}: {detail[:300]}")
        self.status = status


def token() -> str:
    return os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN") or ""


def same_repo() -> bool:
    repo = os.environ.get("REPO") or os.environ.get("GITHUB_REPOSITORY") or ""
    head = os.environ.get("HEAD_REPO") or repo
    return bool(repo) and head == repo


def next_link(header: str) -> str | None:
    for part in header.split(","):
        section, _, rel = part.partition(";")
        if 'rel="next"' not in rel:
            continue
        url = section.strip().strip("<>")
        if url.startswith(API):
            return url[len(API):]
        return url or None
    return None


def _request_raw(method: str, path: str, payload: dict | None = None, allow: tuple[int, ...] = ()):
    tok = token()
    if not tok:
        raise GitHubWriteError(0, "kein Token")
    url = path if path.startswith("https://") else API + path
    data = None if payload is None else json.dumps(payload).encode()
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {tok}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "inkludly-ci",
        },
    )
    try:
        with urllib.request.urlopen(req) as res:
            raw = res.read().decode()
            return res.status, json.loads(raw) if raw else None, dict(res.headers)
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode()[:300]
        if exc.code in allow:
            return exc.code, detail, dict(exc.headers)
        raise GitHubWriteError(exc.code, detail) from exc


def _request(method: str, path: str, payload: dict | None = None, allow: tuple[int, ...] = ()):
    status, payload_out, _headers = _request_raw(method, path, payload, allow)
    return status, payload_out


def list_all(path: str) -> tuple[int, list | None]:
    items: list = []
    seen: set[str] = set()
    while path and path not in seen:
        seen.add(path)
        status, payload, headers = _request_raw("GET", path)
        if status != 200 or not isinstance(payload, list):
            return status, None
        items.extend(payload)
        path = next_link(headers.get("Link", "")) or ""
    return 200, items


def upsert_comment(repo: str, pr: str, marker: str, body: str) -> str:
    status, comments = list_all(f"/repos/{repo}/issues/{pr}/comments?per_page=100")
    if status != 200 or not isinstance(comments, list):
        raise GitHubWriteError(status, "Kommentare konnten nicht gelesen werden")
    existing = next((c for c in comments if marker in (c.get("body") or "")), None)
    if existing:
        _request("PATCH", f"/repos/{repo}/issues/comments/{existing['id']}", {"body": body})
        return "updated"
    _request("POST", f"/repos/{repo}/issues/{pr}/comments", {"body": body})
    return "created"


def comment_exists(repo: str, pr: str, marker: str) -> bool:
    status, comments = list_all(f"/repos/{repo}/issues/{pr}/comments?per_page=100")
    if status != 200 or not isinstance(comments, list):
        return False
    return any(marker in (c.get("body") or "") for c in comments)


def ensure_label(repo: str, name: str, color: str, description: str) -> None:
    _request(
        "POST",
        f"/repos/{repo}/labels",
        {"name": name, "color": color, "description": description},
        allow=(422,),
    )


def pull_labels(repo: str, pr: str) -> list[str]:
    status, payload = _request("GET", f"/repos/{repo}/issues/{pr}/labels?per_page=100")
    if status != 200 or not isinstance(payload, list):
        raise GitHubWriteError(status, "Labels konnten nicht gelesen werden")
    return [str(item.get("name", "")) for item in payload if isinstance(item, dict)]


def open_pull_number(repo: str, sha: str) -> str:
    status, payload = _request("GET", f"/repos/{repo}/commits/{sha}/pulls")
    if status != 200 or not isinstance(payload, list):
        return ""
    for item in payload:
        if isinstance(item, dict) and item.get("state") == "open" and item.get("number"):
            return str(item["number"])
    return ""


def add_labels(repo: str, pr: str, names: list[str]) -> None:
    _request("POST", f"/repos/{repo}/issues/{pr}/labels", {"labels": names})


def remove_label(repo: str, pr: str, name: str) -> None:
    encoded = urllib.parse.quote(name)
    _request("DELETE", f"/repos/{repo}/issues/{pr}/labels/{encoded}", allow=(404,))


def issue_exists_for_sha(repo: str, sha: str) -> bool:
    query = urllib.parse.quote(f"repo:{repo} {sha} in:body")
    status, payload = _request("GET", f"/search/issues?q={query}&per_page=5")
    if status != 200 or not isinstance(payload, dict):
        return False
    return int(payload.get("total_count") or 0) > 0


def create_issue(repo: str, title: str, body: str, labels: list[str]) -> None:
    _request("POST", f"/repos/{repo}/issues", {"title": title, "body": body, "labels": labels})
