# RLS-Übersicht inkludly

Stand: 17.12.2026.
Quelle: nur Migrationen in `supabase/migrations` bis `20261216001400_nachweis_haken.sql` (102 Dateien).
Das ist keine Live-Prüfung. Der Live-Stand kann abweichen. Lovable kann die Datenbank direkt ändern.
Diese Datei enthält keine Fixes und kein SQL zum Ausführen.

## Wie die Rollen in Policies abgefragt werden

- admin: `public.is_admin(auth.uid())`. Das ruft `public.has_role(uid, 'admin')` auf und liest `public.user_roles`.
- eltern: Die Rolle "eltern" wird in keiner Policy geprüft. "Eltern" heißt in den Policies: `auth.uid() = parent_id`.
- fachkraft: Die Rolle "fachkraft" wird in keiner Policy geprüft. "Sitter" heißt: `sitter_profile_id = get_own_sitter_profile_id(auth.uid())`. Das ist die Person, der ein Eintrag in `sitter_profiles` gehört.
- anonym: Policies ohne `TO` gelten auch für `anon`. Mit `auth.uid()` = NULL greifen nur Policies wie `USING (true)`.
- Rollen vergibt nur der Signup-Trigger `handle_new_user` (eltern oder fachkraft aus den Anmeldedaten) oder `service_role`. INSERT und UPDATE auf `user_roles` sind für `anon` und `authenticated` entzogen (`20261216000300_signup_role_whitelist.sql`).
- Die Migrationen geben Tabellenrechte meist nicht ausdrücklich. Es gelten dann die Supabase-Standardrechte (alles für `anon` und `authenticated`). RLS ist dann die einzige Sperre.

## Tabellen im Schema public (43) und storage.objects

Schreibweise: "eigene" heißt eigene Zeilen. "eigene Kinder" heißt Zeilen zu Kindern mit `parent_id = auth.uid()`. "alle" heißt alle Zeilen.

