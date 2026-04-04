import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  FileCheck, FileX, Eye, Download, Users, FileText, Loader2, Shield,
} from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type DocumentStatus = Database["public"]["Enums"]["document_status"];

interface DocRow {
  id: string;
  file_path: string;
  document_type: string;
  validation_status: DocumentStatus;
  validator_notes: string | null;
  created_at: string;
  sitter_profile_id: string;
  sitter_name?: string;
}

interface UserRow {
  user_id: string;
  full_name: string;
  city: string | null;
  created_at: string;
  roles: string[];
}

const statusColor: Record<DocumentStatus, string> = {
  pending: "bg-yellow-100 text-yellow-800 border-yellow-300",
  validated: "bg-green-100 text-green-800 border-green-300",
  rejected: "bg-red-100 text-red-800 border-red-300",
};

const statusLabel: Record<DocumentStatus, string> = {
  pending: "Ausstehend",
  validated: "Validiert",
  rejected: "Abgelehnt",
};

const Admin = () => {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();
  const isAdmin = roles.includes("admin");

  const [docs, setDocs] = useState<DocRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // review dialog
  const [reviewDoc, setReviewDoc] = useState<DocRow | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) {
      navigate("/");
    }
  }, [loading, user, isAdmin, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    fetchData();
  }, [isAdmin]);

  const fetchData = async () => {
    setLoadingData(true);
    const [docsRes, profilesRes, rolesRes] = await Promise.all([
      supabase
        .from("sitter_documents")
        .select("id, file_path, document_type, validation_status, validator_notes, created_at, sitter_profile_id")
        .order("created_at", { ascending: false }),
      supabase.from("profiles").select("user_id, full_name, city, created_at"),
      supabase.from("user_roles").select("user_id, role"),
    ]);

    // map sitter_profile_id → profile name
    let sitterMap: Record<string, string> = {};
    if (docsRes.data && docsRes.data.length > 0) {
      const spIds = [...new Set(docsRes.data.map((d) => d.sitter_profile_id))];
      const { data: spData } = await supabase
        .from("sitter_profiles")
        .select("id, profile_id")
        .in("id", spIds);
      if (spData && profilesRes.data) {
        const profileMap = Object.fromEntries(
          profilesRes.data.map((p) => [p.user_id, p.full_name])
        );
        // sitter_profiles.profile_id → profiles.id (not user_id)
        // we need profiles by id
        const { data: profilesById } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", spData.map((s) => s.profile_id));
        if (profilesById) {
          const pMap = Object.fromEntries(profilesById.map((p) => [p.id, p.full_name]));
          spData.forEach((sp) => {
            sitterMap[sp.id] = pMap[sp.profile_id] || "Unbekannt";
          });
        }
      }
    }

    setDocs(
      (docsRes.data || []).map((d) => ({
        ...d,
        sitter_name: sitterMap[d.sitter_profile_id] || "Unbekannt",
      }))
    );

    // merge roles
    const rolesByUser: Record<string, string[]> = {};
    (rolesRes.data || []).forEach((r) => {
      if (!rolesByUser[r.user_id]) rolesByUser[r.user_id] = [];
      rolesByUser[r.user_id].push(r.role);
    });

    setUsers(
      (profilesRes.data || []).map((p) => ({
        ...p,
        roles: rolesByUser[p.user_id] || [],
      }))
    );

    setLoadingData(false);
  };

  const handleReview = async (status: "validated" | "rejected") => {
    if (!reviewDoc) return;
    setSubmitting(true);
    const { error } = await supabase
      .from("sitter_documents")
      .update({
        validation_status: status,
        validator_notes: reviewNotes || null,
        validated_at: new Date().toISOString(),
      })
      .eq("id", reviewDoc.id);

    if (error) {
      toast.error("Fehler beim Aktualisieren");
    } else {
      toast.success(status === "validated" ? "Dokument validiert" : "Dokument abgelehnt");
      setReviewDoc(null);
      setReviewNotes("");
      fetchData();
    }
    setSubmitting(false);
  };

  const getDocUrl = (filePath: string) => {
    const { data } = supabase.storage.from("sitter-documents").getPublicUrl(filePath);
    return data.publicUrl;
  };

  const getSignedUrl = async (filePath: string) => {
    const { data, error } = await supabase.storage
      .from("sitter-documents")
      .createSignedUrl(filePath, 300);
    if (error || !data) {
      toast.error("Dokument konnte nicht geladen werden");
      return null;
    }
    return data.signedUrl;
  };

  const handlePreview = async (filePath: string) => {
    const url = await getSignedUrl(filePath);
    if (url) window.open(url, "_blank");
  };

  const handleDownload = async (filePath: string) => {
    const url = await getSignedUrl(filePath);
    if (url) {
      const a = document.createElement("a");
      a.href = url;
      a.download = filePath.split("/").pop() || "dokument";
      a.click();
    }
  };

  if (loading || loadingData) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) return null;

  const pendingCount = docs.filter((d) => d.validation_status === "pending").length;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-24 pb-16">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-lg hero-gradient flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold text-foreground">Admin-Panel</h1>
              <p className="text-sm text-muted-foreground">Dokumentenprüfung & Nutzerverwaltung</p>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <Card>
              <CardContent className="pt-6 flex items-center gap-4">
                <FileText className="w-8 h-8 text-primary" />
                <div>
                  <p className="text-2xl font-bold text-foreground">{docs.length}</p>
                  <p className="text-sm text-muted-foreground">Dokumente gesamt</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6 flex items-center gap-4">
                <FileCheck className="w-8 h-8 text-yellow-600" />
                <div>
                  <p className="text-2xl font-bold text-foreground">{pendingCount}</p>
                  <p className="text-sm text-muted-foreground">Ausstehende Prüfungen</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6 flex items-center gap-4">
                <Users className="w-8 h-8 text-secondary" />
                <div>
                  <p className="text-2xl font-bold text-foreground">{users.length}</p>
                  <p className="text-sm text-muted-foreground">Registrierte Nutzer</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Tabs defaultValue="documents">
            <TabsList className="mb-6">
              <TabsTrigger value="documents" className="gap-2">
                <FileText className="w-4 h-4" /> Dokumente
                {pendingCount > 0 && (
                  <Badge variant="destructive" className="ml-1 text-xs px-1.5 py-0">
                    {pendingCount}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="users" className="gap-2">
                <Users className="w-4 h-4" /> Nutzer
              </TabsTrigger>
            </TabsList>

            {/* Documents Tab */}
            <TabsContent value="documents">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Hochgeladene Dokumente</CardTitle>
                </CardHeader>
                <CardContent>
                  {docs.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">Keine Dokumente vorhanden.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Fachkraft</TableHead>
                            <TableHead>Typ</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Hochgeladen</TableHead>
                            <TableHead className="text-right">Aktionen</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {docs.map((doc) => (
                            <TableRow key={doc.id}>
                              <TableCell className="font-medium">{doc.sitter_name}</TableCell>
                              <TableCell className="capitalize">{doc.document_type}</TableCell>
                              <TableCell>
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${statusColor[doc.validation_status]}`}>
                                  {statusLabel[doc.validation_status]}
                                </span>
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {new Date(doc.created_at).toLocaleDateString("de-DE")}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <Button size="icon" variant="ghost" title="Vorschau" onClick={() => handlePreview(doc.file_path)}>
                                    <Eye className="w-4 h-4" />
                                  </Button>
                                  <Button size="icon" variant="ghost" title="Download" onClick={() => handleDownload(doc.file_path)}>
                                    <Download className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => { setReviewDoc(doc); setReviewNotes(doc.validator_notes || ""); }}
                                  >
                                    Prüfen
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Users Tab */}
            <TabsContent value="users">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Registrierte Nutzer</CardTitle>
                </CardHeader>
                <CardContent>
                  {users.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">Keine Nutzer vorhanden.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Stadt</TableHead>
                            <TableHead>Rollen</TableHead>
                            <TableHead>Registriert</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {users.map((u) => (
                            <TableRow key={u.user_id}>
                              <TableCell className="font-medium">{u.full_name || "–"}</TableCell>
                              <TableCell>{u.city || "–"}</TableCell>
                              <TableCell>
                                <div className="flex gap-1 flex-wrap">
                                  {u.roles.length > 0 ? u.roles.map((r) => (
                                    <Badge key={r} variant="secondary" className="text-xs capitalize">
                                      {r === "fachkraft" ? "Fachkraft" : r === "eltern" ? "Eltern" : "Admin"}
                                    </Badge>
                                  )) : (
                                    <span className="text-xs text-muted-foreground">Keine Rolle</span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {new Date(u.created_at).toLocaleDateString("de-DE")}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
      <Footer />

      {/* Review Dialog */}
      <Dialog open={!!reviewDoc} onOpenChange={(o) => !o && setReviewDoc(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dokument prüfen</DialogTitle>
          </DialogHeader>
          {reviewDoc && (
            <div className="space-y-4">
              <div className="text-sm space-y-1">
                <p><strong>Fachkraft:</strong> {reviewDoc.sitter_name}</p>
                <p><strong>Typ:</strong> <span className="capitalize">{reviewDoc.document_type}</span></p>
                <p><strong>Status:</strong> {statusLabel[reviewDoc.validation_status]}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => handlePreview(reviewDoc.file_path)}>
                  <Eye className="w-4 h-4 mr-1" /> Vorschau
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleDownload(reviewDoc.file_path)}>
                  <Download className="w-4 h-4 mr-1" /> Download
                </Button>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Kommentar (optional)</label>
                <Textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Anmerkungen zur Prüfung…"
                  className="mt-1"
                />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button
              variant="destructive"
              disabled={submitting}
              onClick={() => handleReview("rejected")}
            >
              <FileX className="w-4 h-4 mr-1" />
              {submitting ? "…" : "Ablehnen"}
            </Button>
            <Button
              disabled={submitting}
              onClick={() => handleReview("validated")}
            >
              <FileCheck className="w-4 h-4 mr-1" />
              {submitting ? "…" : "Validieren"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Admin;
