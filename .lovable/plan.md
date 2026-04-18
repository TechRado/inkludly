
## Plan: SubmitConfirmationModal ins Inkludly-Design bringen

Datei: `src/components/SubmitConfirmationModal.tsx`

### Ist-Zustand
Generisches shadcn/ui-Look: graue Muted-Box, Standard-Button, kein Emerald, keine `rounded-[2rem]`-Cards, keine `font-black`-Headlines — bricht visuell mit V0060-Seite, BudgetBoosterCard etc.

### Design-Anpassungen (nur Styling, keine Logik-Änderung)

**Dialog-Container**
- `rounded-[2rem]` statt `rounded-2xl`
- Border `border-2 border-emerald-100`

**Header**
- `ShieldCheck`-Icon in emerald-100-Badge-Box (8×8 rounded-xl), Icon `text-emerald-600`
- Eyebrow-Label `text-[10px] font-black uppercase tracking-widest text-emerald-700`: „Rechtsverbindlich"
- Titel `text-xl font-black text-slate-800`: „Antrag bestätigen"
- Description `text-sm text-slate-500`

**Erklärungs-Box**
- `rounded-2xl bg-emerald-50/50 border border-emerald-100 p-4`
- Text `text-sm text-slate-700 leading-relaxed`
- `<strong>` Name in `text-emerald-700 font-black`

**Checkbox-Label**
- `rounded-2xl border-2 border-slate-100 hover:border-emerald-200 hover:bg-emerald-50/30`
- Bei `agreed=true` → `border-emerald-300 bg-emerald-50/50`
- Text `font-medium text-slate-700`

**Buttons**
- Abbrechen: `variant="ghost"` mit `rounded-2xl text-slate-500`
- Submit: `h-12 rounded-2xl font-black bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-200`
- Submit-Text: „🚀 Verbindlich absenden" (mit Rocket-Emoji passend zu V0060-Toast)

**Footer-Hinweis**
- `text-[11px] text-slate-400 text-center` mit kleinem 🔒-Emoji vorab

### Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/components/SubmitConfirmationModal.tsx` (nur JSX/Tailwind-Klassen) |

Keine neuen Imports, keine Logik, keine Migration. Wirkt automatisch in allen 3 Flows (V0060, Verhinderungspflege, Pflegekassen-Abrechnung).
