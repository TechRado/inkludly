import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import AppShell from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Loader2, Download, Search, ShieldCheck, ArrowLeft, ExternalLink, Copy } from "lucide-react";
import { toast } from "sonner";

type AuditAction =
  | "all"
  | "pdf_only"
  | "view_child_diagnosis"
  | "view_child_insurance"
  | "view_sitter_certificate"
  | "generate_billing_pdf"
  | "export"
  | "approve_sitter_document";

interface AuditRow {
  id: string;
  timestamp: string;
  user_id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  metadata: Record<string, unknown>;
}

const ACTION_LABELS: Record<string, { label: string; color: string }> = {
  view_child_diagnosis: { label: "Diagnose angesehen", color: "bg-amber-100 text-amber-800" },
  view_child_insurance: { label: "Versicherten-Nr angesehen", color: "bg-amber-100 text-amber-800" },
  view_sitter_certificate: { label: "Zertifikat geöffnet", color: "bg-blue-100 text-blue-800" },
  generate_billing_pdf: { label: "Abrechnungs-PDF generiert", color: "bg-emerald-100 text-emerald-800" },
  export: { label: "PDF-Export", color: "bg-emerald-100 text-emerald-800" },
  approve_sitter_document: { label: "Dokument freigegeben", color: "bg-violet-100 text-violet-800" },
};

const SIGNATURE_MODE_LABELS: Record<string, { label: string; color: string; hint: string }> = {
  digital_audit_trail: {
    label: "Digital · Audit-Trail",
    color: "bg-emerald-100 text-emerald-800",
    hint: "Gültig für PKV §39 SGB XI (Timestamp + IP + SHA-256).",
  },
  requires_handwritten_or_drv_portal: {
    label: "Handschrift / DRV-Portal nötig",
    color: "bg-amber-100 text-amber-800",
    hint: "DRV V0060 erfordert handschriftliche Unterschrift oder QES via DRV-Online-Portal.",
  },
};

const shortHash = (h: string) => (h.length > 12 ? `${h.slice(0, 8)}…${h.slice(-4)}` : h);

