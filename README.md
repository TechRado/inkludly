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

Das Label `sensitive` blockiert nichts. Es markiert Änderungen an Migrationen, Edge Functions, `supabase/config.toml`, Auth (`src/pages/Auth.tsx`, `src/hooks/useAuth.tsx`, `src/components/ProtectedRoute.tsx`, `src/pages/PasswortZuruecksetzen.tsx`, `src/integrations/supabase/**`), Datenschutz, AGB, Impressum und `.github/workflows/**`. Die Job-Summary listet neue Migrationen und geänderte Edge Functions. Nach einem Push auf `main` legt der Lauf ein Issue `QC-Prüfung nötig` an. Sonst setzt der Lauf `safe-to-merge`.

Auto-Merge ist der normale Weg, sobald die Required Checks grün sind:

```bash
gh pr merge --auto --squash
```

Dafür muss in den Repository-Einstellungen **Allow auto-merge** an sein. Branch Protection für `main` verlangt nur die Status-Checks `lint`, `typecheck`, `test`, `build`, `migrations` und `e2e`. Eine Review-Pflicht gibt es nicht, auch keine CODEOWNERS-Pflicht. Auto-Merge erst einschalten, nachdem diese Checks als required gesetzt sind. Ohne Required Checks würde `--auto` sofort mergen.

### Einmalige Einrichtung

1. **Settings → General → Pull Requests → Allow auto-merge**.
2. **Settings → Actions → General → Workflow permissions → Read and write permissions.** Sonst können Labels, PR-Kommentare und QC-Issues nicht geschrieben werden. Fork-PRs bleiben read-only. Es wird kein `pull_request_target` verwendet.
3. **Settings → Branches → Branch protection rule** für `main`:
   - Require a pull request before merging: an
   - Required approvals: 0
   - Require review from Code Owners: aus
   - Require status checks to pass: an
   - Require branches to be up to date: an
   - Required checks: `lint`, `typecheck`, `test`, `build`, `migrations`, `e2e`
4. **Staging-Supabase** (eigenes Projekt, nicht das Live-Projekt aus `.env`). Die App liest `VITE_SUPABASE_URL` und `VITE_SUPABASE_PUBLISHABLE_KEY` zur Build-Zeit. Previews müssen diese Werte aus dem Staging-Projekt bekommen, sonst schreiben sie in die Live-Datenbank. Im Staging-Projekt Confirm email ausschalten und zwei Beta-Codes anlegen. Ohne diese Secrets startet `e2e` einen lokalen Stack (`supabase start`) und legt niemanden im Live-Projekt an.
5. **Secrets** (Settings → Secrets and variables → Actions). Preview, Functions-Deploy und der optionale Staging-Pfad von `e2e` bleiben ohne sie beim lokalen bzw. übersprungenen Verhalten. `e2e` selbst läuft immer:
   - `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`
   - `STAGING_BETA_CODE_PARENT`, `STAGING_BETA_CODE_SITTER`
   - `CLOUDFLARE_API_TOKEN` (Account, Cloudflare Pages, Edit), `CLOUDFLARE_ACCOUNT_ID`
   - `SUPABASE_ACCESS_TOKEN` (Account → Access Tokens; der Workflow ruft nur `supabase functions deploy` auf)
   - `SUPABASE_PROJECT_REF` (Zielprojekt für den Functions-Deploy, nicht aus `config.toml` gelesen)
6. **Variablen**
   - `CLOUDFLARE_PAGES_PROJECT`: Name des Pages-Projekts.
   - `LIVE_URL`: optionale Überschreibung der Live-Adresse. Standard ist `https://inkludly.de` (Canonical in `index.html` und `scripts/generate-sitemap.ts`).

Preview-Deploys laufen über Cloudflare Pages ([`.github/workflows/preview.yml`](.github/workflows/preview.yml)). Pages passt zu diesem Vite-SPA, der Workflow deployed nur PRs und bricht ab, wenn die Staging-URL dem Live-Projekt entspricht. Vercel wäre möglich, koppelt das Repo aber leichter an einen Produktions-Deploy.

Playwright ([`.github/workflows/e2e.yml`](.github/workflows/e2e.yml), Check `e2e`) deckt Registrierung als Elternteil und Sitter, Login/Logout, Suche mit Nichtraucher-Filter, Profil, Buchungsanfrage plus Zusage und den Budget-Rechner unter `/budget-wizard` ab. Ziel ist das Staging-Projekt, sobald alle `STAGING_*`-Secrets gesetzt sind und nicht die Live-URL sind. Sonst `supabase start` ohne Edge-Runtime, mit Seed `supabase/seed.sql` (`E2E-PARENT`, `E2E-SITTER`) und ausgeschalteter E-Mail-Bestätigung. Die Edge Functions (Auth-Mail-Hook und andere) starten in diesem Job nicht, weil sie für den Browser-Ablauf nicht nötig sind und ohne ihre Secrets nicht stabil booten.

Nach jedem Push auf `main` prüft [`.github/workflows/live-smoke.yml`](.github/workflows/live-smoke.yml) nur lesend die Live-Seite: Startseite, Login-Formular (ohne Absenden), Rechner-Route `/budget-wizard`. Ist der Rechner ohne Login nicht erreichbar, reicht der Redirect auf die Login-Seite. Es gibt keine Registrierung und keinen Schreibzugriff. Bei Rot entsteht ein Issue `Live-Smoke-Test rot` mit Commit- und Lauf-Link.

[`.github/workflows/functions-deploy.yml`](.github/workflows/functions-deploy.yml) deployed bei Änderungen unter `supabase/functions` auf `main` alle Edge Functions, sobald Token und Projekt-Ref gesetzt sind. Ändert derselbe Push auch Migrationen, wird nicht deployed. `supabase db push` kommt nicht vor. Ein manueller Lauf ist über `workflow_dispatch` möglich, nachdem Migrationen von Hand angewendet wurden.

SQL-Lint bleibt [`.github/workflows/db-lint.yml`](.github/workflows/db-lint.yml) und startet nur manuell (`workflow_dispatch`). Der E2E-Job startet den lokalen Stack bereits für die Browser-Tests. Ein zusätzliches `supabase db lint` liegt nicht auf dem Weg zum Auto-Merge.
