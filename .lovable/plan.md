

# Bug-Fix: Bio wird nicht gespeichert

## Problem
In `src/pages/SitterProfile.tsx` Zeile 296 wird das Profil mit `.eq("id", user.id)` gefiltert. `user.id` ist aber die Auth-User-ID, nicht die Profil-ID. Die `profiles`-Tabelle hat eine eigene `id`-Spalte und eine separate `user_id`-Spalte. Dadurch findet das UPDATE keine Zeile und die Bio (sowie Name, Stadt, PLZ) wird nie gespeichert.

## Fix
Eine Zeile in `src/pages/SitterProfile.tsx`:

**Zeile 296** andern von:
```typescript
.eq("id", user.id);
```
zu:
```typescript
.eq("user_id", user.id);
```

Keine weiteren Dateien betroffen.

