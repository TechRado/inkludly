

## Plan: Abmelden-Button zum Sitter-Profil hinzufugen

### Problem
Das Sitter-Profil (`SitterProfile.tsx`) hat keinen Logout-Button. Nur das Eltern-Profil hat einen.

### Losung

**Datei:** `src/pages/SitterProfile.tsx`

- `signOut` aus `useAuth()` destrukturieren (falls nicht bereits vorhanden)
- `LogOut` Icon aus lucide-react importieren
- Vor dem schliessenden `</AppShell>` einen Abmelden-Button einfugen, identisch zum Eltern-Profil:

```tsx
<Button variant="ghost" onClick={signOut} className="w-full rounded-2xl text-muted-foreground hover:text-destructive mt-4">
  <LogOut className="w-4 h-4 mr-2" /> Abmelden
</Button>
```

### Keine Datenbank-Anderungen notig

