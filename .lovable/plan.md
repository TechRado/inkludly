## Hinweis

Beide Fixes wurden bereits im vorherigen Build-Schritt umgesetzt. Dieser Plan dokumentiert die Änderungen — bei Approval werden sie nur verifiziert (keine erneuten Edits nötig).

## Issue #1 — Per-Kind-Consent in KindDetail

**Problem:** `KindDetail.tsx` rief `checkHealthConsent(user.id)` auf — globaler Consent statt Zweckbindung pro Kind (Art. 9 DSGVO).

**Lösung:**
- `src/pages/KindDetail.tsx`
  - Import `checkHealthConsent` entfernt → `useHealthDataConsent` Hook ergänzt.
  - `consentChecked`-State entfernt; stattdessen `{ hasConsent, isLoading, refresh }` aus dem Hook (`childId = id`).
  - Effect prüft `hasConsent`: bei `false` Dialog zeigen, bei `true` `fetchChild()`. Reagiert auf Kind-Wechsel automatisch.
  - Nach erfolgreichem Consent: `refreshConsent()` statt direktem `fetchChild()` → Hook lädt neu, Effect rendert Daten.
- `src/components/HealthDataConsentDialog.tsx`
  - Optionale Prop `childId?: string | null`.
  - Bei gesetztem `childId` → `recordChildHealthConsent(userId, childId)`, sonst Legacy `recordHealthConsent(userId)`.

## Issue #2 — TTL für Role-Cache in auditLog

**Problem:** `cachedRole` lebte für die ganze Session → Rollenwechsel nicht sichtbar.

**Lösung in `src/lib/auditLog.ts`:**
- Konstante `ROLE_CACHE_TTL_MS = 5 * 60 * 1000`.
- `cachedRole` erweitert um `expiresAt: number`.
- `resolveRole`: Cache nur verwenden, wenn `userId` matcht **und** `expiresAt > Date.now()`. Sonst neu abfragen und `expiresAt` setzen.

## Manuelle Tests (vom User auszuführen)

1. Neuer User → `/kind/:id` ohne Consent → Dialog erscheint.
2. „Ich willige ein" → Daten werden angezeigt.
3. Zweites Kind ohne Consent → Dialog erscheint erneut (per-Kind!).
4. Widerruf in Profil → erneuter `/kind/:id` Aufruf zeigt Dialog wieder.
5. Audit-Log-Eintrag (z. B. View) → nach >5 Min Rolle-Wechsel → neue Rolle wird erfasst.