const escapeCsv = (val: unknown): string => {
  const s = val === null || val === undefined ? "" : String(val);
  if (/[",\n;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

export default function AdminAuditLog() {
  const { user, loading: authLoading, roles } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [actionFilter, setActionFilter] = useState<AuditAction>("all");
  const [userIdFilter, setUserIdFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<AuditRow | null>(null);
  const [bookingSig, setBookingSig] = useState<{
    bookingId: string;
    sitter_signature_confirmed_at: string | null;
    sitter_confirmed_at: string | null;
    parent_confirmed_at: string | null;
    status: string | null;
  } | null>(null);

  const isAdmin = roles.includes("admin");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!isAdmin) {
      navigate("/dashboard");
    }
  }, [authLoading, user, isAdmin, navigate]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      let q = supabase
        .from("audit_logs")
        .select("id, timestamp, user_id, action, target_type, target_id, metadata")
        .order("timestamp", { ascending: false })
        .limit(500);

      if (actionFilter === "pdf_only") {
        q = q.in("action", ["export", "generate_billing_pdf"]);
      } else if (actionFilter !== "all") {
        q = q.eq("action", actionFilter);
      }
      if (userIdFilter.trim()) q = q.eq("user_id", userIdFilter.trim());
      if (fromDate) q = q.gte("timestamp", new Date(fromDate).toISOString());
      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);
        q = q.lte("timestamp", end.toISOString());
      }

      const { data, error } = await q;
      if (error) throw error;

      const list = (data ?? []) as AuditRow[];
      setRows(list);

      const ids = Array.from(new Set(list.map((r) => r.user_id)));
      if (ids.length) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("user_id, full_name")
          .in("user_id", ids);
        const map: Record<string, string> = {};
        (profs ?? []).forEach((p) => {
          map[p.user_id] = p.full_name || "—";
        });
        setUserNames(map);
      }
    } catch (e) {
      console.error(e);
      toast.error("Audit-Logs konnten nicht geladen werden");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) fetchLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  // Booking-Signatur-Status nachladen, wenn Audit-Eintrag eine Booking-ID referenziert
  useEffect(() => {
    if (!selected) {
      setBookingSig(null);
      return;
    }
    const md = (selected.metadata ?? {}) as Record<string, unknown>;
    const bookingId =
      (typeof md.bookingId === "string" && md.bookingId) ||
      (selected.target_type === "booking" && selected.target_id) ||
      "";
    if (!bookingId) {
      setBookingSig(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("bookings")
        .select("id, sitter_signature_confirmed_at, sitter_confirmed_at, parent_confirmed_at, status")
        .eq("id", bookingId)
        .maybeSingle();
      if (cancelled || !data) return;
      setBookingSig({
        bookingId: data.id,
        sitter_signature_confirmed_at: data.sitter_signature_confirmed_at,
        sitter_confirmed_at: data.sitter_confirmed_at,
        parent_confirmed_at: data.parent_confirmed_at,
        status: data.status,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const handleExport = () => {
    if (!rows.length) {
      toast.info("Keine Daten zum Exportieren");
      return;
    }
    const header = ["Zeitstempel", "User-ID", "Name", "Aktion", "Target-Typ", "Target-ID", "Metadata"];
    const lines = [header.map(escapeCsv).join(",")];
    rows.forEach((r) => {
      lines.push(
        [
          new Date(r.timestamp).toISOString(),
          r.user_id,
          userNames[r.user_id] ?? "",
          r.action,
          r.target_type,
          r.target_id ?? "",
          JSON.stringify(r.metadata ?? {}),
        ]
          .map(escapeCsv)
          .join(","),
      );
    });
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV-Export gestartet");
  };

  const handleReset = () => {
    setActionFilter("all");
    setUserIdFilter("");
    setFromDate("");
    setToDate("");
  };

  const summary = useMemo(() => {
    const byAction: Record<string, number> = {};
    rows.forEach((r) => {
      byAction[r.action] = (byAction[r.action] ?? 0) + 1;
    });
    return byAction;
  }, [rows]);

  if (authLoading || !isAdmin) {
    return (
      <AppShell>
        <div className="flex items-center justify-center py-32">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="container mx-auto max-w-6xl px-4 py-8 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate("/admin")}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Admin
            </Button>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-primary" />
              <h1 className="text-2xl font-semibold">Audit-Log</h1>
            </div>
          </div>
          <Button onClick={handleExport} disabled={!rows.length}>
            <Download className="h-4 w-4 mr-1" /> CSV-Export
          </Button>
        </div>

        <p className="text-sm text-muted-foreground">
          DSGVO Art. 5 Abs. 2 — Rechenschaftspflicht. Zugriffe auf Gesundheitsdaten, Versichertennummern
          und Sitter-Zertifikate werden hier protokolliert. Logs sind unveränderlich.
        </p>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Filter</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              <div>
                <Label htmlFor="action">Aktion</Label>
                <Select value={actionFilter} onValueChange={(v) => setActionFilter(v as AuditAction)}>
                  <SelectTrigger id="action">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle Aktionen</SelectItem>
                    <SelectItem value="pdf_only">Nur PDF / Signatur</SelectItem>
                    {Object.entries(ACTION_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="userId">User-ID (UUID)</Label>
                <Input
                  id="userId"
                  placeholder="z. B. 1234abcd-…"
                  value={userIdFilter}
                  onChange={(e) => setUserIdFilter(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="from">Von</Label>
                <Input id="from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="to">Bis</Label>
                <Input id="to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button onClick={fetchLogs} disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Search className="h-4 w-4 mr-1" />}
                Suchen
              </Button>
              <Button variant="outline" onClick={handleReset}>
                Zurücksetzen
              </Button>
            </div>
          </CardContent>
        </Card>

        {Object.keys(summary).length > 0 && (
          <div className="flex flex-wrap gap-2">
            {Object.entries(summary).map(([k, v]) => (
              <Badge key={k} variant="secondary">
                {ACTION_LABELS[k]?.label ?? k}: {v}
              </Badge>
            ))}
            <Badge>Gesamt: {rows.length}</Badge>
          </div>
        )}

        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : rows.length === 0 ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                Keine Einträge für diese Filter.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Zeit</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Aktion</TableHead>
                    <TableHead>Ziel</TableHead>
                    <TableHead>Signatur / PDF</TableHead>
                    <TableHead>Metadata</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const meta = ACTION_LABELS[r.action];
                    const md = (r.metadata ?? {}) as Record<string, unknown>;
                    const pdfHash = typeof md.pdfHash === "string" ? md.pdfHash : "";
                    const sigMode = typeof md.signatureMode === "string" ? md.signatureMode : "";
                    const sigInfo = SIGNATURE_MODE_LABELS[sigMode];
                    return (
                      <TableRow
                        key={r.id}
                        className="cursor-pointer"
                        onClick={() => setSelected(r)}
                      >
                        <TableCell className="whitespace-nowrap text-xs">
                          {new Date(r.timestamp).toLocaleString("de-DE")}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-medium">{userNames[r.user_id] ?? "—"}</div>
                          <div className="text-muted-foreground font-mono">{r.user_id.slice(0, 8)}…</div>
                        </TableCell>
                        <TableCell>
                          {meta ? (
                            <span className={`inline-flex rounded px-2 py-0.5 text-xs ${meta.color}`}>
                              {meta.label}
                            </span>
                          ) : (
                            <span className="text-xs">{r.action}</span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div>{r.target_type}</div>
                          {r.target_id && (
                            <div className="font-mono text-muted-foreground">{r.target_id.slice(0, 8)}…</div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs space-y-1">
                          {sigInfo && (
                            <span className={`inline-flex rounded px-2 py-0.5 text-[10px] ${sigInfo.color}`}>
                              {sigInfo.label}
                            </span>
                          )}
                          {pdfHash && (
                            <div className="font-mono text-[10px] text-muted-foreground" title={pdfHash}>
                              SHA-256 {shortHash(pdfHash)}
                            </div>
                          )}
                          {!sigInfo && !pdfHash && <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell className="text-xs max-w-xs">
                          <code className="block truncate text-muted-foreground">
                            {JSON.stringify(r.metadata ?? {})}
                          </code>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Audit-Eintrag</DialogTitle>
            <DialogDescription>
              Vollständige Details zu diesem Zugriff. Logs sind unveränderlich.
            </DialogDescription>
          </DialogHeader>

          {selected && (() => {
            const meta = ACTION_LABELS[selected.action];
            const targetLink =
              selected.target_id && selected.target_type === "child"
                ? `/kind/${selected.target_id}`
                : selected.target_id && selected.target_type === "sitter_profile"
                  ? `/fachkraft/${selected.target_id}`
                  : selected.target_type === "sitter_document"
                    ? `/admin`
                    : selected.target_type === "billing"
                      ? `/admin`
                      : null;
            const targetLabel =
              selected.target_type === "child"
                ? "Kind-Profil öffnen"
                : selected.target_type === "sitter_profile"
                  ? "Sitter-Profil öffnen"
                  : selected.target_type === "sitter_document"
                    ? "Im Admin öffnen"
                    : selected.target_type === "billing"
                      ? "Im Admin öffnen"
                      : null;
            return (
              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-3 gap-2">
                  <div className="text-muted-foreground">Zeit</div>
                  <div className="col-span-2">{new Date(selected.timestamp).toLocaleString("de-DE")}</div>

                  <div className="text-muted-foreground">Aktion</div>
                  <div className="col-span-2">
                    {meta ? (
                      <span className={`inline-flex rounded px-2 py-0.5 text-xs ${meta.color}`}>
                        {meta.label}
                      </span>
                    ) : (
                      selected.action
                    )}
                  </div>

                  <div className="text-muted-foreground">User</div>
                  <div className="col-span-2">
                    <div className="font-medium">{userNames[selected.user_id] ?? "—"}</div>
                    <div className="font-mono text-xs text-muted-foreground break-all">
                      {selected.user_id}
                    </div>
                  </div>

                  <div className="text-muted-foreground">Ziel</div>
                  <div className="col-span-2">
                    <div>{selected.target_type}</div>
                    {selected.target_id && (
                      <div className="font-mono text-xs text-muted-foreground break-all">
                        {selected.target_id}
                      </div>
                    )}
                  </div>
                </div>

                {(() => {
                  const md = (selected.metadata ?? {}) as Record<string, unknown>;
                  const pdfHash = typeof md.pdfHash === "string" ? md.pdfHash : "";
                  const sigMode = typeof md.signatureMode === "string" ? md.signatureMode : "";
                  const sigInfo = SIGNATURE_MODE_LABELS[sigMode];
                  const filename = typeof md.filename === "string" ? md.filename : "";
                  const pdfBytes = typeof md.pdfBytes === "number" ? md.pdfBytes : null;
                  const ipAddress = typeof md.ipAddress === "string" ? md.ipAddress : "";
                  const appVersion = typeof md.appVersion === "string" ? md.appVersion : "";
                  if (!pdfHash && !sigMode && !bookingSig) return null;
                  return (
                    <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                      <div className="text-xs font-semibold">Signatur & PDF-Integrität</div>
                      {sigInfo && (
                        <div className="space-y-1">
                          <span className={`inline-flex rounded px-2 py-0.5 text-xs ${sigInfo.color}`}>
                            {sigInfo.label}
                          </span>
                          <div className="text-xs text-muted-foreground">{sigInfo.hint}</div>
                        </div>
                      )}
                      {pdfHash && (
                        <div className="space-y-1">
                          <div className="text-xs text-muted-foreground">SHA-256 (PDF-Hash)</div>
                          <div className="flex items-center gap-2">
                            <code className="font-mono text-[11px] break-all flex-1">{pdfHash}</code>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                navigator.clipboard.writeText(pdfHash);
                                toast.success("Hash kopiert");
                              }}
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                        {filename && (
                          <>
                            <div className="text-muted-foreground">Dateiname</div>
                            <div className="col-span-2 font-mono break-all">{filename}</div>
                          </>
                        )}
                        {pdfBytes !== null && (
                          <>
                            <div className="text-muted-foreground">Größe</div>
                            <div className="col-span-2">{(pdfBytes / 1024).toFixed(1)} KB</div>
                          </>
                        )}
                        {ipAddress && (
                          <>
                            <div className="text-muted-foreground">IP-Adresse</div>
                            <div className="col-span-2 font-mono">{ipAddress}</div>
                          </>
                        )}
                        {appVersion && (
                          <>
                            <div className="text-muted-foreground">App-Version</div>
                            <div className="col-span-2 font-mono">{appVersion}</div>
                          </>
                        )}
                        {bookingSig && (
                          <>
                            <div className="text-muted-foreground">Booking-Status</div>
                            <div className="col-span-2">
                              <Badge variant="secondary">{bookingSig.status ?? "—"}</Badge>
                            </div>
                            <div className="text-muted-foreground">Sitter-Signatur</div>
                            <div className="col-span-2">
                              {bookingSig.sitter_signature_confirmed_at ? (
                                <span className="text-emerald-700">
                                  ✓ {new Date(bookingSig.sitter_signature_confirmed_at).toLocaleString("de-DE")}
                                </span>
                              ) : (
                                <span className="text-amber-700">Noch nicht bestätigt</span>
                              )}
                            </div>
                            <div className="text-muted-foreground">Sitter-Bestätigung</div>
                            <div className="col-span-2">
                              {bookingSig.sitter_confirmed_at
                                ? new Date(bookingSig.sitter_confirmed_at).toLocaleString("de-DE")
                                : "—"}
                            </div>
                            <div className="text-muted-foreground">Eltern-Bestätigung</div>
                            <div className="col-span-2">
                              {bookingSig.parent_confirmed_at
                                ? new Date(bookingSig.parent_confirmed_at).toLocaleString("de-DE")
                                : "—"}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })()}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <div className="text-muted-foreground text-xs">Metadata (JSON)</div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(JSON.stringify(selected.metadata ?? {}, null, 2));
                        toast.success("In Zwischenablage kopiert");
                      }}
                    >
                      <Copy className="h-3 w-3 mr-1" /> Kopieren
                    </Button>
                  </div>
                  <pre className="bg-muted rounded p-3 text-xs overflow-auto max-h-64 font-mono">
                    {JSON.stringify(selected.metadata ?? {}, null, 2)}
                  </pre>
                </div>

                <DialogFooter className="gap-2 sm:gap-2">
                  {targetLink && targetLabel && (
                    <Button
                      onClick={() => {
                        setSelected(null);
                        navigate(targetLink);
                      }}
                    >
                      <ExternalLink className="h-4 w-4 mr-1" /> {targetLabel}
                    </Button>
                  )}
                  <Button variant="outline" onClick={() => setSelected(null)}>
                    Schließen
                  </Button>
                </DialogFooter>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
