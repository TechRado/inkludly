

# DSGVO-Hinweis-Banner auf Profil-Seiten

## Ziel
Eltern und Sitter sehen einen dezenten Hinweis, dass ihre sensiblen Daten verschlüsselt und DSGVO-konform gespeichert werden.

## Umsetzung

### 1. Neue Komponente `DsgvoNotice.tsx`
Kleine, wiederverwendbare Info-Box mit Shield-Icon:
> 🛡️ Alle sensiblen Daten werden AES-256 verschlüsselt gespeichert und DSGVO-konform verarbeitet. [Mehr erfahren →](/datenschutz)

Styling: `bg-emerald-50 border-emerald-200 text-emerald-800`, kompakt, rounded.

### 2. Einbinden in drei Seiten

- **`ElternProfile.tsx`** — unter dem Kinder-Bereich (dort wo Gesundheitsdaten sichtbar sind)
- **`KindDetail.tsx`** — oben unter dem Header (hier werden Diagnosen, Versicherung etc. verwaltet)
- **`SitterProfile.tsx`** — im persönlichen Bereich (Steuer-ID, Adresse)

### Dateien
- `src/components/DsgvoNotice.tsx` — neue Komponente erstellen
- `src/pages/ElternProfile.tsx` — Notice einbinden
- `src/pages/KindDetail.tsx` — Notice einbinden
- `src/pages/SitterProfile.tsx` — Notice einbinden

