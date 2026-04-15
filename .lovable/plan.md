

# Profilbild-Upload & Verified-Badge im SitterProfile

## Änderungen

### 1. Profilbild klickbar zum Ändern (`SitterProfile.tsx`)
- Avatar-Bereich wird klickbar: Klick öffnet einen versteckten `<input type="file">` für Bild-Upload
- Hover-Overlay mit Kamera/Pen-Icon und Text "Foto ändern" über dem Avatar (halbtransparenter Overlay)
- Upload-Logik: Bild wird in den `avatars`-Bucket hochgeladen, `avatar_url` auf dem Profil aktualisiert, State refreshed
- Ladeindikator während Upload (Spinner über dem Avatar)

### 2. Verified-Badge am Profilbild
- Import von `VerifiedBadge` Komponente
- Badge wird absolut positioniert unten-rechts am Avatar-Circle angezeigt (wie bei Social-Media-Profilen)
- Zeigt sich nur wenn `sitterProfile?.is_verified === true`
- Nutzt die bestehende `VerifiedBadge`-Komponente mit Tooltip

### Betroffene Datei

| Datei | Änderung |
|---|---|
| `src/pages/SitterProfile.tsx` | Avatar klickbar mit Upload + VerifiedBadge overlay |

Keine DB-Änderungen nötig — `avatars`-Bucket existiert bereits (public), `avatar_url` auf `profiles` existiert.

