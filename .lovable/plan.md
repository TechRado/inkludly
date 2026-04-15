

# Admin-Dashboard: Vollständige Wiederherstellung & Erweiterung

## Problem
Die Admin-Seite hat aktuell nur Platzhalter-Kommentare statt funktionierendem Code:
- Dokumente-Tab ist leer (`{/* ... */}`)
- KI-Check-Tab ist leer
- Nutzer sperren/löschen Buttons fehlen (leerer Kommentar in Zeile 319)
- "Als gelesen markieren" im Feedback-Tab hat keine Funktion
- Kein Filter für Sitter vs. Eltern
- Kein Verified-Status in der Nutzerliste

## Änderungen in `src/pages/Admin.tsx`

### 1. Nutzer sperren & löschen (Aktionen-Spalte)
- **Sperren**: Button mit `Ban`-Icon → setzt `profiles.is_blocked = true/false` via Supabase update
- **Löschen**: Button mit `Trash2`-Icon → Bestätigungsdialog, dann `profiles` löschen (Cascade löscht zugehörige Daten)
- Zugehörige State-Variablen: `blockingUser`, `deletingUser`, `confirmDeleteDialog`

### 2. Nutzer-Filter: Sitter / Eltern / Alle
- Filter-Buttons über der Tabelle: "Alle", "Sitter", "Eltern"
- State `userFilter: 'all' | 'sitter' | 'parent'`
- Sitter = hat `sitter_profile_id`, Eltern = hat Rolle "parent" oder kein sitter_profile_id
- `is_verified` aus `sitter_profiles` in fetchData laden und in UserRow ergänzen

### 3. Verified-Status in Nutzerliste
- Neue Spalte "Verifiziert" in der Tabelle
- `sitter_profiles.is_verified` abfragen (bereits in fetchData geladen, muss nur `is_verified` hinzugefügt werden)
- Badge: ✅ Verifiziert / ⏳ Offen / — (kein Sitter)

### 4. Dokumente-Tab (TabsContent `documents`)
- Tabelle mit allen `sitter_documents`: Sitter-Name, Typ, Status, Datum
- Buttons: Ansehen (Datei-URL öffnen), Validieren, Ablehnen
- Dialog zum Validieren/Ablehnen mit Notiz-Feld
- Status-Badge: pending (gelb), validated (grün), rejected (rot)

### 5. KI-Check Tab (TabsContent `verifications`)
- Tabelle mit `sitter_verifications`: Sitter, Confidence, KI-Empfehlung, Status
- Confidence-Score als farbiger Badge (>80 grün, 50-80 gelb, <50 rot)
- KI-Empfehlung und Skills-Summary anzeigbar per Expand/Dialog
- Admin-Bestätigung: Button "Bestätigen" → setzt `status = 'admin_confirmed'`, `verified_by`, `verified_at`

### 6. Feedback "Als gelesen markieren"
- onClick → `supabase.from('feedback').update({ status: 'read' }).eq('id', f.id)`
- Nach Update: `fetchData()` neu laden

### 7. fetchData erweitern
- `sitter_profiles` Query um `is_verified` ergänzen
- Sitter-Name-Mapping für Dokumente/Verifications (Join über sitterMap → profilesMap)

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| `src/pages/Admin.tsx` | Kompletter Rebuild aller fehlenden Tabs + Aktionen |

Keine DB-Migration nötig — alle benötigten Spalten und Tabellen existieren bereits.

