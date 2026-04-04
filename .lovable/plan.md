

# Design-Update: Bunte Inklusions-Elemente für SpezialSitter

## Konzept
Die bestehende cleane Basis (Blau/Salbeigrün, DM Sans/Inter) bleibt erhalten. Darauf setzen wir verspielte, bunte Akzente, die Inklusion und Vielfalt visuell transportieren — ohne die Professionalität zu verlieren.

## Änderungen im Detail

### 1. Neue Farb-Tokens & CSS-Klassen (`src/index.css` + `tailwind.config.ts`)
- Neue CSS-Variablen für bunte Akzentfarben: `--rainbow-red`, `--rainbow-orange`, `--rainbow-yellow`, `--rainbow-green`, `--rainbow-blue`, `--rainbow-purple`
- Neue Utility-Klasse `.rainbow-gradient` (horizontaler Regenbogen-Verlauf) für Trennlinien und Dekoelemente
- Neue Klasse `.rainbow-underline` — ein dünner Regenbogenstreifen als dekorative Unterstreichung für Überschriften

### 2. Dekorative Inline-SVG-Komponente (`src/components/InclusionDeco.tsx`)
- Kleine wiederverwendbare Komponente mit verschiedenen Modi: `rainbow-arc`, `sunflower`, `hearts`, `stars`
- Jedes Motiv ist ein simples, farbenfrohes Inline-SVG (kein externer Asset nötig)
- Props: `type`, `size`, `className` für flexible Platzierung

### 3. Startseite aufwerten (`src/pages/Index.tsx`)
- **Hero**: Regenbogen-Bogen-Deko hinter/über der Headline, subtil mit niedriger Opacity
- **Social-Proof-Leiste**: Trennlinien oben/unten werden zu dünnen Regenbogen-Gradienten
- **Feature-Section-Headline**: Regenbogen-Unterstreichung unter „Mehr als ein Babysitter-Portal"
- **Feature-Cards**: Jede Card bekommt einen farbigen Top-Border (rotierend durch Regenbogenfarben)
- **CTA-Section**: Sonnenblumen-Deko links/rechts der Headline (klein, dekorativ)
- **Zwischen-Sections**: Kleine bunte Herz- oder Stern-Deko als visuelle Trennelemente

### 4. FeatureCard bunter machen (`src/components/FeatureCard.tsx`)
- Neuer optionaler Prop `accentColor` (string) für einen farbigen 3px Top-Border pro Card
- Icon-Hintergrund nutzt die jeweilige Akzentfarbe statt einheitlich `bg-accent`

### 5. Footer mit Regenbogen-Akzent (`src/components/Footer.tsx`)
- Die obere `border-t` wird zu einem Regenbogen-Gradient-Streifen (3px Höhe)

### 6. Navbar-Logo dezenter Regenbogen (`src/components/Navbar.tsx`)
- Kleiner Regenbogen-Bogen unter dem Logo-Text als Deko-Element

---

**Wichtig**: Keine neuen npm-Pakete nötig. Alles wird mit Tailwind-Utilities, CSS-Gradienten und Inline-SVGs umgesetzt. Die bestehende Farbpalette und Typografie bleiben unangetastet — die bunten Elemente sind additive Akzente.

