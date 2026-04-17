

## Plan: Krankenkasse entschlüsseln + Dialog-Overflow beheben

### Bugs

1. **Krankenkasse zeigt `enc:S61nEDUQ…`** — In `BillingAssistant.tsx` (`fetchData`, Zeile ~820–836) wird beim Laden der Kinder nur `insurance_number` entschlüsselt. `health_insurance` wird als roher `enc:…`-String übernommen und landet so in `selectedChild.health_insurance` → `effectiveKasse` → Confirm-Dialog & Email-Section.
2. **Werte sprengen den Dialog-Rahmen** — Die Komponente `InfoRow` nutzt `flex justify-between` ohne `min-w-0` / Truncation / Wrapping. Lange Strings (z.B. die unentschlüsselte Krankenkasse, lange Familiennamen, lange Versichertennummern) wachsen über den Card-Rand hinaus. Zusätzlich ist der Dialog mit `max-w-md` (≈28rem) eng.

### Änderungen — nur `src/pages/BillingAssistant.tsx`

**1. `fetchData()` (~Zeile 820–836)**: `health_insurance` analog zu `insurance_number` entschlüsseln.
```ts
const rawHI = k.health_insurance ?? "";
const decHI = rawHI ? await decryptField(rawHI, user.id) : "";
return {
  …,
  health_insurance: decHI ?? "",
  insurance_number: decInsNr ?? "🔒 Verschlüsselt",
  …,
};
```
Damit funktioniert auch der `KRANKENKASSEN.find(...)`-Match in dem useEffect bei Zeile 796 wieder korrekt.

**2. `InfoRow` (Zeile 2153–2160)**: Robust gegen lange Werte machen.
```tsx
<div className="flex items-start justify-between gap-3">
  <span className="text-xs text-slate-400 font-bold shrink-0">{label}</span>
  <span className={`text-sm text-right break-words min-w-0 ${bold ? "font-black text-emerald-600" : "font-bold text-slate-700"}`}>
    {value}
  </span>
</div>
```
- `gap-3` + `shrink-0` am Label → Label bleibt links, knickt nicht
- `min-w-0` + `break-words` + `text-right` am Wert → lange Strings brechen sauber innerhalb der Card
- `items-start` → bei Mehrzeilern bleibt die Ausrichtung sauber

**3. Confirm-Dialog (~Zeile 1967)**: Etwas mehr Atemluft, damit auch zweizeilige Werte gut aussehen.
- `max-w-md` → `max-w-lg`
- Container behält `rounded-[1.5rem]`

### Was unverändert bleibt
- Verschlüsselungslogik in `@/lib/encryption`
- PDF-Generierung, Email-Flow, Tracking-Listen
- SitterView, Onboarding, Profile

### Betroffene Datei
| Datei | Änderung |
|---|---|
| `src/pages/BillingAssistant.tsx` | `health_insurance` in `fetchData` entschlüsseln · `InfoRow` mit Wrap/Truncation · Confirm-Dialog auf `max-w-lg` |

