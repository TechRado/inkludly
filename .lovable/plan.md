## Ziel

`health_data_consents` von **global pro User** auf **pro Kind** umstellen und einen `useHealthDataConsent(childId)`-Hook bereitstellen. Integration in KindDetail/SitterCard/ElternProfile folgt in einer späteren Runde.

## 1. DB-Migration

Neue Spalten + Index + Constraint auf `health_data_consents`:

- `child_id uuid` (nullable für Übergang — bestehende globale Consents bleiben gültig, neue sind immer Kind-bezogen)
- `user_agent text`
- `document_version text` (z. B. `"2026-05-14"`)
- Partial-Unique-Index: `(user_id, child_id) WHERE revoked_at IS NULL AND child_id IS NOT NULL` — verhindert Doppel-Consents pro Kind
- Bestehender Datensatz-Stand: `consent_type` bleibt für Legacy-Einträge; neue Pro-Kind-Einträge nutzen `consent_type='health_data_processing_child'`
- RLS bleibt unverändert (user_id-basiert reicht — Kind gehört dem User über `children.parent_id`)

## 2. `dsgvo.ts` erweitern

Neue Funktionen **zusätzlich** zu den bestehenden globalen (Legacy bleibt für Rückwärtskompatibilität, wird später entfernt):

```text
checkChildHealthConsent(userId, childId): Promise<boolean>
recordChildHealthConsent(userId, childId, { userAgent, documentVersion, ipAddress? }): Promise<{error}>
revokeChildHealthConsent(userId, childId): Promise<{error}>
```

Alle drei nutzen `consent_type='health_data_processing_child'` + `child_id`.
`recordChildHealthConsent` ruft zusätzlich `logAccess('consent_granted', 'health_data_consent', childId, …)` auf, `revoke…` analog mit `'consent_revoked'`.

## 3. Hook `useHealthDataConsent`

Datei: `src/hooks/useHealthDataConsent.ts`

```text
useHealthDataConsent(childId: string | null | undefined)
  → { hasConsent: boolean | null, isLoading: boolean, error: Error | null, refresh: () => void }
```

Verhalten:
- Nutzt `useAuth()` für `user.id`
- `childId` falsy oder `user` null → `{ hasConsent: null, isLoading: false }`
- Sonst: `checkChildHealthConsent(user.id, childId)` aufrufen
- `refresh()` für manuelle Re-Fetch nach Consent-Granted/Revoke
- Kein React-Query nötig (Konsistenz mit bestehendem Pattern in `useAuth`)

## 4. Was NICHT in dieser Runde

- KindDetail / SitterCard / ElternProfile-Integration (separater Plan)
- `HealthDataConsentDialog` Refactor auf Pro-Kind-API (kommt mit Integration)
- Encryption-Migration (laut Code bereits abgeschlossen, übersprungen)

## Technische Details

**Migration-SQL (Auszug):**
```sql
ALTER TABLE public.health_data_consents
  ADD COLUMN child_id uuid REFERENCES public.children(id) ON DELETE CASCADE,
  ADD COLUMN user_agent text,
  ADD COLUMN document_version text;

CREATE UNIQUE INDEX health_data_consents_user_child_active_uidx
  ON public.health_data_consents (user_id, child_id)
  WHERE revoked_at IS NULL AND child_id IS NOT NULL;
```

**Reihenfolge:**
1. `supabase--migration` aufrufen → User approved
2. `dsgvo.ts` um Pro-Kind-Funktionen erweitern
3. Hook `useHealthDataConsent.ts` schreiben

## Akzeptanzkriterien

- Migration läuft ohne Fehler, alte Consents bleiben unangetastet
- `useHealthDataConsent(childId)` liefert `true` nach `recordChildHealthConsent`, `false` nach `revoke…`
- TypeScript strict, kein `any`
- `audit_logs` enthält Einträge bei grant/revoke
