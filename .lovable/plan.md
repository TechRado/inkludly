

## Plan: Digitale Unterschrift vom Eltern-Profil ins Abrechnungstool verschieben

### Uebersicht
Die Unterschriften-Sektion wird aus `ElternProfile.tsx` entfernt und als neue Section in `BillingAssistant.tsx` eingefuegt — direkt nach "Kind & Stammdaten" und vor "Einsaetze".

### Aenderungen

**1. `src/pages/BillingAssistant.tsx`**
- `SignaturePad` importieren
- Neue Section "Digitale Unterschrift" (mit Pen-Icon, indigo) nach der Stammdaten-Section einfuegen
- Zeigt gespeicherte Unterschrift als Vorschau oder das SignaturePad zum Zeichnen
- Speichert via `supabase.from("profiles").update({ signature_data })` wie bisher
- Profile-State muss `signature_data` enthalten (wird bereits geladen)

**2. `src/pages/ElternProfile.tsx`**
- Die gesamte "Digitale Unterschrift"-Section (Zeilen 368-398) entfernen
- Den `Pen`-Icon-Import und `SignaturePad`-Import entfernen, falls nur dort genutzt

### Keine DB-Aenderungen noetig
Die `signature_data`-Spalte existiert bereits in `profiles`.

