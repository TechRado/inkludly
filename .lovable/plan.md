

## Plan: Empathische Budget-Booster Texte

### Ziel
Wizard und Dashboard-Karte sprachlich überarbeiten — von technisch zu empathisch ("Sendung mit der Maus" + Insider-Humor für pflegende Eltern). Berechnungslogik bleibt unverändert.

### Änderungen

**1. `src/components/WelcomeWizard.tsx` — Texte überarbeiten**

| Step | Neue Frage |
|---|---|
| 1 | "Welchen Pflegegrad hat dein Kind?" |
| 2 | "Nutzt du die 125 € monatlich schon (z.B. für Putzhilfe)? Falls nicht: Da liegen 1.500 € im Jahr für dich rum!" |
| 3 | "Hast du die Verhinderungspflege für dieses Jahr schon beantragt oder fest für euren 'Urlaub' verplant? 😉" |
| 4 | "Wusstest du, dass wir 887 € aus dem 'Heim-Topf' einfach zu deinem Sitter-Budget 'beamen' können?" |
| 5 | (Pflegedienst — bleibt wie ist, leicht aufgelockert) |
| 6 | (Smart-Trade — wird zur Voucher-Analogie) |
| 7 | "Arbeitest du weniger als 30 Stunden? Dann lass die Kasse gefälligst deine Rente mitbezahlen!" |

**Celebration-Texte:**
- Rente: "Bäm! Deine Rente wird mitbezahlt! Eine Sorge weniger für später. ✨"
- Booster: "Schatzkiste geöffnet! Wir haben [X] € monatlich für Sitter 'gerettet'. 🔓"
- 887€ Hack: "System gedribbelt! Dein Sitter-Budget ist gerade massiv gewachsen. 🚀"
- Entlastung: "1.500 € pro Jahr gesichert! Das war einfach, oder?"

**2. `src/components/BudgetBoosterCard.tsx` — Smart-Trade als Voucher-Analogie**

Aktueller Slider-Bereich wird umbenannt:
- Titel: **"Der Sitter-Hebel (Dein Geld-Tausch)"**
- Analogie-Text (immer sichtbar, nicht nur bei Slider > 0):
  > "Stell dir vor, du tauschst 100 € gegen einen 250 € Gutschein für einen Babysitter. Du hast zwar 100 € weniger Pflegegeld auf dem Konto, aber Hilfe im Wert von 250 €. Mega-Deal für deine Entlastung!"
- Dynamischer Value-Gain Badge: "Dein Gewinn durch diesen Tausch: **+[X] € an Hilfe**"

Drei-Säulen-Dialog (`PillarInfo`) Texte ersetzen:
- Säule 1: "**Dein Taschengeld** — Von der Kasse. Miete, Essen, Windeln — dafür ist es da."
- Säule 2: "**Dein Pausengeld** — Sitter-Budget. Berührt dein Bargeld nicht (solange der Sitter weniger als 8 Std. am Stück bleibt!)."
- Säule 3: "**Ungenutztes Gold** — Wir holen Geld vom Pflegedienst zurück, das du sonst einfach verschenken würdest."

### Was NICHT geändert wird
- Berechnungslogik in `careBudgets2026.ts` (Werte stimmen bereits)
- DB-Schema, Routing, Komponenten-Struktur
- Keine neue `BudgetExplainer.tsx` Datei — die Drei-Säulen sind schon im `HelpCircle`-Dialog der `BudgetBoosterCard` integriert (Progressive Disclosure: Icon → Dialog)

### Betroffene Dateien
| Datei | Aktion |
|---|---|
| `src/components/WelcomeWizard.tsx` | Fragen + Celebration-Texte umschreiben |
| `src/components/BudgetBoosterCard.tsx` | Smart-Trade als Voucher-Analogie, Drei-Säulen-Texte |