| Tabelle | RLS | Lesen (anonym / eltern / fachkraft / admin) | Schreiben (insert / update / delete) | Anmerkung |
|---|---|---|---|---|
| profiles | an | nein / eigene und alle Sitter-Profile / eigene und alle Sitter-Profile / alle | insert: eigene. update: eigene, admin alle. delete: admin | Tabellenrecht SELECT für anon entzogen. authenticated liest nur freigegebene Spalten (20260629182610). Volle Zeile über get_my_profile, get_profile_for_admin, list_profiles_for_admin. Adminfelder per Trigger protect_profile_admin_columns gesperrt. |
| profiles_private | an | nein / eigene / eigene / alle | insert: eigene (nur user_id geprüft). update: eigene, admin. delete: admin | IBAN, RV-Nummer, Adresse. Siehe Lücke 5. |
| user_roles | an | nein / eigene / eigene / alle | insert, update: nein (Rechte entzogen, nur Signup-Trigger und service_role). delete: admin | Zwei gleiche Delete-Policies für admin. |
| children | an | nein / eigene / nein / alle | insert: eigene. update: eigene, admin. delete: eigene | Gesundheitsdaten. Sitter sehen keine Kinder. |
| child_care_needs | an | nein / eigene Kinder / nein / alle | insert, delete: eigene Kinder. update: nein | Gesundheitsdaten. |
| child_required_skills | an | nein / eigene Kinder / nein / nein | insert, delete: eigene Kinder. update: nein | |
| child_required_qualifications | an | nein / eigene Kinder / nein / nein | insert, delete: eigene Kinder. update: nein | |
| health_data_consents | an | nein / eigene / eigene / nein | insert, update: eigene. delete: nein | |
| sitter_profiles | an | alle (auch anonym) | insert: jede angemeldete Person für das eigene Profil. update: eigene, admin. delete: admin | Verifizierung, Highlight und Besitz per Trigger protect_sitter_profile_columns gesperrt. Siehe Lücke 6. |
| sitter_profiles_private | an | nein / eigene / eigene / alle | insert: eigene (nur user_id geprüft). update: eigene, admin. delete: nein | Steuer-ID, Adresse, Telefon, Geburtsdatum. Siehe Lücke 5. |
| sitter_documents | an | nein / nein / eigene / alle | insert: eigene, Status nicht validated. update: admin. delete: eigene | Status per Trigger geschützt. Löschen nach Sichtvermerk per Trigger gesperrt. |
| sitter_verifications | an | nein / nein / eigene / alle | insert, update: admin (Trigger). delete: nein | |
| sitter_profile_specializations | an | alle (auch anonym) | insert, delete: eigene. update: nein | |
| sitter_care_competencies | an | alle (auch anonym) | insert, update, delete: eigene | is_ai_verified nur admin oder Server (Trigger). |
| sitter_educations | an | alle (auch anonym) | insert, delete: eigene. update: nein | |
| sitter_special_skills | an | alle (auch anonym) | insert, delete: eigene. update: nein | |
| sitter_time_slots | an | alle (auch anonym) | insert, delete: eigene. update: nein | |
| availability_slots | an | alle (auch anonym) | insert, update, delete: eigene | |
| sitter_availability_slots | an | alle (auch anonym) | insert, update, delete: eigene | |
| ai_skill_suggestions | an | nein / nein / eigene / nein | insert, update, delete: eigene | Nur Vorschläge. Das Prüf-Flag schützt ein Trigger auf sitter_care_competencies. |
| sitter_profile_views | an | nein / nein / eigene / alle | insert: alle, auch anonym, außer für das eigene Profil. update, delete: nein | Siehe Lücke 7. |
| conversations | an | nein / eigene / eigene / nein | insert: wenn man selbst eine Partei ist. update, delete: nein | Siehe Lücke 2. Gesperrte Konten per Trigger blockiert. |
| messages | an | nein / eigene Gespräche / eigene Gespräche / nein | insert: als Absender im eigenen Gespräch. update: nur read_at, nur Empfänger. delete: nein | UPDATE-Recht auf Spalte read_at begrenzt (20260420200349). |
| notifications | an | nein / eigene / eigene / nein | insert: für sich und Partner über can_notify_user. update: eigene. delete: nein | Siehe Lücke 3. |
| bookings | an | nein / eigene / eigene / alle | insert: Eltern. update: Eltern und Sitter, Statusmaschine im Trigger enforce_booking_write. delete: nein | |
| reviews | an | alle (auch anonym) | insert: Eltern nach abgeschlossenem Einsatz. update: eigene. delete: nein | Siehe Lücke 9. |
| manual_trackings | an | nein / eigene / eigene / nein | insert: Eltern und Sitter. update: Eltern und Sitter ohne WITH CHECK. delete: nein | Siehe Lücke 1. |
| favorites | an | nein / eigene / eigene / nein | insert, delete: eigene. update: nein | |
| billing_history | an | nein / eigene / nein / alle | insert, update, delete: eigene | Altlast aus der Abrechnung. |
| billing_submissions | an | nein / eigene / nein / alle | insert, delete: eigene. update: nein | Altlast. |
| billing_cancellations | an | nein / eigene / eigene / nein | insert, delete: Eltern. update: nein | Altlast. |
| confirmation_logs | an | nein / eigene / eigene / alle | insert: eigene. update: eigene, alle Spalten. delete: nein | Siehe Lücke 4. |
| audit_logs | an | nein / eigene / eigene / alle | insert: nur über log_audit_event. update, delete: nein | |
| feedback | an | nein / nein / nein / alle | insert: eigene. update: admin. delete: nein | |
| care_needs_catalog | an | alle (auch anonym) | nein | Katalog. |
| plz_geodata | an | alle (auch anonym) | nein | Geodaten. |
| beta_invites | an | nein / nein / nein / alle | admin: alles | SELECT für anon entzogen. validate_beta_code für anon. |
| beta_invite_redemptions | an | nein / eigene / eigene / alle | insert nur über redeem_beta_code | |
| verification_reset_backup_20261216 | an | nein / nein / nein / alle | nein (nur service_role) | |
| fuehrungszeugnis_sightings | an | nein / nein / nein / alle | insert: admin. update, delete: nein (Trigger) | Sitter sehen das Datum über sitter_verification_effective. |
| certificate_review_attempts | an | nein / nein / nein / nein | nein (nur service_role) | Keine Policies, Rechte entzogen. |
| sitter_nachweis_sightings | an | nein / nein / eigene / alle | insert: admin. update, delete: nein (Trigger) | |
| nachweis_retention_cutover | an | nein / nein / nein / nein | nein (nur service_role) | |
| storage.objects | an (Supabase) | sitter-documents: eigener Ordner, admin alle. billing-pdfs: eigener Ordner. avatars: Metadaten nur eigener Ordner | Upload, Änderung, Löschen nur im eigenen Ordner | Bucket avatars ist öffentlich (20260404083350). Admin-Löschen in sitter-documents entfernt (20261216000600). |

