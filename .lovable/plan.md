

## Plan: Legal Hardening + Trust Layer (7 Module)

Großes Paket — ich gruppiere es in **3 Migrations-Wellen**, damit wir nach jedem Block testen können und nicht alles auf einmal kippt. Du kannst die Wellen einzeln approven oder das gesamte Paket auf einmal.

---

### Welle 1 — Quick Wins (kein DB-Schema, sofort sichtbar)

**Modul 7: Globaler Footer + RDG-Hinweis**
- `Footer.tsx` existiert bereits, wird aber nur auf Index/Eltern-Landings genutzt
- Auf allen App-Seiten (`Dashboard`, `Buchungen`, `BillingAssistant`, `KindDetail`, `Termine`, `Nachrichten`, `SitterSuche`, `SitterDetail`) im `AppShell` global einbinden
- RDG-Disclaimer als zusätzliche Zeile im Footer ergänzen: *„inkludly ist eine Plattform zur Unterstützung der Organisation von Betreuung. Wir erbringen keine Pflegeleistungen und keine Rechtsberatung im Sinne des RDG."*

**Modul 1: Confirmation-Gate vor PDF-Generierung**
- In `CreateBillingDialog.tsx` neuer Schritt **vor** dem PDF-Export: Review-Karte mit 3 Pflicht-Checkboxen (Zeiten korrekt / kein Rechts-Tool / Betrugs-Hinweis)
- Button „PDF generieren" ist `disabled` bis alle 3 Boxen aktiv
- Im PDF-Footer wird ein Hash der Bestätigung + Timestamp hinterlegt (für Beweisbarkeit)

---

### Welle 2 — Validierungs- & UX-Schicht (kleine DB-Erweiterung)

**Modul 3: Plausibilitäts-Check beim Stunden-Loggen**
- Validierung in `ManualTrackingDialog.tsx` (und `BookingManager` für End-Zeit):
  1. `date + end_time` darf nicht > `now()` sein
  2. `endMinutes - startMinutes` ≤ 600 (10 h)
  3. Overlap-Check: Query auf `manual_trackings` + `bookings` für denselben `sitter_profile_id` am selben Datum mit Zeit-Überschneidung
- Klare deutsche Fehlermeldungen via Toast + Inline-Hinweis

**Modul 4: Offizielles Deckblatt im PDF**
- `generateSitterBillingPdf.ts` erweitern: vor der bestehenden Tabelle eine **erste Seite** als Anschreiben:
  - Briefkopf-Layout (Empfänger oben, Absender oben rechts)
  - Betreff: „Antrag auf Erstattung gemäß § 39 / § 45a SGB XI"
  - Standardtext mit Platzhaltern (Kasse, Versichertennummer, Zeitraum)
  - Datum + Unterschriften-Hinweis
- Bestehender Inhalt rückt auf Seite 2

**Modul 5: Dynamic Budget Warning**
- In `CreateBillingDialog.tsx` (Schritt nach Sitter-Auswahl, vor PDF):
  - Aus `careBudgets2026.ts` das jährliche Budget für § 39 / § 45a holen
  - Aus `billing_history` bereits eingereichte Beträge des laufenden Jahres summieren
  - Wenn `(eingereicht + neuer Betrag) > Jahresbudget` → Amber-Warnbanner mit konkretem Restbudget und Risiko-Hinweis
  - Nicht-blockierend (User kann trotzdem fortfahren — nur Warnung)

---

### Welle 3 — Datenbank-Module (zwei neue Tabellen + Spalte)

**Modul 2: Audit-Log (DSGVO Art. 5 Abs. 2)**

Migration:
```sql
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  timestamp timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL,
  action text NOT NULL,           -- 'view_child_diagnosis' | 'view_sitter_certificate' | 'generate_billing_pdf' | 'view_insurance_number'
  target_type text NOT NULL,      -- 'child' | 'sitter_document' | 'billing'
  target_id uuid,
  metadata jsonb DEFAULT '{}'::jsonb
);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
-- User darf eigene Logs sehen, Admin alles, Insert nur eigene
```

- Helper `src/lib/auditLog.ts`: `logAccess(action, targetType, targetId, metadata?)`
- Trigger-Punkte:
  - `KindDetail.tsx` beim Anzeigen entschlüsselter Diagnosen
  - `Admin.tsx` beim Öffnen eines Sitter-Zertifikats
  - `CreateBillingDialog.tsx` bei PDF-Generierung
  - `BillingAssistant.tsx` beim Anzeigen von Versichertennummern

**Modul 6: KI- vs. Manuell-Verifizierung**

Migration:
```sql
ALTER TABLE public.sitter_profiles
  ADD COLUMN verification_status text NOT NULL DEFAULT 'pending'
  CHECK (verification_status IN ('pending','ai_pre_verified','manual_approved'));
```
- `verify-certificate` Edge Function setzt nach erfolgreicher KI-Prüfung Status auf `ai_pre_verified`
- Admin-Approval in `Admin.tsx` setzt `manual_approved`
- `SitterCard.tsx` & `SitterDetail.tsx`:
  - `manual_approved` → grünes „Verifiziert"-Badge (wie bisher)
  - `ai_pre_verified` → gelbes Badge „KI-vorgeprüft" + Tooltip *„Wir empfehlen eine zusätzliche Sichtung beim Kennenlernen."*
  - `pending` → kein Badge

---

### Geänderte/neue Dateien (Übersicht)

| Welle | Datei | Änderung |
|---|---|---|
| 1 | `src/components/Footer.tsx` | RDG-Disclaimer ergänzen |
| 1 | `src/components/AppShell.tsx` | Globaler Footer-Mount |
| 1 | `src/components/CreateBillingDialog.tsx` | Review-Step mit 3 Checkboxen |
| 2 | `src/components/ManualTrackingDialog.tsx` | Future/Max-10h/Overlap-Validierung |
| 2 | `src/components/BookingManager.tsx` | Gleiche Validierung beim Tracking-Stop |
| 2 | `src/lib/generateSitterBillingPdf.ts` | Deckblatt-Seite |
| 2 | `src/components/CreateBillingDialog.tsx` | Budget-Warning-Banner |
| 3 | `supabase/migrations/<ts>_audit_logs.sql` | Neue Tabelle + RLS |
| 3 | `supabase/migrations/<ts>_verification_status.sql` | Neue Spalte |
| 3 | `src/lib/auditLog.ts` | Helper |
| 3 | `src/pages/KindDetail.tsx`, `Admin.tsx`, `BillingAssistant.tsx`, `CreateBillingDialog.tsx` | Audit-Calls |
| 3 | `supabase/functions/verify-certificate/index.ts` | Status auf `ai_pre_verified` setzen |
| 3 | `src/components/SitterCard.tsx`, `SitterDetail.tsx`, `VerifiedBadge.tsx` | Drei-stufiges Badge |

### Empfehlung

Ich starte mit **Welle 1** (Footer + Confirmation-Gate) — größter sichtbarer Legal-Impact, null Risiko. Danach Welle 2 + 3 nacheinander. Falls du alle 3 Wellen in einem Rutsch willst, sag „alle Wellen", sonst bestätige Welle 1.

