import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import AppShell from "@/components/AppShell";
import { ScreenContainer, PageHeader, SectionCard } from "@/components/layout";
import { Copy, KeyRound, Plus, Loader2, Link as LinkIcon } from "lucide-react";

type Invite = {
  id: string;
  code: string;
  max_uses: number;
  used_count: number;
  note: string | null;
  is_active: boolean;
  created_at: string;
  expires_at: string | null;
};

const AdminBetaCodes = () => {
  const { user, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [count, setCount] = useState(10);
  const [creating, setCreating] = useState(false);

  const isAdmin = roles.includes("admin");

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) navigate("/dashboard");
  }, [authLoading, user, isAdmin, navigate]);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("beta_invites")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast({ title: "Fehler", description: error.message, variant: "destructive" });
    setInvites((data as Invite[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin]);

  const generateCodes = async () => {
    if (count < 1 || count > 200) return;
    setCreating(true);
    const rows = Array.from({ length: count }, () => ({
      code: "BETA-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
      max_uses: 1,
      note: "Manuell erstellt",
      created_by: user?.id,
    }));
    const { error } = await supabase.from("beta_invites").insert(rows);
    if (error) toast({ title: "Fehler", description: error.message, variant: "destructive" });
    else toast({ title: `${count} Codes erstellt` });
    setCreating(false);
    load();
  };

  const toggleActive = async (id: string, current: boolean) => {
    await supabase.from("beta_invites").update({ is_active: !current }).eq("id", id);
    load();
  };

  const copy = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({ title: `Kopiert: ${code}` });
  };

  const inviteLink = (code: string) =>
    `${window.location.origin}/auth?signup=1&code=${encodeURIComponent(code)}`;

  const copyLink = (code: string) => {
    const url = inviteLink(code);
    navigator.clipboard.writeText(url);
    toast({ title: "Einladungs-Link kopiert", description: url });
  };

  const used = invites.reduce((s, i) => s + i.used_count, 0);
  const totalSlots = invites.reduce((s, i) => s + i.max_uses, 0);
  const free = totalSlots - used;

  return (
    <AppShell>
      <ScreenContainer>
        <PageHeader
          title="Beta Invite-Codes"
          description={`${used} eingelöst · ${free} frei · ${totalSlots} gesamt`}
          icon={<KeyRound className="w-5 h-5" />}
        />

        <SectionCard className="mb-6">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[160px]">
              <label className="text-xs font-semibold text-muted-foreground">Anzahl neuer Codes</label>
              <Input
                type="number"
                min={1}
                max={200}
                value={count}
                onChange={(e) => setCount(parseInt(e.target.value || "0"))}
              />
            </div>
            <Button onClick={generateCodes} disabled={creating}>
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
              Codes erstellen
            </Button>
          </div>
        </SectionCard>

        <SectionCard>
          {loading ? (
            <div className="flex justify-center p-10"><Loader2 className="w-6 h-6 animate-spin" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs uppercase text-muted-foreground border-b">
                  <tr>
                    <th className="text-left py-2">Code</th>
                    <th className="text-left py-2">Genutzt</th>
                    <th className="text-left py-2">Status</th>
                    <th className="text-left py-2">Erstellt</th>
                    <th className="text-right py-2">Aktion</th>
                  </tr>
                </thead>
                <tbody>
                  {invites.map((inv) => {
                    const full = inv.used_count >= inv.max_uses;
                    return (
                      <tr key={inv.id} className="border-b last:border-0">
                        <td className="py-2 font-mono font-semibold">{inv.code}</td>
                        <td className="py-2">{inv.used_count}/{inv.max_uses}</td>
                        <td className="py-2">
                          {!inv.is_active ? (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-muted">deaktiviert</span>
                          ) : full ? (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">verbraucht</span>
                          ) : (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">frei</span>
                          )}
                        </td>
                        <td className="py-2 text-muted-foreground text-xs">
                          {new Date(inv.created_at).toLocaleDateString("de-DE")}
                        </td>
                        <td className="py-2 text-right">
                          <Button variant="ghost" size="sm" onClick={() => copy(inv.code)} title="Code kopieren">
                            <Copy className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => copyLink(inv.code)} title="Einladungs-Link kopieren">
                            <LinkIcon className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => toggleActive(inv.id, inv.is_active)}>
                            {inv.is_active ? "Sperren" : "Aktivieren"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </ScreenContainer>
    </AppShell>
  );
};

export default AdminBetaCodes;