## Views und Funktionen, die Daten an Clients geben

| Objekt | Art | Wer darf aufrufen | Gibt heraus |
|---|---|---|---|
| sitter_verification_effective | View, security_invoker = false | anon, authenticated | Je Sitter: Führungszeugnis aktuell ja/nein, Punkte, Datum eingesehen |
| sitter_nachweise_public | View, security_invoker = false | authenticated | Je Sitter: Ausweis, Ausbildung, Praxisjahre je Bedarf, Datum |
| get_matching_sitters | SECURITY DEFINER | kein REVOKE, also alle inkl. anon | Name, Bio, Ort, PLZ, user_id, Avatar und Sitterdaten |
| sitter_nachweis_haken | SECURITY DEFINER | anon, authenticated | Haken und drei Daten je Sitter |
| sitter_fuehrungszeugnis_current, sitter_verification_ranking_points | SECURITY DEFINER | anon, authenticated | ja/nein, Punkte |
| validate_beta_code | SECURITY DEFINER | anon, authenticated | Code gültig ja/nein |
| redeem_beta_code | SECURITY DEFINER | authenticated | löst Code ein |
| get_my_profile | SECURITY DEFINER | authenticated | eigene volle Profilzeile |
| get_profile_for_admin, list_profiles_for_admin | SECURITY DEFINER | authenticated, prüft admin im Körper | volle Profilzeilen |
| log_audit_event | SECURITY DEFINER | authenticated | schreibt Audit-Eintrag mit eigener user_id |
| can_notify_user | SECURITY DEFINER | authenticated | ja/nein |
| has_role, is_admin | SECURITY DEFINER | kein REVOKE, also alle inkl. anon | ja/nein für beliebige user_id |
| get_profile_view_stats | SECURITY INVOKER | authenticated | Zählwerte, RLS gilt |
| get_sitter_billing_info, calculate_booking_price | entfernt | nicht mehr vorhanden (20261216000700) | |

Alle Trigger-Funktionen haben EXECUTE für PUBLIC, anon und authenticated entzogen oder sind nicht als RPC gedacht. Alle SECURITY DEFINER-Funktionen setzen search_path.

## Lücken und Auffälligkeiten

1. manual_trackings: Jede Seite kann die Bestätigung der anderen Seite setzen. Issue: #114.
   Beleg: `20260415082344_ba9f6d16-dde2-4e31-8577-ecbd15a3ed24.sql`, Policies "Parents can update own trackings" und "Sitters can update own trackings". Beide haben nur USING, kein WITH CHECK. Es gibt keinen Trigger auf der Tabelle.
   Ein Sitter kann so parent_confirmed_at, status, Datum und Zeiten ändern. Eltern können sitter_confirmed_at setzen.
   Dazu: "Sitters can insert trackings" prüft parent_id nicht. Ein Sitter kann Einträge bei beliebigen Eltern anlegen, wenn er deren user_id kennt.
   Risiko: Nachweise über Einsätze sind fälschbar. Fremde Einträge tauchen bei Eltern auf.

