

# SitterCard: Ausbildungs-Badges ohne Icons

## Änderung

In `src/components/SitterCard.tsx`, Zeile 115-117: Das `🎓` Emoji aus den Ausbildungs-Badges entfernen. Die Badges zeigen dann nur noch den reinen Text wie "Integrationshelfer" oder "Sonderpädagoge".

```
// Vorher
🎓 {edu.label}

// Nachher
{edu.label}
```

Auch den Trust-Score Badge (Zeile 73-75): das `Shield`-Icon entfernen, nur die Zahl zeigen. Den `Shield`-Import aus Zeile 4 entfernen.

