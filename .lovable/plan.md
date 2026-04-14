

# Diagnosen & Bestandsdaten beim Speichern verschlüsseln

## Aktueller Stand

Nur `insurance_number` wird verschlüsselt. Folgende Art. 9 DSGVO-relevante Felder sind noch unverschlüsselt:
- `health_insurance` (Krankenkasse)
- `notes` (Besondere Hinweise)
- `diagnoses[]` (Diagnosen-Array — bereits auf `text[]` migriert)

## Umsetzung

### KindDetail.tsx — Speichern & Laden erweitern

**Beim Speichern** (`handleSave`): Zusätzlich `health_insurance` und `notes` mit `encryptField()` verschlüsseln.

**Beim Laden** (`fetchChild`): Zusätzlich `health_insurance` und `notes` mit `decryptField()` entschlüsseln (analog zu `insurance_number`).

### ElternProfile.tsx — Kind-Erstellen erweitern

**`handleAddChild`**: `health_insurance` vor dem Insert verschlüsseln (analog zu `insurance_number`).

### useChildMatching.ts — Diagnosen bereits entschlüsselt ✅

Bereits implementiert — keine Änderung nötig.

### Dateien
- `src/pages/KindDetail.tsx` — encrypt/decrypt für `health_insurance`, `notes`
- `src/pages/ElternProfile.tsx` — encrypt `health_insurance` beim Erstellen