2. conversations: Gespräche mit jeder beliebigen Person. Issue: #115.
   Beleg: `20260404070512_e67f0a79-3f6e-498d-9423-48f103c856a7.sql`, Policy "Users can create conversations". Sie prüft nur, dass man selbst parent_id oder sitter_user_id ist.
   Es wird nicht geprüft, dass die Gegenseite Sitter oder Eltern ist. Eine Person kann sich selbst als sitter_user_id eintragen, ohne Sitterprofil.
   Risiko: Kontakt zu Eltern ohne echte Sitterrolle. Das Gespräch macht die Person außerdem zum "Partner" für Lücke 3.

3. notifications: Partner können freien Text und freien Link senden. Issue: #116.
   Beleg: `20260513150255_2590a2dc-03a3-4f3c-9879-b8248008e200.sql`, Policy "Users can insert notifications for themselves or partners" mit `can_notify_user(user_id)`. Spalten title, body und link sind frei.
   Partner ist, wer ein Gespräch oder eine Buchung mit der Person hat. Ein Gespräch kann jede angemeldete Person anlegen (Lücke 2). Sitter-user_ids gibt get_matching_sitters heraus.
   Risiko: Phishing-Links in der eigenen Benachrichtigung der App.

4. confirmation_logs: Bestätigungen sind nachträglich änderbar. Issue: #117.
   Beleg: `20260418154152_adb06592-a911-48b1-8ad7-3507d0d9e602.sql`, Policy "Users can update own confirmation pdf path". Die Policy erlaubt UPDATE auf alle Spalten. Es gibt kein Spaltenrecht und keinen Trigger.
   Nutzer können full_name, document_type und confirmed_at ihrer Bestätigung ändern.
   Risiko: Das Protokoll taugt nicht mehr als Nachweis.

5. profiles_private und sitter_profiles_private: Insert prüft nur user_id. Issue: #118.
   Beleg: `20260513151427_a0a6ceaf-f06d-46d8-b22a-e363db11f418.sql`, Policies "Owner can insert own private profile" und "Owner can insert own sitter private". Geprüft wird nur `auth.uid() = user_id`. Nicht geprüft wird, ob profile_id oder sitter_profile_id der Person gehört.
   Eine Person kann eine Zeile mit der ID eines fremden Profils anlegen, wenn dort noch keine Zeile existiert. Die echte Person kann dann keine eigene Zeile mehr anlegen (Primärschlüssel belegt).
   Risiko: Admins sehen falsche Steuer-ID, Adresse oder IBAN zu einem fremden Profil. Die echte Person wird blockiert.

6. Rollen eltern und fachkraft werden nicht geprüft. Issue: #119.
   Beleg: `20260403161252_c5a7d6b5-fe12-480a-a121-36a991d8e643.sql`, Policy "Sitters can insert own profile". Der Trigger protect_sitter_profile_columns (`20261216000100_protect_verification_profiles_bookings.sql`) prüft nur den Profilbesitz. Keine Policy nutzt has_role mit 'eltern' oder 'fachkraft'.
   Ein Elternkonto kann ein Sitterprofil anlegen. Es ist dann für alle Angemeldeten als Sitter sichtbar ("Authenticated users can view sitter profiles") und erscheint in get_matching_sitters. Ein Sitterkonto kann Kinder und Buchungen anlegen.
   Risiko: Die Rolle aus der Anmeldung hat für Daten keine Wirkung. Wer Sitter ist, entscheidet allein ein Eintrag in sitter_profiles.

