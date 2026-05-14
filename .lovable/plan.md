## Was fehlt aktuell im Leistungsnachweis-PDF?

Ich habe `src/lib/generateSitterBillingPdf.ts` und den Aufruf in `CreateBillingDialog.tsx` geprüft. Es fehlen zwei Bereiche, die Pflegekassen für die Erstattung nach **§ 39 SGB XI** regelmäßig verlangen:

### 1. Pflegekasse — nur Name, keine Postanschrift

Aktuell wird im Anschreiben (Seite 1) und Header (Seite 2) nur `data.healthInsurance` (z. B. „Techniker Krankenkasse") gerendert. Die **vollständige Postanschrift fehlt** — obwohl wir sie in `src/lib/insuranceContacts.ts` (`INSURANCE_CONTACTS`) bereits hinterlegt haben (Straße/Postfach + PLZ + Ort, teils E-Mail).

→ Folge: Ohne Anschrift wirkt das PDF wie ein Entwurf, nicht wie ein einreichungsfähiger Antrag.

### 2. Ersatzpflegeperson — wesentliche Pflichtangaben fehlen

Aktuell im PDF: **Name, Anschrift, Stundensatz**.
Pflegekassen verlangen für die Anerkennung der Verhinderungspflege § 39 SGB XI typischerweise zusätzlich:


| Feld                                                                                                          | Warum nötig                                        | Aktuell?                                                         |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------- |
| **Geburtsdatum**                                                                                              | Identitätsprüfung Ersatzperson                     | ❌ fehlt                                                          |
| **Verwandtschaftsverhältnis** zur pflegebedürftigen Person (oder „nicht verwandt / nicht im Haushalt lebend") | entscheidet, ob voller Erstattungssatz gilt        | ❌ fehlt                                                          |
| **Erwerbsmäßig / nicht erwerbsmäßig** geleistet                                                               | Steuerliche Einordnung der Kasse                   | ❌ fehlt (impliziert durch Stundensatz, aber nicht ausgesprochen) |
| **Steuer-ID** der Ersatzperson                                                                                | Manche Kassen fordern es bei erwerbsmäßiger Pflege | ❌ fehlt (in `sitter_profiles_private.tax_id` vorhanden)          |
| **Telefon / E-Mail** für Rückfragen der Kasse                                                                 | Optional, aber häufig verlangt                     | ❌ fehlt                                                          |


Schon in der DB vorhanden: `sitter_profiles_private.address`, `tax_id`. Geburtsdatum, Verwandtschaft, Telefon sind noch **nicht** modelliert.

---

## Vorgeschlagene Umsetzung (in 3 Schritten)

### Schritt 1 — Pflegekassen-Postanschrift ins PDF (schnell, kein DB-Change)

- `SitterBillingInput` um optionales `healthInsuranceAddress?: string` und `healthInsuranceEmail?: string` erweitern.
- In `CreateBillingDialog` per `findInsuranceContact(selectedChild.health_insurance)` Adresse + E-Mail aus `INSURANCE_CONTACTS` ziehen und übergeben.
- Im PDF (Seite 1 Empfänger-Block + Seite 2 Header) die mehrzeilige Anschrift unter dem Kassennamen rendern. Falls keine Adresse zuordenbar: bisheriges Verhalten (nur Name) als Fallback.

### Schritt 2 — Vorhandene Sitter-Daten ins PDF aufnehmen

- `SitterBillingInput.sitter` um `taxId?: string` und `phone?: string`/`email?: string` erweitern.
- In `CreateBillingDialog` aus `sitter_profiles_private` (`tax_id`) bzw. `profiles` (`full_name`) bzw. Auth-Email laden und mitgeben.
- Im PDF unter „Ersatzpflegeperson" als zusätzliche Zeilen rendern (nur wenn Wert vorhanden).
- Außerdem festen Satz ergänzen: **„Die Ersatzpflege wurde *erwerbsmäßig* erbracht (über die Plattform inkludly vermittelt)."** — das ist die korrekte Einordnung für unser Modell.

### Schritt 3 — Neue Felder erfassen (DB + UI)

Migration `sitter_profiles_private`:

- `birth_date date`
- `phone text`

Im Sitter-Profil-Onboarding (`SitterProfile.tsx`) zwei neue Felder ergänzen, mit Hinweis „wird auf Leistungsnachweis für die Pflegekasse gedruckt".

Verwandtschaftsverhältnis: pro **Kind × Sitter** unterschiedlich (z. B. Tante eines Kindes, fremd zu anderem). Saubere Lösung wäre ein Feld an der Buchung/Abrechnung. Pragmatisch zum Start: **Default „nicht verwandt, nicht im selben Haushalt lebend"** ins PDF drucken — das ist bei einem Marketplace fast immer korrekt. Optional später ein Eltern-Override im Abrechnungs-Dialog.

---

## Offene Fragen an dich

1. **Schritt 3 mitmachen?** Sollen wir Geburtsdatum + Telefon der Ersatzperson jetzt als Pflichtfelder im Sitter-Profil ergänzen, oder erstmal nur Schritte 1 + 2 ausliefern (mit „—" für fehlende Werte)?
2. **Verwandtschaft**: Reicht der Standardtext „nicht verwandt, nicht im Haushalt lebend" für den Start, oder willst du sofort das Eltern-Override im Dialog?
3. **E-Mail der Kasse** im PDF anzeigen (zusätzlich zur Postadresse) — ja oder nur Postanschrift?

Sag mir kurz Bescheid, dann setze ich um.

&nbsp;

schritt 3 mitmachen. email mit anzeigen. verwandschaft muss klar sein ob vorhanden oder nicht

&nbsp;