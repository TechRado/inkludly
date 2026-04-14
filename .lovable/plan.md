

# Ungelesene Nachrichten Badge im Tab-Bar

## Änderung

Einen roten Badge mit der Anzahl ungelesener Nachrichten auf dem "Nachrichten"-Tab in der Bottom-Navigation anzeigen.

### Umsetzung

**1. Neuer Hook `useUnreadCount.ts`**
- Abfrage: Alle `messages` wo `sender_id != user.id` UND `read_at IS NULL`, JOIN über `conversations` (wo user parent oder sitter ist)
- Realtime-Subscription auf `messages` INSERT-Events für Live-Updates
- Gibt `unreadCount: number` zurück

**2. AppShell.tsx anpassen**
- `useUnreadCount()` importieren und aufrufen
- Beim "Nachrichten"-Tab: roten Badge-Kreis mit Zahl anzeigen (z.B. `bg-red-500 text-white text-[10px] rounded-full min-w-[18px] h-[18px]`)
- Badge nur anzeigen wenn `unreadCount > 0`
- Position: oben-rechts am Icon

### Dateien
- `src/hooks/useUnreadCount.ts` — neuer Hook
- `src/components/AppShell.tsx` — Badge-Anzeige beim Nachrichten-Tab

