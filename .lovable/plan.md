
# Fixplan: Dashboard + Abrechnungsassistent ohne Refresh

## Wahrscheinliche Ursache
Der Fehler sitzt sehr wahrscheinlich nicht primär im Dashboard oder im Assistenten selbst, sondern in `src/hooks/useAuth.tsx`:

- `loading` wird dort bereits auf `false` gesetzt, bevor `roles` und `profile` sicher geladen sind.
- Dadurch rendern `Dashboard.tsx` und `BillingAssistant.tsx` kurzzeitig mit `user` vorhanden, aber noch unvollständigen Auth-Daten.
- Beide Seiten haben Logik wie:
  - Dashboard lädt Budget nur wenn `roles.includes("eltern") && profile`
  - BillingAssistant entscheidet Rendering/Navigation ebenfalls über `roles`
- Ergebnis: einzelne Bereiche erscheinen erst nach einem späteren Re-Render oder nach Refresh.

Die Netzwerkdaten bestätigen das:
- Rollen, Profil, Buchungen und Archiv werden korrekt geladen.
- Es ist also sehr wahrscheinlich ein Initialisierungs-/Render-Race und kein Datenbankproblem.

## Umsetzung

### 1. Auth-Hook stabilisieren
Datei: `src/hooks/useAuth.tsx`

Ich würde den Hook so umbauen, dass `loading` erst dann `false` wird, wenn:
- Session geprüft ist
- und bei eingeloggtem User auch `roles` + `profile` fertig geladen wurden

Konkret:
- `fetchUserData` soll die geladenen Daten zurückgeben und nicht nur nebenbei State setzen
- `getSession()` und `onAuthStateChange()` sollen denselben klaren Ablauf nutzen:
  1. Session/User setzen
  2. falls User existiert: Rollen + Profil laden
  3. danach erst `loading = false`
- bei Logout weiterhin `roles=[]` und `profile=null`

Damit bekommen Dashboard und Abrechnungsassistent von Anfang an einen vollständigen Auth-Zustand.

### 2. BillingAssistant robuster gegen Zwischenzustände machen
Datei: `src/pages/BillingAssistant.tsx`

Zusätzlich zur Auth-Korrektur würde ich die Parent-Ansicht noch absichern:
- `fetchData()` nur starten, wenn Auth wirklich bereit ist
- bei Eltern-Ansicht nicht rendern, solange `authLoading` noch läuft oder `profile/roles` noch nicht bereit sind
- keine Navigation auf `/` auslösen, solange Rollen noch nicht final bestimmt sind

Ziel:
- Budget, Buchungen, Archiv und CTA sofort beim ersten Öffnen sichtbar
- kein “erst Buchungen/Archiv, nach Refresh Budget”-Verhalten mehr

### 3. Dashboard ebenfalls an finalen Auth-State koppeln
Datei: `src/pages/Dashboard.tsx`

Das Dashboard ist schon nah dran, aber ich würde die Ausführung an denselben stabilen Auth-State koppeln:
- Budgetfetch erst nach vollständig geladenem Profil/Rollen
- keinen Zwischenrender mit halbfertigen Daten zulassen
- optional defensive Defaults beibehalten, aber nicht als Hauptlösung

## Warum das sehr wahrscheinlich der richtige Fix ist
- Die Requests für `profiles`, `user_roles`, `bookings`, `billing_history` kommen erfolgreich zurück.
- Der Fehler ist zeitlich/initial bedingt (“erst nach Refresh”).
- Genau dieses Muster passt zu einem Auth-Initialisierungs-Race zwischen Session und nachgeladenen User-Metadaten.

## Dateien
- `src/hooks/useAuth.tsx` — Hauptfix
- `src/pages/BillingAssistant.tsx` — Absicherung gegen Zwischenzustände
- `src/pages/Dashboard.tsx` — saubere Kopplung an finalen Auth-State

## Erwartetes Ergebnis nach Fix
Beim ersten Öffnen ohne Refresh sollen sofort gleichzeitig sichtbar sein:
- Jahresbudget
- Einsatz abrechnen
- Buchungen
- Archiv

## Technische Details
```text
Heute:
Auth loading=false
→ Komponenten rendern
→ roles/profile evtl. noch leer
→ Teile der UI fehlen
→ später/erst nach Refresh korrekt

Nach Fix:
Session prüfen
→ roles/profile vollständig laden
→ erst dann loading=false
→ Komponenten rendern vollständig
```
