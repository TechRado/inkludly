

## Plan: Option A — Kompakter "+ Neu"-Button im Abrechnungs-Center

### Ziel
- Archiv-Sektion ist **immer sichtbar** (Konsistenz), aber leerer Kasten verschwindet zugunsten einer einladenden, klaren UI.
- Im Header der Sektion: dezenter **„+ Neu"-Button** mit Dropdown (Verhinderungspflege / Rentenversicherung) — immer erreichbar, auch beim allerersten Mal.

### Umsetzung

**Datei: `src/pages/BillingAssistant.tsx`** (einzige geänderte Datei)

1. **Header der Archiv-Sektion erweitern** (~Zeile 1095–1105):
   - Links: bestehender Titel „Anträge-Archiv" mit Untertitel.
   - Rechts: neuer **DropdownMenu**-Button „+ Neuer Antrag" (kompakt, `outline`-Variante, emerald-Akzent).
   - Dropdown-Items:
     - „Verhinderungspflege" → `navigate('/antrag-verhinderungspflege')`
     - „Rentenversicherung (V0060)" → `navigate('/antrag-rentenversicherung')`

2. **Empty-State verschlanken** (~Zeile 1150–1160):
   - Aktuell: gestrichelter Kasten mit Text „Noch keine Anträge erstellt".
   - Neu: kleiner, freundlicher Hinweistext mit Pfeil-Icon nach oben rechts: „Noch keine Anträge erstellt — starte oben rechts mit ‚+ Neuer Antrag'."
   - Kein gestrichelter Kasten mehr → weniger visuelles Gewicht, klare Handlungsführung.

3. **Imports ergänzen**:
   - `DropdownMenu`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuTrigger` aus `@/components/ui/dropdown-menu`
   - `Plus` Icon aus `lucide-react`

### Akzeptanzkriterien
- Archiv-Sektion zeigt immer Header + „+ Neuer Antrag"-Button rechts oben.
- Klick auf Button öffnet Dropdown mit zwei Antragstypen, Navigation funktioniert.
- Ohne Einträge: schlanker Hinweis, kein leerer Kasten.
- Mit Einträgen: Liste wie bisher (Download / Re-Generate).

### Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/pages/BillingAssistant.tsx` |

