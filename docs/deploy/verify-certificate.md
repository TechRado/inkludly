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

Reihenfolge zur Migration `20261216000200`: die Migration darf zuerst live sein. Ihr Trigger blockt die bisherige Function, falls die noch `is_verified` oder `ai_pre_verified` schreibt. Die neue Function muss trotzdem deployed werden, sonst bleibt der alte Ablauf liegen und scheitert nur am Trigger. Danach Publish, direkt im Anschluss. Das neue Frontend ([#9](https://github.com/TechRado/inkludly/pull/9)) ruft nur mit `document_id` auf. Die alte Function verlangt zusätzlich `file_path` und `sitter_profile_id` und antwortet sonst 400. Publish vor dem Deploy bricht den Upload. Deploy ohne direkt folgendes Publish bricht den Upload im alten Frontend auf der Live-Seite. Das Frontend allein, ohne angewendete Migration und ohne neue Function, schließt die Lücke nicht.

Die neue Function liest das Dokument mit dem JWT des Aufrufers, nimmt `file_path` nur aus der eigenen Zeile, schickt Führungszeugnisse nicht an die KI und setzt keine Verifizierung. Ein zweiter Aufruf derselben `document_id` wiederholt die KI nicht.

Rückweg: die vorherige Function erneut deployen (Commit vor diesem Stand, gleicher Befehl). Solange die Trigger aus `20261216000200` liegen, kann auch die alte Function niemanden verifizieren. Daten zurückholen: [`supabase/rollbacks/20261216000200_rollback.sql`](../../supabase/rollbacks/20261216000200_rollback.sql) im SQL-Editor. Siehe [20261216000200](20261216000200.md).