7. sitter_profile_views: Zähler ist fälschbar, Besucher sind erkennbar. Issue: #120.
   Beleg: `20260429162313_7cb12ee5-8a6d-443d-8da0-d65a8ff52a20.sql`, Policy "Anyone can insert profile views except own" (auch anonym, gewollt). viewer_user_id wird nicht gegen auth.uid() geprüft. Policy "Sitters can view own profile views" gibt dem Sitter die ganze Zeile mit viewer_user_id.
   Risiko: Fremde user_ids lassen sich eintragen und der Zähler lässt sich fluten. Sitter sehen, welche Konten ihr Profil angesehen haben.

8. has_role und is_admin sind für anon aufrufbar. Issue: #121.
   Beleg: `20260403161252_c5a7d6b5-fe12-480a-a121-36a991d8e643.sql` legt beide als SECURITY DEFINER an. Keine spätere Migration entzieht EXECUTE.
   Jede Person ohne Login kann für eine user_id prüfen, ob sie admin ist. user_ids der Sitter gibt get_matching_sitters heraus.
   Risiko: Admin-Konten sind gezielt auffindbar. Geringes Risiko.

9. reviews: parent_id und Kommentar für alle lesbar. Issue: #122.
   Beleg: `20260404142809_c59c3b1a-16e0-4d95-978e-4420015eb37a.sql`, Policy "Reviews are publicly viewable" mit `USING (true)` ohne TO, also auch für anon.
   Lesbar sind parent_id, booking_id und comment.
   Risiko: Man sieht, welches Elternkonto welchen Sitter gebucht hat. Freitext kann Angaben zum Kind enthalten (Gesundheitsdaten).

## Unklar, bitte live prüfen

1. get_matching_sitters ist ohne REVOKE angelegt (`20261216001100_matching_special_skills.sql`). Damit ist die Suche auch ohne Login aufrufbar. Sie gibt Name, PLZ, Ort, Bio und user_id der Sitter heraus. Ob das für die öffentliche Suche gewollt ist, ist offen. Die user_id braucht die öffentliche Seite vermutlich nicht. Eigenes Issue: #97.
2. Bucket avatars ist öffentlich (`20260404083350_6570d145-692a-431e-bfb1-4d3d0e737e99.sql`). Dateien sind über die öffentliche URL für alle abrufbar. children hat eine Spalte avatar_url. Bitte prüfen, ob Kinderfotos in diesem Bucket liegen.
3. validate_beta_code ist für anon freigegeben (`20260606192404_b1cd11e1-3d27-4da6-aa80-93f88156e450.sql`). Codes haben die Form BETA- plus 5 Hex-Zeichen. Ohne Begrenzung sind sie durchprobierbar. Bitte prüfen, ob noch aktive Codes existieren.
4. sitter_nachweise_public ist für alle Angemeldeten lesbar, mit Praxisjahren je Bedarf (`20261216001200_nachweis_sightings.sql`). Die Migration verweist für "wer sieht was" auf #78 und #79.
5. get_own_sitter_profile_id läuft seit `20260513150607_c193b89d-5a70-4a17-b005-8d4cbcdacf2e.sql` als SECURITY INVOKER und liest profiles. anon hat seit `20260629182610_e00319fa-7930-42c7-b881-85536b420d5e.sql` kein SELECT mehr auf profiles. Policies, die diese Funktion für anon auswerten (zum Beispiel der anonyme Insert in sitter_profile_views), können mit "permission denied" abbrechen statt leer zu bleiben.
6. Tabellenrechte: Die meisten Tabellen bekommen in den Migrationen kein ausdrückliches GRANT. Diese Übersicht nimmt die Supabase-Standardrechte an. Live kann das anders sein.
7. Lovable schreibt direkt auf die Live-Datenbank. Policies, die dort von Hand angelegt oder gelöscht wurden, sind hier nicht sichtbar. Ein Abgleich mit `pg_policies` und den Rechten live fehlt.
