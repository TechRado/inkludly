import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { meldeGrundLabel } from "@/content/melden";

interface Meldung {
  id: string;
  reporter_id: string | null;
  reported_user_id: string | null;
  context: "profil" | "chat";
  reason: string;
  details: string;
  status: "offen" | "erledigt";
  created_at: string;
}

/** Admin-Ansicht der Meldungen (F6). Lesen per RLS, erledigen per Funktion. */
const AdminMeldungen = () => {
  const [meldungen, setMeldungen] = useState<Meldung[]>([]);
  const [namen, setNamen] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);

  const laden = useCallback(async () => {
    setLoading(true);
    // Untypisiert, bis die generierten Typen die neue Tabelle kennen.
    const { data, error } = await (supabase as any)
      .from("reports")
      .select("id, reporter_id, reported_user_id, context, reason, details, status, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) {
      toast.error("Meldungen konnten nicht geladen werden.");
      setLoading(false);
      return;
    }
    const liste = (data ?? []) as Meldung[];
    const ids = [...new Set(liste.flatMap((m) => [m.reporter_id, m.reported_user_id]).filter(Boolean))] as string[];
    if (ids.length > 0) {
      const { data: profile } = await supabase.from("profiles").select("user_id, full_name").in("user_id", ids);
      setNamen(new Map((profile ?? []).map((p) => [p.user_id, p.full_name ?? "Unbekannt"])));
    }
    setMeldungen(liste);
    setLoading(false);
  }, []);

  useEffect(() => {
    laden();
  }, [laden]);

  const erledigen = async (id: string) => {
    const { error } = await (supabase as any).rpc("meldung_erledigen", { _report_id: id });
    if (error) {
      toast.error("Konnte nicht als erledigt vermerkt werden.");
      return;
    }
    setMeldungen((alt) => alt.map((m) => (m.id === id ? { ...m, status: "erledigt" } : m)));
  };

  const name = (id: string | null) => (id ? namen.get(id) ?? "Unbekannt" : "Konto gelöscht");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Meldungen</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : meldungen.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">Keine Meldungen.</div>
        ) : (
          <div className="space-y-4">
            {meldungen.map((m) => (
              <div key={m.id} className="rounded-xl border p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={m.status === "offen" ? "destructive" : "secondary"}>
                    {m.status === "offen" ? "Offen" : "Erledigt"}
                  </Badge>
                  <span className="text-sm font-semibold">{meldeGrundLabel(m.reason)}</span>
                  <span className="text-xs text-muted-foreground">
                    {m.context === "chat" ? "aus dem Chat" : "vom Profil"},{" "}
                    {new Date(m.created_at).toLocaleString("de-DE")}
                  </span>
                </div>
                <p className="text-sm">
                  Gemeldet: <span className="font-medium">{name(m.reported_user_id)}</span>. Von:{" "}
                  <span className="font-medium">{name(m.reporter_id)}</span>.
                </p>
                {m.details && <p className="text-sm whitespace-pre-wrap bg-muted/40 rounded-lg p-2">{m.details}</p>}
                {m.status === "offen" && (
                  <Button size="sm" variant="outline" onClick={() => erledigen(m.id)}>
                    Als erledigt vermerken
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AdminMeldungen;
