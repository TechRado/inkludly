

## Plan: "Anträge & Formulare" entfernen, Archiv zurückbringen

### Zielzustand
1. Die Sektion **"Anträge & Formulare"** mit den zwei großen Buttons (Verhinderungspflege / Rentenversicherung) wird komplett aus dem Abrechnungs-Center entfernt.
2. An ihrer Stelle erscheint ein **"Anträge-Archiv"** — eine Liste aller bisher vom Nutzer generierten Anträge & Abrechnungen, geladen aus `confirmation_logs`.

### Datenquelle
Die Tabelle `confirmation_logs` enthält bereits alles Nötige:
- `document_type` (z. B. `V0060`, `Pflegekassen-Abrechnung`, `Verhinderungspflege`)
- `confirmed_at` (Erstellungs­zeitpunkt)
- `full_name` (wer bestätigt hat)
- `user_id` (RLS-gefiltert auf eigene Einträge)

Die Original-PDFs werden **clientseitig** generiert und nicht gespeichert — das Archiv bietet daher pro Eintrag einen **"Neu erstellen"-Link** zur jeweiligen Antragsseite, statt eines Downloads.

### Umsetzung

**Datei: `src/pages/BillingAssistant.tsx`** (einzige geänderte Datei)

1. **Zeilen 1055–1089 ersetzen** — Die alte Sektion „Anträge & Formulare" mit den beiden Navigations-Buttons löschen.

2. **Neue Sektion „Anträge-Archiv" einfügen** an derselben Stelle:
   - Lädt im `ParentView` per `useEffect` alle `confirmation_logs` des aktuellen Nutzers (sortiert nach `confirmed_at` desc, Limit 20).
   - Mappt `document_type` auf lesbare Labels + Icon + Ziel-Route:
     | document_type | Label | Route |
     |---|---|---|
     | `Verhinderungspflege` | Antrag Verhinderungspflege | `/antrag-verhinderungspflege` |
     | `V0060` | Antrag Rentenversicherung | `/antrag-rentenversicherung` |
     | `Pflegekassen-Abrechnung` | Pflegekassen-Abrechnung | (kein Re-Link, nur Anzeige) |
   - Jede Karte zeigt: Icon · Label · Erstellungsdatum (formatiert `dd.MM.yyyy HH:mm`) · "Neu erstellen"-Pfeil (falls Route existiert).
   - Wenn keine Einträge vorhanden: kleiner Empty-State „Noch keine Anträge erstellt" + zwei kompakte Action-Buttons („Verhinderungspflege erstellen" / „Rentenversicherung erstellen") als Zugang.

3. **State + Fetch** im `ParentView`:
   ```ts
   const [antragArchive, setAntragArchive] = useState<Array<{
     id: string; document_type: string; confirmed_at: string;
   }>>([]);
   ```
   Fetch erfolgt parallel zu `fetchData()`.

4. **Imports**: `FileSignature` und `FileBadge` bleiben (für Icons im Archiv genutzt). `ChevronDown` ebenfalls.

### Akzeptanzkriterien
- Sektion „Anträge & Formulare" mit den beiden großen Buttons existiert nicht mehr.
- Stattdessen erscheint eine Liste der zuletzt erstellten Anträge mit Datum.
- Klick auf einen Listeneintrag mit zugeordneter Route öffnet die jeweilige Antragsseite (zum Neu-Generieren).
- Empty-State bietet einen Zugang zur Erstellung neuer Anträge, wenn noch keine existieren.
- Keine Migration nötig — `confirmation_logs` ist bereits vorhanden und mit RLS auf `user_id` geschützt.

### Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/pages/BillingAssistant.tsx` |

