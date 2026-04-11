

## Plan: ParentView Labels, Info-Karten und Cleanup

### Aenderungen in `BillingAssistant.tsx` (ParentView)

**1. Label-Aenderungen**
- Zeile 1374: `Aktive Einsätze` → `Buchungen`
- Zeile 1487: "Keine aktiven Einsätze" → "Keine Buchungen"
- Zeile 1665: `Abrechnungshistorie` → `Archiv`, Icon von `History` auf `Archive`

**2. Cleanup**
- Zeile 801-802: Entferne die `archivedBookings` useMemo-Variable (wird nirgends gerendert, aber ist toter Code)

**3. Info-Karten unter Budget-Bar**
Direkt nach dem `</motion.div>` der Budget-Bar (nach Zeile 1239) zwei Info-Karten einfuegen:

```tsx
<div className="grid grid-cols-2 gap-3 mt-4">
  <div className="p-4 bg-blue-50 border-[3px] border-blue-100 rounded-[2.5rem]">
    <Heart className="w-5 h-5 text-blue-500 mb-2" />
    <p className="text-xs font-bold text-blue-800">
      Dein 1.612 € Grundbudget für Pausen im Alltag (§ 39 SGB XI).
      Anspruch ab Pflegegrad 2, wenn die Pflege seit 6 Monaten besteht.
    </p>
  </div>
  <div className="p-4 bg-emerald-50 border-[3px] border-emerald-100 rounded-[2.5rem]">
    <TrendingUp className="w-5 h-5 text-emerald-500 mb-2" />
    <p className="text-xs font-bold text-emerald-800">
      Nutze ungenutzte Mittel der Kurzzeitpflege (§ 42 SGB XI) für bis zu
      887 € extra. Der Antragstext wird automatisch im PDF ergänzt.
    </p>
  </div>
</div>
```

**4. Icon-Import**
- `Heart` zu den lucide-react Imports hinzufuegen (TrendingUp und Archive sind bereits importiert)

**5. PDF-Boost-Text**
- Bereits korrekt implementiert (Zeilen 1026-1036). Keine Aenderung noetig.

### Dateien
| Datei | Aenderung |
|-------|-----------|
| `BillingAssistant.tsx` | Labels umbenennen, archivedBookings entfernen, Info-Karten einfuegen, Heart-Import |

Keine DB-Aenderungen.

