# AGENTS.md für inkludly

Diese Datei lesen alle Agenten zuerst: Claude, Grok, Cursor und andere. Sie gilt für jede Sitzung.

## Zuerst lesen
1. `STATUS.md`: Stand, was live ist, was offen ist, letzte Übergabe.
2. Offene Issues: `gh api "repos/TechRado/inkludly/issues?state=open&per_page=100"`. Labels: `coder` (umsetzen), `in-arbeit` (läuft), `qk-offen` (PR wartet auf QK), `alex` (braucht Alex), `idee` (noch nicht eingeplant).
3. Offene PRs, bevor du einen Branch anfasst. Arbeitet gerade eine andere Sitzung daran (frischer Push), nicht dazwischengehen.

## Am Ende jeder Sitzung
In `STATUS.md` unter "Letzte Übergabe" drei Zeilen ersetzen: erledigt, offen, nächster Schritt. Datum, Uhrzeit, wer. Im selben PR wie die Arbeit oder in einem kleinen Doku-PR.

## Projekt
inkludly ist eine kostenlose Vermittlungsplattform in NRW. Familien mit Kindern mit Behinderung finden Sitter. inkludly vermittelt nur und ist nicht Arbeitgeber. Gründer: Alex. Er ist pflegender Vater, arbeitet Vollzeit und hat wenig Zeit. Aufgaben für ihn nur Mo bis Do ab 21 Uhr oder an einem Werktag 10 bis 16 Uhr.

## Feste Entscheidungen
- Kostenlos für Familien und Sitter. Kein Stripe, keine Abrechnung, keine Abos.
- Sitter-Nachweise heißen immer "eingesehen am", nie "geprüft" oder "verifiziert". Keine Kopien von Ausweis, Führungszeugnis oder Nachweisen dauerhaft speichern, nur Sichtvermerke.
- Keine KI-Freigabe von Dokumenten. Eine KI darf Felder vorschlagen, freigeben tut ein Mensch.
- Matching: harte Filter (Bedarf, Fähigkeiten, höchstens 50 km), Ranking mit nachgewiesener Praxis ganz oben. Keine Prozentwerte. Spec: Projekt-Doc `specs/matching-vertrauen-v1.md`.
- Kennenlernen vor dem ersten Einsatz ist Pflicht und unbezahlt.
- Keine Gesetzeswerte, Beträge oder Rechtstexte erfinden. Unbelegtes bekommt `TODO(verify)`.

## Arbeitsweise
- Nie direkt auf `main` pushen. Branch, PR, grüne CI, QK, Merge. Lovable schreibt selbst auf `main` (gpt-engineer-app[bot]), das ist normal.
- Kleine PRs, ein Thema. PR-Text: was, warum, Edge Functions ja/nein, DB-Migration ja/nein, Risiken, Rückweg.
- DB nur über neue Migrationsdateien in `supabase/migrations/`, dazu Rollback in `supabase/rollbacks/` und Einspiel-Notiz in `docs/deploy/`. Alte Migrationen nie ändern. Nie gegen die Live-Datenbank.
- `src/integrations/supabase/` ist generiert, nicht von Hand ändern.
- Kein force-push, keine Tests abschalten, keine neuen Dienste oder Abhängigkeiten ohne Begründung.

## Befehle
- Install: `npm ci` (oder `bun install`, beide Lockfiles müssen passen)
- Typecheck: `npx tsc --noEmit -p tsconfig.app.json`
- Lint: `npm run lint` (keine neuen Fehler)
- Tests: `npx vitest run`
- Build: `npm run build`

## Datenschutz
- Daten zu Kindern sind Gesundheitsdaten nach Art. 9 DSGVO. Nie in URL, Logs, Analytics oder Fehlermeldungen.
- Jede neue Tabelle mit RLS und expliziten Policies. `SECURITY DEFINER` immer mit gesetztem `search_path`.
- Dokumente nur in privaten Buckets, kurzlebige signierte Links.

## Texte
- Eltern: "ihr/euch". Sitter: "du". Kurze Sätze, einfache Sprache.
- Klar sagen: inkludly vermittelt nur.

## Design-Critique Landingpage
Vor Arbeit an Landingpage, Registrierung (Auth), Footer oder AppShell lesen: `docs/critique/2026-12-15-landing-critique.md`. 31 Findings (F1 bis F31) nach P0 bis P3, mit Ort, Problem und Fix. Zeilennummern können veraltet sein, vor dem Fix im aktuellen Code prüfen. F3 (Beta-Code), F9 (Logo) und F14 (Rollenname) brauchen erst eine Entscheidung von Alex. Erledigte Findings in der Datei auf `fixed` setzen. Impeccable-Snapshot für `/impeccable polish`: `.impeccable/critique/`.

## Berichte an Alex
Inhalt statt Nummern. Nicht "#82 gemergt", sondern "Die Suche zeigt nur noch passende Sitter bis 50 km (#82)". Kein Fettdruck, keine Emojis, kurze Sätze.
