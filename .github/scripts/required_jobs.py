"""Nur success ist grün.

cancelled, skipped, failure und ein leeres Ergebnis zählen als rot.
Gewollte Skips stehen nicht in dieser Liste, sondern an den Jobs:

- push-before läuft nur bei push. Auf pull_request ist skipped gewollt.
- ci-status und e2e-comment laufen nur bei pull_request. Auf push ist skipped gewollt.

lint, typecheck, test, build, migrations und e2e haben kein gewolltes Skip.
"""

from __future__ import annotations


def failing_jobs(results: dict[str, str]) -> list[str]:
    return [name for name, value in results.items() if value != "success"]
