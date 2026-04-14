

# Diagnosen-Verschlüsselung (Art. 9 DSGVO)

## Bestandsaufnahme

- `children.diagnoses` ist aktuell `diagnosis_type[]` (Enum-Array) — verschlüsselte Werte (`enc:...`) passen dort nicht rein
- Die Spalte wird **nur** in `useChildMatching.ts` gelesen (für die Anzeige im Matching-Ergebnis), aber **nicht** für die eigentliche Matching-Logik verwendet (die nutzt `child_care_needs`)
- In `KindDetail.tsx` werden Diagnosen über die `child_care_needs`-Tabelle verwaltet, nicht über `children.diagnoses`
- In `ElternProfile.tsx` wird `diagnoses` beim Erstellen eines Kindes gar nicht gesetzt

## Erkenntnis

Die `children.diagnoses` Spalte scheint ein Legacy-Feld zu sein. Die tatsächlichen Diagnosen/Bedürfnisse laufen über die separate `child_care_needs`-Tabelle (mit `care_need_type` Enum). Das Feld wird nur in `useChildMatching.ts` gelesen, aber dort nur für die Anzeige — nicht für die Matching-Logik.

## Umsetzung

### 1. Migration: Spaltentyp ändern
```sql
ALTER TABLE children ALTER COLUMN diagnoses TYPE text[] USING diagnoses::text[];
```

### 2. `useChildMatching.ts` anpassen
- Diagnosen nach dem Laden mit `decryptField` entschlüsseln (jedes Array-Element einzeln)
- Rückwärtskompatibel: unverschlüsselte Werte (ohne `enc:` Prefix) bleiben lesbar

### 3. `KindDetail.tsx` — keine Änderung
- Diagnosen werden hier über `child_care_needs` verwaltet, nicht über `children.diagnoses`

### 4. `ElternProfile.tsx` — keine Änderung
- Setzt `diagnoses` beim Erstellen nicht

### 5. Matching-Audit-Log (optional)
- Übersprungen, da keine temporären Matching-Daten existieren — das SQL-RPC gibt Ergebnisse direkt zurück

## Dateien
- **Migration** — `diagnoses` Spaltentyp auf `text[]`
- `src/hooks/useChildMatching.ts` — Decrypt beim Laden

