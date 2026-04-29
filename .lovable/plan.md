## Ziel
Auf dem Sitter-Dashboard soll eine Kennzahl angezeigt werden, wie oft das eigene Profil von Eltern angesehen wurde — inkl. „heute", „diese Woche" und „gesamt".

## Konzept

Ein einfaches Tracking pro Profil-Aufruf auf der Detailseite (`/sitter/:id`). Pro Aufruf wird ein Eintrag in einer neuen Tabelle `sitter_profile_views` geschrieben. Das Sitter-Dashboard liest aggregierte Zahlen daraus.

### Anti-Spam / saubere Zählung
- Eigener Sitter zählt **nicht** (wenn `auth.uid() = sitter.user_id`).
- Pro Viewer (User-ID oder anonyme Session-ID im localStorage) max. **1 View pro Sitter pro 30 Min** (clientseitige Drosselung + DB-Check).
- Anonyme Besucher: ja, mit zufälliger `viewer_session_id` (UUID im localStorage).

## Datenbank (Migration)

Neue Tabelle `sitter_profile_views`:
```
id uuid pk
sitter_profile_id uuid not null
viewer_user_id uuid null      -- auth.uid() falls eingeloggt
viewer_session_id text null   -- anonyme Session
created_at timestamptz default now()
```

Indizes auf `(sitter_profile_id, created_at)` und `(sitter_profile_id, viewer_user_id, created_at)`.

**RLS**:
- INSERT: `true` (jeder darf einfügen — aber NIE den eigenen Sitter; per Trigger erzwungen, das Frontend prüft zusätzlich).
- SELECT: nur der besitzende Sitter (`sitter_profile_id = get_own_sitter_profile_id(auth.uid())`) und Admins.

**Aggregations-Funktion** `get_profile_view_stats(_sitter_profile_id uuid)` (security definer, nur eigener Sitter / Admin):
liefert `{ total, last_7_days, today, last_view_at }`.

## Frontend-Änderungen

### `src/pages/SitterDetail.tsx`
- In einem `useEffect` (nach Laden des `sitter`) einen Insert in `sitter_profile_views` triggern.
- Nicht zählen, wenn `user?.id === sitter.user_id`.
- localStorage-Key `sitter_view_<sitterId>` mit Timestamp → wenn jünger als 30 Min, nicht erneut tracken.
- Anonyme `viewer_session_id` aus localStorage (`anon_viewer_id`) generieren falls nicht vorhanden.

### `src/components/SitterDashboardView.tsx`
- Neuer Stat-Block oben (neben/ober den bestehenden Sektionen): „Profil-Aufrufe".
- Zeigt: **Heute**, **Letzte 7 Tage**, **Gesamt**, sowie kleines Label „Letzter Aufruf vor X".
- Daten via `supabase.rpc('get_profile_view_stats', { _sitter_profile_id })`.
- Lade-Skeleton + Fallback (0).

### Optional (klein gehalten)
- Mini-Trend-Hinweis: „+X seit gestern" (aus today vs. gestern; gestern via zweiter RPC-Param oder Client-Berechnung über simple Query).

## Out of Scope (bewusst)
- Keine genaue Identifikation einzelner Eltern („Profil X hat dich angesehen").
- Kein Zeitreihen-Chart — nur Zahlen. Falls gewünscht, in späterem Schritt.
- Kein Tracking auf Suchergebnis-Karten, nur echte Profilaufrufe.

## Dateien (geplante Änderungen)
- **Neu**: Migration für `sitter_profile_views` + RLS + RPC `get_profile_view_stats`
- **Edit**: `src/pages/SitterDetail.tsx` (View-Insert mit Drosselung)
- **Edit**: `src/components/SitterDashboardView.tsx` (Stats-Karte + RPC-Call)