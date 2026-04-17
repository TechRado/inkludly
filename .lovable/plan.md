
Der User möchte, dass beim Kind-Stammdatenformular (`KindDetail.tsx`) die Krankenkasse über das gleiche durchsuchbare Dropdown ausgewählt werden kann, das wir bereits im `InsuranceContactCard` haben.

Ich schaue mir kurz an, wie die Krankenkasse aktuell im Kind-Formular erfasst wird.
<lov-tool-use id="toolu_vrtx_01Cow148ychfKX6vxU7tnsW5" name="code--search_files" integration-id="code" data="{\"query\": \"health_insurance\", \"include_patterns\": \"src/pages/KindDetail.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01UgkXVu8V7GnKTfVKjmHFNW" name="code--search_files" integration-id="code" data="{\"query\": \"health_insurance\", \"include_patterns\": \"src/pages/KindDetail.tsx,src/components/CareNeedsSelector.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01Wryis79y3kuLcUQDwovdCd" name="code--search_files" integration-id="code" data="{\"include_patterns\": \"src/pages/KindDetail.tsx\", \"query\": \"editInsurance\"}">
</lov-tool-use>
I have enough context to plan.

<lov-plan>

## Plan: Krankenkassen-Dropdown im Kind-Stammdaten-Formular

Im Kind-Detail (`src/pages/KindDetail.tsx`) ist die Krankenkasse aktuell ein **freies Textfeld** („z.B. AOK"). Das führt zu Tippfehlern und macht den Match mit dem Krankenkassen-Wegweiser im Abrechnungs-Center weniger zuverlässig.

Wir tauschen das Textfeld gegen die gleiche **searchable Combobox** (Popover + Command), die wir in `InsuranceContactCard.tsx` schon nutzen — mit der zentralen Liste aus `src/lib/insuranceContacts.ts` (10 Top-Pflegekassen).

### Was sich ändert

**1. `src/pages/KindDetail.tsx`** — Krankenkassen-Feld umbauen
- Neuer `useState`: `insuranceOpen` (Popover-State)
- Neuer Hilfs-State: `editInsuranceKey` (gewählter Key aus der Liste, z.B. `"tk"`)
- Beim Laden des Kindes: Falls der gespeicherte `health_insurance`-String mit einem `INSURANCE_CONTACTS[].label` übereinstimmt → entsprechenden `key` setzen
- Das gespeicherte `editInsurance` (= `label`) bleibt der String, der weiterhin in `children.health_insurance` (verschlüsselt) abgelegt wird → **keine DB-Migration nötig**, alle bestehenden Funktionen (`findInsuranceContact`, PDF-Generierung) funktionieren weiter
- Im Render: Statt `<input>` ein `<Popover>` mit `Command`/`CommandInput`/`CommandList`/`CommandItem` analog zu `InsuranceContactCard`
- Disabled-State (wenn nicht im Edit-Mode): Trigger zeigt nur den aktuellen Wert in einem grauen, nicht-klickbaren Feld (gleiche Optik wie die anderen Felder daneben)

**2. Freitext-Fallback** (für seltene Kassen, die nicht in der Top-10-Liste sind)
- Unter dem Dropdown ein kleiner Link „Andere Kasse eingeben →", der auf das alte Textfeld umschaltet
- Damit Eltern mit kleineren BKKs trotzdem ihre Kasse eintragen können

### Layout-Skizze

```text
┌─ Krankenkasse ─────────────────────────┐
│ [▾ Techniker Krankenkasse (TK)      ]  │   ← Combobox (klickbar im Edit-Mode)
│   ↳ "Andere Kasse eingeben"            │   ← Fallback-Link
└────────────────────────────────────────┘
```

Im offenen Popover:
```text
┌─ Kasse suchen…             ─┐
│ ✓ Techniker Krankenkasse    │
│   AOK Bayern                │
│   Barmer                    │
│   DAK-Gesundheit            │
│   IKK classic               │
│   … (10 Einträge)           │
└─────────────────────────────┘
```

### Dateien

| Datei | Änderung |
|---|---|
| `src/pages/KindDetail.tsx` | Textfeld → Popover+Command, Import von `INSURANCE_CONTACTS`, Fallback-Toggle |

Keine DB-Änderung, keine neuen Komponenten — wir wiederverwenden das bewährte Combobox-Pattern aus `InsuranceContactCard`.

