# Einspiel-Notiz verify-certificate

Gemergt heißt noch nicht live. Live wird die Function erst, wenn Lovable das Repo synchronisiert oder veröffentlicht (Lovable Cloud übernimmt die Function aus `supabase/functions/verify-certificate`). GitHub-CI deployed sie bei diesem Stand nicht mit: `functions-deploy` überspringt einen Commit, der gleichzeitig `supabase/migrations` ändert, und `supabase db push` läuft in keinem Workflow.

Manuell, nach dem Lovable-Sync oder statt dessen:

```bash
supabase functions deploy verify-certificate --project-ref luqwzcyhaevpvvxjggpf
```

Reihenfolge zur Migration `20261216000200`: die Migration darf zuerst live sein. Ihr Trigger blockt die bisherige Function, falls die noch `is_verified` oder `ai_pre_verified` schreibt. Die neue Function muss trotzdem deployed werden, sonst bleibt der alte Ablauf liegen und scheitert nur am Trigger. Ein Publish, der Migration und Function zusammen ausrollt, ist der passende Schritt. Das Frontend allein, ohne angewendete Migration und ohne neue Function, schließt die Lücke nicht.

Die neue Function liest das Dokument mit dem JWT des Aufrufers, nimmt `file_path` nur aus der eigenen Zeile, schickt Führungszeugnisse nicht an die KI und setzt keine Verifizierung. Ein zweiter Aufruf derselben `document_id` wiederholt die KI nicht.

Rückweg: die vorherige Function erneut deployen (Commit vor diesem Stand, gleicher Befehl). Solange die Trigger aus `20261216000200` liegen, kann auch die alte Function niemanden verifizieren. Daten zurückholen: [`supabase/rollbacks/20261216000200_rollback.sql`](../../supabase/rollbacks/20261216000200_rollback.sql) im SQL-Editor. Siehe [20261216000200](20261216000200.md).
