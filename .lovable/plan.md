

## Plan: Landing Page Warmth + Gründer-Story + Date-Night-Widget

### Ziel
Die Landing Page bekommt den gleichen warmen, bunten Pastel-Look wie das Dashboard. Weniger "Versicherungsportal", mehr "digitale Umarmung". Dazu eine persönliche Gründer-Sektion und ein Date-Night-Widget im Dashboard.

---

### 1. Landing Page komplett überarbeiten (`src/pages/Index.tsx`)

**Hero-Sektion neu:**
- Headline wird persönlicher: "Damit ihr wieder Zeit füreinander habt." statt dem technischen "Finde die passende Fachkraft"
- Subtext erzählt die Mission: Fachkräfte denen man vertrauen kann, keine zusätzlichen To-Dos, alles in der App
- Große runde Pastel-Icons (wie Dashboard) statt kleiner Checkmarks
- `rounded-3xl` Cards, weiche Farbverläufe im Hintergrund
- Badge "Von einem Vater gegründet" statt "Suche und Profileinsicht inklusive"

**Neue Gründer-Sektion (nach Social Proof):**
- Persönliche Story-Card mit Regenbogen-Rand
- Text in Ich-Form: "Ich bin Jan, Vater eines non-verbalen autistischen Sohnes. Ich wollte nie eine App bauen - ich wollte einen freien Abend mit meiner Frau."
- Mission klar: Babysitter die Fachleute sind, keine Extra-Bürokratie, alles in einer App
- Vision: Nicht nur Inklusion für Kinder, sondern Eltern zurück ins Leben
- Ehrlicher Zusatz: "Für die staatliche Anerkennung brauchen wir noch Zeit. Aber wir fangen jetzt an."
- Heart-Deco + warme Farben

**Features umformulieren:**
- Weg von Versicherungs-Sprache, hin zu menschlichen Benefits
- "Diagnose-Matching" → "Fachkräfte die dein Kind verstehen"
- "Abrechnungs-Service" → "Bürokratie? Erledigt die App."
- Feature-Icons bekommen große runde Pastel-Kreise (wie Dashboard-Icons, 72px)
- Cards werden `rounded-3xl`

**Social Proof menschlicher:**
- Statt "Registrierte Fachkräfte" → "Fachkräfte mit Herz"
- Stats bekommen bunte runde Icon-Kreise darüber

**CTA-Sektion wärmer:**
- "Bereit loszulegen?" → "Bereit für euren freien Abend?"

### 2. FeatureCard aufhübschen (`src/components/FeatureCard.tsx`)
- Icon-Container wird 72px runder Kreis mit Pastel-Gradient (wie Dashboard)
- Card bekommt `rounded-3xl`
- Weichere Hover-Animation

### 3. Date-Night-Widget im Dashboard (`src/pages/Dashboard.tsx`)
- Neues Element zwischen Greeting und Kinder-Cards
- Prüft ob ein Termin in den nächsten 14 Tagen ansteht
- Wenn ja: "Euer nächster freier Abend: [Datum] - Vorfreude!" mit Herz-Icon
- Wenn nein: "Ideen für eure nächste Date-Night?" mit 3 rotierenden Vorschlägen (Restaurant, Kino, Spaziergang) und Link zur Sitter-Suche
- Warmer Gradient-Hintergrund (rose/amber), `rounded-3xl`

### 4. Navbar & Footer anpassen
- **Navbar**: "SpezialSitter" → "Inklusions-Match" (oder beibehalten?), Logo-Icon von Shield zu Heart
- **Footer**: Gleiche Namensänderung, wärmerer Beschreibungstext

### Kein Änderungsbedarf
- Dashboard-Icons bleiben wie sie sind (gefallen dir)
- Billing-Assistant, Buchungen, Termine bleiben unverändert
- Onboarding-Flow bleibt wie er ist

### Dateien die geändert werden
| Datei | Änderung |
|---|---|
| `src/pages/Index.tsx` | Kompletter Umbau: Gründer-Story, wärmere Texte, Pastel-Icons |
| `src/components/FeatureCard.tsx` | Große runde Pastel-Icon-Kreise, rounded-3xl |
| `src/pages/Dashboard.tsx` | Date-Night-Widget hinzufügen |
| `src/components/Navbar.tsx` | Heart statt Shield, ggf. Namensupdate |
| `src/components/Footer.tsx` | Wärmerer Text, Namensupdate |

