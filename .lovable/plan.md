

# Änderungen: Skills-Badges entfernen + Auto-Verifizierungslogik

## Überblick
1. **Skills-Badges entfernen** — Die `skills_summary`-Tags werden aus der Admin-Tabelle und dem Review-Dialog entfernt. KI-Empfehlung und Confidence-Score bleiben.
2. **Auto-Verifizierungslogik** in der Edge Function:
   - Score ≥ 90: Automatisch `verified` + `is_verified = true` auf dem Sitter-Profil
   - Score 80–89: Bleibt `ai_checked` → Admin muss manuell prüfen
   - Score < 80: Automatisch `rejected`
3. **Admin-Override** — Abgelehnte Dokumente (< 80) bekommen in der Admin-Tabelle einen "Prüfen"-Button, damit der Admin trotzdem manuell verifizieren kann.

## Änderungen

### 1. `supabase/functions/verify-certificate/index.ts` (Zeilen ~218-242)

Nach dem Insert: Status-Logik basierend auf `confidence_score`:

```text
score >= 90 → status = "verified", sitter_profiles.is_verified = true, document = "validated"
score < 80  → status = "rejected", document = "rejected"
sonst       → status = "ai_checked", document = "ai_checked" (wie bisher)
```

### 2. `src/pages/Admin.tsx`

**Entfernen** (2 Stellen):
- Zeilen ~661-669: `skills_summary`-Badges in der Verifications-Tabelle
- Zeilen ~875-885: "Erkannte Fachkompetenzen"-Block im Review-Dialog

**Anpassen**:
- Zeilen ~694-704: Status-Spalte um "Auto-verifiziert" und "Auto-abgelehnt" Badges erweitern
- Zeilen ~713-721: "Prüfen"-Button auch bei `rejected` Status anzeigen (Override)
- Status-Anzeige: `verified` mit Auto-Hinweis wenn kein `verified_by` gesetzt

### Dateien
- `supabase/functions/verify-certificate/index.ts`
- `src/pages/Admin.tsx`

