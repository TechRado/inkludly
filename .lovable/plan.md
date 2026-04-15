

# Verfügbarkeits-Popup & Block-Design Fix

## Probleme
1. **Farbe**: Blöcke nutzen `bg-primary` (Blau #4A7FB5) statt Grün
2. **Größe**: `aspect-square` + `max-w-[36px]` erzeugt ungleichmäßige Größen je nach Spaltenbreite
3. **UX**: "Jetzt anfragen" scrollt nur nach unten — nicht intuitiv

## Lösung

### 1. TimeSlotGrid — Grüne Blöcke, feste Größe
- Ausgewählte Blöcke: `bg-emerald-500 border-emerald-500 text-white` statt `bg-primary`
- Hover bei klickbaren Blöcken: `hover:ring-emerald-400`
- Feste Größe `w-9 h-9` (36×36px) statt `aspect-square max-w-[36px]` für konsistente Darstellung

### 2. "Jetzt anfragen" → Verfügbarkeits-Popup
- Klick auf "Jetzt anfragen" öffnet ein **Dialog/Sheet** mit dem Verfügbarkeitsraster
- Kein Scroll mehr, stattdessen ein Modal mit:
  - Titel "Verfügbarkeit"
  - Hinweistext "Tippe auf einen grünen Block"
  - Das TimeSlotGrid (klickbar)
- Klick auf grünen Block im Popup → öffnet SlotBookingDialog (wie bisher)
- Der Verfügbarkeits-Abschnitt im Profil bleibt als read-only Übersicht bestehen (ohne Interaktion), das Popup ist der primäre Buchungsweg

### 3. Betroffene Dateien

| Datei | Änderung |
|---|---|
| `src/components/TimeSlotGrid.tsx` | Grün statt Blau, feste Block-Größe |
| `src/pages/SitterDetail.tsx` | "Jetzt anfragen" öffnet Verfügbarkeits-Dialog statt zu scrollen |

