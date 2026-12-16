# Einspiel-Notiz verify-certificate

Gemergt heißt noch nicht live. Publish allein reicht nicht.

Lovable-Doku, Abschnitt „Backend files in your commits“: <https://docs.lovable.dev/integrations/git-sync-overview#backend-files-in-your-commits>

> Lovable does not deploy a changed Edge Function or run a new migration file when your commits sync.
>
> Edge Functions: after the commit syncs, ask Lovable in the project chat to deploy the function, then check it under More → Database → Manage → Edge functions.

Sync deployed die Function aus `supabase/functions/verify-certificate` nicht. Publish aktualisiert die Live-Website mit allem, was zu dem Zeitpunkt auf `main` liegt, und deployed die Function ebenfalls nicht. Nach dem Sync im Lovable-Projektchat deployen lassen und unter More → Database → Manage → Edge functions prüfen. Wortlaut und Reihenfolge: [GO-LIVE-2026-12.md](GO-LIVE-2026-12.md).

GitHub-CI deployed sie bei diesem Stand nicht mit: `functions-deploy` überspringt einen Commit, der gleichzeitig `supabase/migrations` ändert, und `supabase db push` läuft in keinem Workflow. [#21](https://github.com/TechRado/inkludly/pull/21) würde einen Deploy nur erlauben, wenn die Versionsnummern in `supabase_migrations.schema_migrations` stehen. Das ist nicht der Weg für dieses Go-live.

Technischer Ersatz, nicht der Weg in der Anleitung für Alex. Zugangsdaten nicht ins Repo:

```bash
supabase functions deploy verify-certificate --project-ref luqwzcyhaevpvvxjggpf
```

Reihenfolge zur Migration `20261216000200`: die Migration darf zuerst live sein. Ihr Trigger blockt die bisherige Function, falls die noch `is_verified` oder `ai_pre_verified` schreibt. Die neue Function muss trotzdem deployed werden, sonst bleibt der alte Ablauf liegen und scheitert nur am Trigger. Danach Publish, in derselben ruhigen Stunde. Das alte Frontend schickt `document_id` schon mit (`SitterProfile.tsx` vor [#9](https://github.com/TechRado/inkludly/pull/9), Zeilen 400–407, zusammen mit `file_path`). Der Function-Deploy vor dem Publish ist deshalb unkritisch. Gefährlich ist nur Publish vor dem Deploy: das neue Frontend schickt nur `document_id`, die alte Function verlangt zusätzlich `file_path` und `sitter_profile_id` und antwortet sonst 400. Das Frontend allein, ohne angewendete Migration und ohne neue Function, schließt die Lücke nicht.

Die neue Function liest das Dokument mit dem JWT des Aufrufers, nimmt `file_path` nur aus der eigenen Zeile, schickt Führungszeugnisse nicht an die KI und setzt keine Verifizierung. Ein zweiter Aufruf derselben `document_id` wiederholt die KI nicht.

Rückweg Website und Function: in Lovable History öffnen (obere Leiste, oder Menü neben dem Chat, Project → History) und auf eine Fassung vor diesem Publish **Revert**. Das setzt den Code zurück und deployed die Edge Functions dieser Fassung neu. Die Datenbank rollt das nicht zurück. Technisch ohne Lovable: die vorherige Function erneut deployen (Commit vor diesem Stand, gleicher Befehl). Solange die Trigger aus `20261216000200` liegen, kann auch die alte Function niemanden verifizieren. Daten zurückholen zuerst über [`supabase/rollbacks/20261216000200_rollback.sql`](../../supabase/rollbacks/20261216000200_rollback.sql), erst danach den Rollback von `20261216000100`. Der zweite Rollback stellt die unsicheren Policies wieder her. Siehe [20261216000200](20261216000200.md) und [GO-LIVE-ALEX.md](GO-LIVE-ALEX.md).
