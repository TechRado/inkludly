# Welcome to your Lovable project

[![CI](https://github.com/TechRado/inkludly/actions/workflows/ci.yml/badge.svg)](https://github.com/TechRado/inkludly/actions/workflows/ci.yml)

TODO: Document your project here

## CI

Jeder Push (alle Branches) und jeder Pull Request gegen `main` startet [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

| Check | Inhalt |
| --- | --- |
| `lint` | `bun run lint` (ESLint, Fehler rot, Warnungen grün) |
| `typecheck` | `tsc --noEmit` für `tsconfig.app.json` und `tsconfig.node.json` |
| `test` | `bun run test` (Vitest) |
| `build` | `bunx vite build`, ohne die committete `.env` |
| `migrations` | Unter `supabase/migrations` sind nur neue Dateien erlaubt |
| `e2e` | Playwright gegen Staging oder einen lokalen Supabase-Stack. Rot blockiert den Auto-Merge |

Bun wird über `oven-sh/setup-bun` mit Lockfile-Cache installiert (`bun install --frozen-lockfile`). Alte Läufe desselben Branches werden abgebrochen.

### Paketmanager und Lockfiles

- **Bun gilt.** Die CI installiert mit Bun 1.4.5 aus `bun.lock`. Wer eine Abhängigkeit ändert, führt `bun install` aus und committet `bun.lock`.
- **`package-lock.json` bleibt im Repo**, damit `npm ci` lokal und für Agenten funktioniert. Bei jeder Änderung an `package.json` auch `npm install --package-lock-only` ausführen und die Datei mitcommitten. Beide Lockfiles müssen zu `package.json` passen.
- **`bun.lockb` gibt es nicht mehr.** Das alte Binärformat stammte aus der Vorlage und war veraltet. Bun ab 1.2 nutzt `bun.lock`.

Die Checks `Label setzen` und `Label prüfen` sind keine Sicherheitsprüfung und keine QK-Freigabe. `Label setzen` hängt bei eigenen PRs das Label `sensitive` an, `Label prüfen` liest es danach nur. Bei einem PR aus diesem Repo ist die Prüfung deshalb grün, sobald das Setzen geklappt hat. Das Label markiert Änderungen an Migrationen, Edge Functions, `supabase/config.toml`, Auth (`src/pages/Auth.tsx`, `src/hooks/useAuth.tsx`, `src/components/ProtectedRoute.tsx`, `src/pages/PasswortZuruecksetzen.tsx`, `src/integrations/supabase/**`), Datenschutz, AGB, Impressum und `.github/workflows/**`. Nach einem Push auf `main` legt der Lauf ein Issue `QC-Prüfung nötig` an. Sonst setzt der Lauf `safe-to-merge`. Pflicht-Checks bleiben `lint`, `typecheck`, `test`, `build`, `migrations` und `e2e`.

Auto-Merge ist der normale Weg, sobald die Required Checks grün sind:

```bash
gh pr merge --auto --squash
```

Allow auto-merge und die Branch Protection für `main` sind gesetzt: Required Checks `lint`, `typecheck`, `test`, `build`, `migrations`, `e2e`, Branch aktuell, 0 Approvals. Keine CODEOWNERS-Pflicht.

```bash
gh pr merge --auto --squash
```

Die Repository-Einstellung **Workflow permissions: Read and write** ist nicht nötig. Jeder Job deklariert seine Rechte selbst. Die Voreinstellung darf auf **Read** bleiben. Fork-PRs bleiben read-only. Es wird kein `pull_request_target` verwendet.

### Noch einzurichten

1. **Staging-Supabase**, getrennt vom Live-Projekt in der committeten `.env`. Previews backen `VITE_SUPABASE_URL` und `VITE_SUPABASE_PUBLISHABLE_KEY` ein. Ohne Staging-Secrets testet `e2e` gegen `supabase start` und schreibt nicht ins Live-Projekt.
2. **Secrets**, optional bis Preview, Staging-E2E oder Functions-Deploy benutzt werden:
   - `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_BETA_CODE_PARENT`, `STAGING_BETA_CODE_SITTER`
   - `CLOUDFLARE_API_TOKEN` (Account, Cloudflare Pages, Edit), `CLOUDFLARE_ACCOUNT_ID`
   - `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF` als Secrets des Environments `production`
3. **Variablen:** `CLOUDFLARE_PAGES_PROJECT`. `LIVE_URL` optional, Standard `https://inkludly.de`.
4. **Environment `production`:** Deployment branches nur `main`, Required Reviewer Alex (Owner-Einstellung). Der Functions-Deploy wartet darauf. Solange die Secrets fehlen, startet dieser Job nicht. Fork-PRs und Pull-Request-CI lösen ihn nicht aus.
5. **Seed nie gegen Live:** kein `supabase db reset --linked` und kein `--include-seed` auf dem verknüpften Projekt. `supabase/seed.sql` enthält keine Beta-Codes. Der CI-Lauf legt pro Durchgang zufällige Codes nur in der lokalen Datenbank an.

Preview-Deploys laufen über Cloudflare Pages ([`.github/workflows/preview.yml`](.github/workflows/preview.yml)). Build und Deploy sind getrennte Jobs. Ohne Secrets ist der Job `preview` skipped, mit `::warning`, und nicht required. Es wird nichts deployed.

Playwright ([`.github/workflows/e2e.yml`](.github/workflows/e2e.yml), Check `e2e`, Ubuntu 24.04) deckt Registrierung, Login/Logout, Suche, Buchung und den Rechner `/budget-wizard` ab. Der Rechner rechnet mit 131 € monatlich (1.572 € im Jahr, § 45b SGB XI) plus 3.539 € gemeinsamem Jahresbetrag. `handle_new_user` setzt auf `main` keine Rolle; die Rollen-Assertion ist `test.fixme` bis #8. Kind, Sitter-Profil, Slot und Buchung legt eine `service_role`-Fixture nur auf dem lokalen Stack an, nicht der Nutzer-Client. Die Suche (`/suche`) ist ein `ProtectedRoute` und ruft `get_matching_sitters` erst nach dem Login auf.

Nach jedem Push auf `main` prüft [`.github/workflows/live-smoke.yml`](.github/workflows/live-smoke.yml) nur lesend Startseite, Login und die Rechner-Route. Bei Rot entsteht ein Issue `Live-Smoke-Test rot`. Der Test läuft nur, wenn die Repository-Variable `LIVE_SMOKE_ENABLED` auf `true` steht. Sonst meldet er "skipped" (Website bis zum Launch offline, #105).

[`.github/workflows/functions-deploy.yml`](.github/workflows/functions-deploy.yml) startet nur nach einem erfolgreichen CI-**Push** auf `main` in diesem Repository (`workflow_run.event == push` und `head_repository` ist TechRado/inkludly). Ein Fork-PR, auch mit Branch-Namen `main`, deployt nicht. `workflow_dispatch` gilt nur auf `refs/heads/main`. CLI-Version ist 3.6.0. `supabase db push` kommt nicht vor. Environment `production`: Deployment branches nur `main`, Required Reviewer Alex.

SQL-Lint bleibt [`.github/workflows/db-lint.yml`](.github/workflows/db-lint.yml) und startet nur manuell (`workflow_dispatch`). Der E2E-Job startet den lokalen Stack bereits für die Browser-Tests. Ein zusätzliches `supabase db lint` liegt nicht auf dem Weg zum Auto-Merge.
