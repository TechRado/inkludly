

## Plan: Mobile-First App-Redesign

### Ziel
Alle Ansichten auf eine reine App-Erfahrung umstellen: Bottom-Tab-Navigation statt Desktop-Navbar, kein Footer, alle Layouts für 390px-Screens optimiert.

### Änderungen

**1. Neue AppShell-Komponente erstellen**
- Ersetzt `Navbar` + `Footer` durch eine einheitliche App-Shell
- Oben: kompakte Top-Bar (Logo klein + ggf. Benachrichtigungs-Glocke)
- Unten: Bottom-Tab-Bar (wie `ParentLayout`, aber rollenabhängig)
- Eltern-Tabs: Home, Suche, Nachrichten, Profil
- Fachkraft-Tabs: Dashboard, Termine, Nachrichten, Profil
- Unangemeldet: Home, Suche, Anmelden
- `safe-area-pb` für iPhone-Notch-Support

**2. Landing Page (Index.tsx) → App-Startseite**
- Hero vereinfachen: kein 2-Spalten-Grid, stattdessen vertikales Mobile-Layout
- Social-Proof-Stats als horizontale Scroll-Leiste
- Feature-Karten als vertikale Liste statt Grid
- Footer komplett entfernen
- Wenn User eingeloggt → direkt zum Dashboard redirecten

**3. Alle Seiten auf AppShell umstellen**
- `SitterSuche`, `SitterDetail`, `Nachrichten`, `ElternProfile`, `SitterProfile`, `Dashboard`, `Buchungen`, `Termine`, `BillingAssistant`, `AntragVerhinderungspflege`, `KindDetail`, `Onboarding`
- Jeweils: `<Navbar />` entfernen, stattdessen `<AppShell>` wrappen
- `pb-20` für Bottom-Tab-Platz
- Kompakte Top-Bar mit Zurück-Button wo nötig

**4. ParentLayout vereinheitlichen**
- ParentLayout wird durch die neue AppShell ersetzt (oder AppShell wird zu ParentLayout)
- Alle Seiten nutzen dieselbe Shell

**5. Nachrichten-Seite**
- Bereits Chat-artig, aber sicherstellen dass sie den vollen Screen nutzt (kein Navbar overhead)
- Bottom-Tab ausblenden wenn Chat offen

**6. Auth/Login-Seiten**
- Kein Bottom-Tab, nur zentriertes Formular im App-Stil
- Zurück-Pfeil oben links

**7. Rechtliche Seiten (Impressum, Datenschutz, AGB)**
- Einfache Scroll-Ansicht mit Zurück-Button oben

### Dateien

| Datei | Änderung |
|-------|----------|
| `src/components/AppShell.tsx` | **Neu** — Zentrale App-Shell mit Top-Bar + Bottom-Tabs |
| `src/pages/Index.tsx` | Mobile-First Hero, vertikales Layout, kein Footer |
| `src/pages/Dashboard.tsx` | AppShell statt Navbar |
| `src/pages/SitterSuche.tsx` | AppShell statt Navbar |
| `src/pages/SitterDetail.tsx` | AppShell mit Zurück-Button |
| `src/pages/Nachrichten.tsx` | AppShell, Tab-Bar im Chat ausblenden |
| `src/pages/ElternProfile.tsx` | AppShell statt ParentLayout |
| `src/pages/SitterProfile.tsx` | AppShell statt Navbar |
| `src/pages/Auth.tsx` | Minimal-Shell ohne Tabs |
| `src/pages/Buchungen.tsx` | AppShell |
| `src/pages/Termine.tsx` | AppShell |
| `src/pages/KindDetail.tsx` | AppShell + Zurück |
| `src/pages/Onboarding.tsx` | Minimal ohne Tabs |
| `src/pages/BillingAssistant.tsx` | AppShell |
| `src/pages/AntragVerhinderungspflege.tsx` | AppShell |
| `src/pages/Impressum.tsx` | Minimal + Zurück |
| `src/pages/Datenschutz.tsx` | Minimal + Zurück |
| `src/pages/AGB.tsx` | Minimal + Zurück |
| `src/components/ParentLayout.tsx` | Entfernen oder durch AppShell ersetzen |
| `src/components/SitterDashboardView.tsx` | Navbar entfernen, AppShell nutzen |

### Keine Datenbank-Änderungen nötig

