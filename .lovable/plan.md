
# Vollständige Profildaten für Antragserstellung (§ 39 SGB XI)

## Ziel
Eltern und Sitter pflegen Adresse + Nachname einmal im Profil. Beim Erstellen jeder Abrechnung / Antrags ziehen wir die Daten automatisch — kein erneutes Abtippen, keine fehlenden Felder. Sensible personenbezogene Daten (Adresse, Telefon, Geburtsdatum, Steuer-ID, Email) werden im Storage verschlüsselt.

---

## Schritt 1 – DB-Migration: Nachname

`profiles` bekommt eine separate `last_name`-Spalte (TEXT, nullable). `full_name` bleibt für Anzeige/Backwards-Compat. Beim ersten Speichern wird `full_name = first_name + " " + last_name` automatisch zusammengesetzt; falls `last_name` leer und `full_name` vorhanden, wird beim Profil-Load der letzte Token als Default vorgeschlagen.

(Sitter-Nachname läuft über dieselbe `profiles.last_name`, weil Sitter ebenfalls einen Eintrag in `profiles` haben.)

## Schritt 2 – Eltern-Profil-UI (`src/pages/ElternProfile.tsx`)

Neuer Abschnitt **„Adresse & Kontakt für Pflegekassen-Antrag"** (eingeklappt unter dem bestehenden Profil-Block):

- Vorname (aus `full_name` ableiten / editierbar)
- Nachname (neues Feld `profiles.last_name`) — Pflicht
- Straße + Hausnummer (`profiles_private.street` / `house_number`) — Pflicht
- PLZ + Ort (`profiles.postal_code` / `city`, vorhanden) — Pflicht
- Hinweisbanner: „Diese Daten werden für jeden Verhinderungspflege-Antrag automatisch eingefügt."
- Vollständigkeits-Score erweitert: +10 für Adresse, +10 für Nachname.

## Schritt 3 – Sitter-Profil-UI (`src/pages/SitterProfile.tsx`)

Neuer Abschnitt **„Daten für Pflegekassen-Abrechnung"**:

- Nachname (`profiles.last_name`) — Pflicht
- Straße + Hausnummer + PLZ + Ort (`sitter_profiles_private`) — Pflicht
- Geburtsdatum, Telefon, Email — Pflicht (Email aus Auth vorausgefüllt)
- Qualifikations-Kategorie (Dropdown) + Beschreibung (Textarea) — Pflicht
- Steuer-ID — optional (für Selbstständigen-Hinweis)
- Same Pattern wie ElternProfile: Hinweisbanner + Vollständigkeits-Indikator.

## Schritt 4 – Verschlüsselung neuer / bestehender sensibler Felder

Aktuell sind in `profiles_private` und `sitter_profiles_private` Klartext-Adressdaten. Wir ziehen sie auf das gleiche AES-GCM-Schema wie Kind-Gesundheitsdaten (`encryptField` / `decryptFields` über die `encrypt-field` Edge-Function — Pepper bleibt server-side, kein Client-Fallback).

Verschlüsselt werden:

| Tabelle | Felder |
|---|---|
| `profiles_private` | `street`, `house_number`, `iban` (bereits sensitiv, aktuell Klartext) |
| `sitter_profiles_private` | `street`, `house_number`, `phone`, `email`, `birth_date` (als ISO-String), `tax_id` |

Umsetzung:

1. **Lazy-Migration** analog `migrateChildEncryption`: neue Funktionen `migrateProfilePrivateEncryption(userId)` + `migrateSitterPrivateEncryption(userId)` werden beim Laden des jeweiligen Profils einmal still ausgeführt, prüfen `isEncrypted()` pro Feld und ver­schlüsseln nachträglich. Idempotent → kein Doppel-Encrypt.
2. **Save-Pfad**: in `saveProfilePrivate` / `saveSitterPrivate` werden alle sensiblen Felder vor dem Upsert per `encryptField(value, userId)` durchgeschickt.
3. **Load-Pfad**: in `loadProfilePrivate` / `loadSitterPrivate` werden sie per `decryptFields(...)` (Batch, ein Round-Trip) entschlüsselt, bevor das Objekt zurückgegeben wird. Bei Edge-Function-Ausfall → Felder bleiben `🔒 Verschlüsselt`-Placeholder, Profil-UI zeigt Reload-Hinweis statt Klartext zu raten.
4. **PDF-Generator** (`generateSitterBillingPdf.ts`, `generateVerhinderungspflegeAntrag.ts`, `generatePensionApplication.ts`) bekommt die bereits entschlüsselten Werte vom `CreateBillingDialog`-Loader übergeben — keine neue Crypto-Logik im Generator selbst, Trennung Daten-Layer ↔ PDF-Layer bleibt sauber.

## Schritt 5 – Auto-Population im `CreateBillingDialog`

Loader-Logik (heute schon erweitert) zieht zusätzlich:

- Eltern: `full_name` + `last_name` getrennt, plus entschlüsselte Adresse
- Sitter: dito + Telefon/Email aus den verschlüsselten Feldern

Bestehende `validateBillingReadiness` (`src/lib/billingValidation.ts`) prüft die Pflichtfelder; fehlt etwas → Modal mit Deep-Link zum jeweiligen Profil-Abschnitt.

## Out of Scope (bewusst nicht jetzt)

- Visualisierungs-Migration auf Hash-Salts pro Feld (das aktuelle PBKDF2 reicht für unsere Schutzklasse).
- Verschlüsselung von `qualifications` / `bio` (öffentlich für Matching).
- Komplettes Auflösen von `full_name` in „first_name" Spalte — wir lösen es UI-seitig aus dem bestehenden Feld ab und schreiben beim Speichern beide Felder konsistent.

---

## Technische Reihenfolge

1. Migration `last_name` (Approval erforderlich)
2. `privateProfile.ts`: encrypt/decrypt-Wrapper in `load*` / `save*`, Lazy-Migration-Helper
3. ElternProfile + SitterProfile UI-Blöcke
4. `CreateBillingDialog` Loader minimal anpassen (nutzt bereits `loadSitterPrivate` / `loadProfilePrivate`)
5. Optional: Vollständigkeits-Score-Texte
