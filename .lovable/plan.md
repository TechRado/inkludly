

# TimeSlotGrid — Optik & Hinweis-Text

## Änderungen

### 1. Zeitslot-Labels zentrieren (`TimeSlotGrid.tsx`)
- Die linke `<td>` mit den Slot-Labels (Vormittags, Nachmittags, Abends) bekommt `text-center` und `align-middle` statt linksbündig
- Label und Zeitangabe werden untereinander dargestellt (Label oben, Zeit darunter in kleiner Schrift) — wie im Screenshot
- Zeitangaben anpassen: "07:00 - 12:00", "12:00 - 17:00", "17:00 - 23:00" (wie im Bild)

### 2. Hinweis-Text hinzufügen
- Unter dem Grid wird ein kleiner Hinweis in `text-xs text-muted-foreground` angezeigt:
  *"Die genauen Uhrzeiten werden individuell zwischen Sitter und Eltern abgesprochen."*
- Wird sowohl im Sitter-Profil (Bearbeitungsmodus) als auch in der Read-Only-Ansicht angezeigt

### Betroffene Datei
| Datei | Änderung |
|---|---|
| `src/components/TimeSlotGrid.tsx` | Labels zentriert + untereinander, Hinweis-Text unter Grid |

