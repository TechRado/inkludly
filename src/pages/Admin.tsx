import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import AppShell from "@/components/AppShell";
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
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  FileCheck, FileX, Eye, Download, Users, FileText, Loader2, Shield,
  Ban, Trash2, CheckCircle2, AlertTriangle, XCircle, Brain, BadgeCheck,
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
  is_blocked: boolean;
  profile_id: string;
  // sitter doc summary
  sitter_profile_id: string | null;
  doc_total: number;
  doc_pending: number;
  doc_validated: number;
  doc_rejected: number;
}

interface VerificationRow {
  id: string;
  sitter_profile_id: string;
  document_id: string;
  full_name: string | null;
  qualification_type: string | null;
  issue_date: string | null;
  issuing_institution: string | null;
  confidence_score: number;
  status: string;
  admin_notes: string | null;
  created_at: string;
  skills_summary: string | null;
  document_category: string | null;
  ai_recommendation: string | null;
  verified_by: string | null;
  sitter_name?: string;
  file_path?: string;
  education_label?: string | null;
  education_match?: boolean | null;
}

const statusColor: Record<DocumentStatus, string> = {
  pending: "bg-yellow-100 text-yellow-800 border-yellow-300",
  validated: "bg-green-100 text-green-800 border-green-300",
  rejected: "bg-red-100 text-red-800 border-red-300",
  ai_checked: "bg-blue-100 text-blue-800 border-blue-300",
};

const statusLabel: Record<DocumentStatus, string> = {
  pending: "Ausstehend",
  validated: "Validiert",
  rejected: "Abgelehnt",
  ai_checked: "KI geprüft",
};

const Admin = () => {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();
  const isAdmin = roles.includes("admin");

  const [docs, setDocs] = useState<DocRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [verifications, setVerifications] = useState<VerificationRow[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // review dialog
  const [reviewDoc, setReviewDoc] = useState<DocRow | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // confirm dialogs
  const [confirmAction, setConfirmAction] = useState<{
    type: "delete" | "block" | "unblock";
    user: UserRow;
  } | null>(null);

  // verification review
  const [reviewVerification, setReviewVerification] = useState<VerificationRow | null>(null);
  const [verifyNotes, setVerifyNotes] = useState("");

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
    const [docsRes, profilesRes, rolesRes, sitterProfilesRes, verificationsRes] = await Promise.all([
      supabase
        .from("sitter_documents")
        .select("id, file_path, document_type, validation_status, validator_notes, created_at, sitter_profile_id, education_label")
        .order("created_at", { ascending: false }),
      supabase.from("profiles").select("id, user_id, full_name, city, created_at, is_blocked"),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("sitter_profiles").select("id, profile_id"),
      supabase.from("sitter_verifications").select("*").order("created_at", { ascending: false }),
    ]);

    const profilesList = profilesRes.data || [];
    const sitterProfilesList = sitterProfilesRes.data || [];
    const docsList = docsRes.data || [];

    // Map profile_id → sitter_profile_id
    const profileToSitter: Record<string, string> = {};
    sitterProfilesList.forEach((sp) => {
      profileToSitter[sp.profile_id] = sp.id;
    });

    // Map sitter_profile_id → profile name (for docs tab)
    const sitterToName: Record<string, string> = {};
    const profileIdToName: Record<string, string> = {};
    profilesList.forEach((p) => {
      profileIdToName[p.id] = p.full_name;
    });
    sitterProfilesList.forEach((sp) => {
      sitterToName[sp.id] = profileIdToName[sp.profile_id] || "Unbekannt";
    });

    // Map document_id → file_path and education_label
    const docIdToPath: Record<string, string> = {};
    const docIdToEducation: Record<string, string> = {};
    docsList.forEach((d) => {
      docIdToPath[d.id] = d.file_path;
      if ((d as any).education_label) docIdToEducation[d.id] = (d as any).education_label;
    });

    setDocs(
      docsList.map((d) => ({
        ...d,
        sitter_name: sitterToName[d.sitter_profile_id] || "Unbekannt",
      }))
    );

    // Verifications with sitter name and file path
    setVerifications(
      (verificationsRes.data || []).map((v: any) => ({
        ...v,
        sitter_name: sitterToName[v.sitter_profile_id] || "Unbekannt",
        file_path: docIdToPath[v.document_id] || "",
        education_label: docIdToEducation[v.document_id] || null,
      }))
    );

    // Doc stats per sitter_profile_id
    const docStats: Record<string, { total: number; pending: number; validated: number; rejected: number }> = {};
    docsList.forEach((d) => {
      if (!docStats[d.sitter_profile_id]) {
        docStats[d.sitter_profile_id] = { total: 0, pending: 0, validated: 0, rejected: 0 };
      }
      docStats[d.sitter_profile_id].total++;
      if (d.validation_status === "ai_checked") {
        docStats[d.sitter_profile_id].pending++;
      } else {
        docStats[d.sitter_profile_id][d.validation_status]++;
      }
    });

    // Merge roles
    const rolesByUser: Record<string, string[]> = {};
    (rolesRes.data || []).forEach((r) => {
      if (!rolesByUser[r.user_id]) rolesByUser[r.user_id] = [];
      rolesByUser[r.user_id].push(r.role);
    });

    setUsers(
      profilesList.map((p) => {
        const spId = profileToSitter[p.id] || null;
        const stats = spId ? docStats[spId] : null;
        return {
          user_id: p.user_id,
          full_name: p.full_name,
          city: p.city,
          created_at: p.created_at,
          roles: rolesByUser[p.user_id] || [],
          is_blocked: (p as any).is_blocked ?? false,
          profile_id: p.id,
          sitter_profile_id: spId,
          doc_total: stats?.total || 0,
          doc_pending: stats?.pending || 0,
          doc_validated: stats?.validated || 0,
          doc_rejected: stats?.rejected || 0,
        };
      })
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

  const handleBlockToggle = async (u: UserRow, block: boolean) => {
    setSubmitting(true);
    const { error } = await supabase
      .from("profiles")
      .update({ is_blocked: block } as any)
      .eq("id", u.profile_id);

    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      toast.success(block ? "Profil gesperrt" : "Profil entsperrt");
      fetchData();
    }
    setSubmitting(false);
    setConfirmAction(null);
  };

  const handleDeleteUser = async (u: UserRow) => {
    setSubmitting(true);
    // Delete sitter_profile if exists
    if (u.sitter_profile_id) {
      await supabase.from("sitter_profiles").delete().eq("id", u.sitter_profile_id);
    }
    // Delete user_roles
    await supabase.from("user_roles").delete().eq("user_id", u.user_id);
    // Delete profile
    const { error } = await supabase.from("profiles").delete().eq("id", u.profile_id);

    if (error) {
      toast.error("Fehler beim Löschen: " + error.message);
    } else {
      toast.success("Profil gelöscht");
      fetchData();
    }
    setSubmitting(false);
    setConfirmAction(null);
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

  const handleVerify = async (v: VerificationRow) => {
    setSubmitting(true);
    // Set verification to verified
    await supabase
      .from("sitter_verifications")
      .update({ status: "verified", verified_at: new Date().toISOString(), verified_by: user?.id || null, admin_notes: verifyNotes || null } as any)
      .eq("id", v.id);
    // Set sitter_profiles.is_verified = true
    await supabase
      .from("sitter_profiles")
      .update({ is_verified: true })
      .eq("id", v.sitter_profile_id);
    // Update document status
    await supabase
      .from("sitter_documents")
      .update({ validation_status: "validated" as any })
      .eq("id", v.document_id);
    toast.success("Fachkraft verifiziert – Blauer Haken vergeben ✓");
    setReviewVerification(null);
    setVerifyNotes("");
    fetchData();
    setSubmitting(false);
  };

  const handleRejectVerification = async (v: VerificationRow) => {
    setSubmitting(true);
    await supabase
      .from("sitter_verifications")
      .update({ status: "rejected", verified_by: user?.id || null, admin_notes: verifyNotes || null } as any)
      .eq("id", v.id);
    await supabase
      .from("sitter_documents")
      .update({ validation_status: "rejected" as any })
      .eq("id", v.document_id);
    toast.success("Verifizierung abgelehnt");
    setReviewVerification(null);
    setVerifyNotes("");
    fetchData();
    setSubmitting(false);
  };

  const getConfidenceColor = (score: number) => {
    if (score >= 80) return "text-green-700 bg-green-100 border-green-300";
    if (score >= 50) return "text-yellow-700 bg-yellow-100 border-yellow-300";
    return "text-red-700 bg-red-100 border-red-300";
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
  const blockedCount = users.filter((u) => u.is_blocked).length;

  return (
    <AppShell backTo="/dashboard" title="Admin">
      <div className="px-4 pt-4 pb-6 max-w-lg mx-auto">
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
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-8">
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
            <Card>
              <CardContent className="pt-6 flex items-center gap-4">
                <Ban className="w-8 h-8 text-destructive" />
                <div>
                  <p className="text-2xl font-bold text-foreground">{blockedCount}</p>
                  <p className="text-sm text-muted-foreground">Gesperrt</p>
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
              <TabsTrigger value="verifications" className="gap-2">
                <Brain className="w-4 h-4" /> KI-Verifizierungen
                {verifications.filter(v => v.status === "ai_checked").length > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs px-1.5 py-0">
                    {verifications.filter(v => v.status === "ai_checked").length}
                  </Badge>
                )}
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
                            <TableHead>Dokumente</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Registriert</TableHead>
                            <TableHead className="text-right">Aktionen</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {users.map((u) => (
                            <TableRow key={u.user_id} className={u.is_blocked ? "opacity-60 bg-destructive/5" : ""}>
                              <TableCell className="font-medium">
                                {u.full_name || "–"}
                                {u.is_blocked && (
                                  <Badge variant="destructive" className="ml-2 text-[10px] px-1.5 py-0">
                                    Gesperrt
                                  </Badge>
                                )}
                              </TableCell>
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
                              <TableCell>
                                {u.roles.includes("fachkraft") ? (
                                  u.doc_total > 0 ? (
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {u.doc_validated > 0 && (
                                        <span className="inline-flex items-center gap-0.5 text-xs text-green-700">
                                          <CheckCircle2 className="w-3.5 h-3.5" /> {u.doc_validated}
                                        </span>
                                      )}
                                      {u.doc_pending > 0 && (
                                        <span className="inline-flex items-center gap-0.5 text-xs text-yellow-700">
                                          <AlertTriangle className="w-3.5 h-3.5" /> {u.doc_pending}
                                        </span>
                                      )}
                                      {u.doc_rejected > 0 && (
                                        <span className="inline-flex items-center gap-0.5 text-xs text-red-700">
                                          <XCircle className="w-3.5 h-3.5" /> {u.doc_rejected}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">Keine Dokumente</span>
                                  )
                                ) : (
                                  <span className="text-xs text-muted-foreground">–</span>
                                )}
                              </TableCell>
                              <TableCell>
                                {u.is_blocked ? (
                                  <Badge variant="destructive" className="text-xs">Gesperrt</Badge>
                                ) : (
                                  <Badge variant="outline" className="text-xs text-green-700 border-green-300">Aktiv</Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {new Date(u.created_at).toLocaleDateString("de-DE")}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1">
                                  {u.is_blocked ? (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-xs"
                                      onClick={() => setConfirmAction({ type: "unblock", user: u })}
                                    >
                                      Entsperren
                                    </Button>
                                  ) : (
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      title="Sperren"
                                      className="text-yellow-600 hover:text-yellow-700"
                                      onClick={() => setConfirmAction({ type: "block", user: u })}
                                    >
                                      <Ban className="w-4 h-4" />
                                    </Button>
                                  )}
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    title="Löschen"
                                    className="text-destructive hover:text-destructive"
                                    onClick={() => setConfirmAction({ type: "delete", user: u })}
                                  >
                                    <Trash2 className="w-4 h-4" />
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

            {/* AI Verifications Tab */}
            <TabsContent value="verifications">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Brain className="w-5 h-5" /> KI-Verifizierungen
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {verifications.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">Keine KI-Verifizierungen vorhanden.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Fachkraft</TableHead>
                            <TableHead>Qualifikation</TableHead>
                            <TableHead>Institution</TableHead>
                            <TableHead>Confidence</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Aktionen</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {verifications.map((v) => (
                            <TableRow key={v.id}>
                              <TableCell className="font-medium">
                                <div>
                                  <p>{v.sitter_name}</p>
                                  {v.full_name && <p className="text-xs text-muted-foreground">lt. Dokument: {v.full_name}</p>}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <p>{v.qualification_type || "–"}</p>
                                  {v.education_label && (
                                    <Badge variant="outline" className="text-[10px] mt-1 mr-1">
                                      📄 {v.education_label}
                                    </Badge>
                                  )}
                                  {v.document_category && (
                                    <Badge variant="secondary" className="text-[10px] mt-1">
                                      {v.document_category === "formal" ? "Diplom/Zertifikat" : "Arbeitszeugnis"}
                                    </Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <p className="text-sm">{v.issuing_institution || "–"}</p>
                                  {v.issue_date && <p className="text-xs text-muted-foreground">{v.issue_date}</p>}
                                </div>
                              </TableCell>
                              <TableCell>
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border ${getConfidenceColor(v.confidence_score)}`}>
                                  {v.confidence_score}%
                                </span>
                              </TableCell>
                              <TableCell>
                                <div className="space-y-1">
                                  {v.status === "ai_checked" && (
                                    <Badge variant="secondary" className="bg-blue-100 text-blue-800 border-blue-300">KI geprüft</Badge>
                                  )}
                                  {v.status === "verified" && (
                                    <Badge variant="secondary" className="bg-green-100 text-green-800 border-green-300">
                                      <BadgeCheck className="w-3 h-3 mr-1" /> {v.verified_by ? "Verifiziert" : "Auto-verifiziert"}
                                    </Badge>
                                  )}
                                  {v.status === "rejected" && (
                                    <Badge variant="destructive">{v.verified_by ? "Abgelehnt" : "Auto-abgelehnt"}</Badge>
                                  )}
                                  {v.education_match === false && (
                                    <Badge variant="destructive" className="bg-orange-100 text-orange-800 border-orange-300 flex items-center gap-1 w-fit">
                                      <AlertTriangle className="w-3 h-3" /> Ausbildung stimmt nicht überein
                                    </Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1">
                                  {v.file_path && (
                                    <Button size="icon" variant="ghost" title="Dokument ansehen" onClick={() => handlePreview(v.file_path!)}>
                                      <Eye className="w-4 h-4" />
                                    </Button>
                                  )}
                                  {(v.status === "ai_checked" || v.status === "rejected") && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => { setReviewVerification(v); setVerifyNotes(""); }}
                                    >
                                      {v.status === "rejected" ? "Override" : "Prüfen"}
                                    </Button>
                                  )}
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
          </Tabs>
      </div>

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

      {/* Confirm Action Dialog */}
      <Dialog open={!!confirmAction} onOpenChange={(o) => !o && setConfirmAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmAction?.type === "delete" && "Profil endgültig löschen?"}
              {confirmAction?.type === "block" && "Profil sperren?"}
              {confirmAction?.type === "unblock" && "Profil entsperren?"}
            </DialogTitle>
            <DialogDescription>
              {confirmAction?.type === "delete" && (
                <>Nutzer <strong>{confirmAction.user.full_name}</strong> und alle zugehörigen Daten werden unwiderruflich gelöscht.</>
              )}
              {confirmAction?.type === "block" && (
                <>Nutzer <strong>{confirmAction?.user.full_name}</strong> wird gesperrt und kann sich nicht mehr anmelden.</>
              )}
              {confirmAction?.type === "unblock" && (
                <>Nutzer <strong>{confirmAction?.user.full_name}</strong> wird wieder freigeschaltet.</>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmAction(null)}>Abbrechen</Button>
            {confirmAction?.type === "delete" && (
              <Button
                variant="destructive"
                disabled={submitting}
                onClick={() => handleDeleteUser(confirmAction.user)}
              >
                <Trash2 className="w-4 h-4 mr-1" />
                {submitting ? "Löschen…" : "Endgültig löschen"}
              </Button>
            )}
            {confirmAction?.type === "block" && (
              <Button
                variant="destructive"
                disabled={submitting}
                onClick={() => handleBlockToggle(confirmAction.user, true)}
              >
                <Ban className="w-4 h-4 mr-1" />
                {submitting ? "…" : "Sperren"}
              </Button>
            )}
            {confirmAction?.type === "unblock" && (
              <Button
                disabled={submitting}
                onClick={() => handleBlockToggle(confirmAction.user, false)}
              >
                {submitting ? "…" : "Entsperren"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Verification Review Dialog */}
      <Dialog open={!!reviewVerification} onOpenChange={(o) => !o && setReviewVerification(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>KI-Verifizierung prüfen</DialogTitle>
          </DialogHeader>
          {reviewVerification && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Name (lt. Dokument)</p>
                  <p className="font-medium">{reviewVerification.full_name || "–"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Qualifikation</p>
                  <p className="font-medium">{reviewVerification.qualification_type || "–"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Institution</p>
                  <p className="font-medium">{reviewVerification.issuing_institution || "–"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Ausstellungsdatum</p>
                  <p className="font-medium">{reviewVerification.issue_date || "–"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Dokumenttyp</p>
                  <Badge variant="secondary" className="text-xs mt-0.5">
                    {reviewVerification.document_category === "informal" ? "Arbeitszeugnis/Beurteilung" : "Diplom/Zertifikat"}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Confidence-Score:</span>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border ${getConfidenceColor(reviewVerification.confidence_score)}`}>
                  {reviewVerification.confidence_score}%
                </span>
              </div>
              {reviewVerification.education_match === false && (
                <div className="rounded-lg border border-orange-300 bg-orange-50 p-3 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-orange-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-orange-800">Ausbildung stimmt nicht überein</p>
                    <p className="text-xs text-orange-700">Das Dokument passt laut KI nicht zur angegebenen Ausbildung{reviewVerification.education_label ? ` "${reviewVerification.education_label}"` : ""}.</p>
                  </div>
                </div>
              )}
              {reviewVerification.ai_recommendation && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
                  <p className="text-xs font-semibold text-primary mb-1 flex items-center gap-1">
                    <Brain className="w-3.5 h-3.5" /> KI-Empfehlung
                  </p>
                  <p className="text-sm text-foreground">{reviewVerification.ai_recommendation}</p>
                </div>
              )}
              {reviewVerification.file_path && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handlePreview(reviewVerification.file_path!)}>
                    <Eye className="w-4 h-4 mr-1" /> Dokument ansehen
                  </Button>
                </div>
              )}
              <div>
                <label className="text-sm font-medium text-foreground">Admin-Notiz (optional)</label>
                <Textarea
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                  placeholder="Anmerkungen…"
                  className="mt-1"
                />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button
              variant="destructive"
              disabled={submitting}
              onClick={() => reviewVerification && handleRejectVerification(reviewVerification)}
            >
              <XCircle className="w-4 h-4 mr-1" />
              {submitting ? "…" : "Ablehnen"}
            </Button>
            <Button
              disabled={submitting}
              onClick={() => reviewVerification && handleVerify(reviewVerification)}
            >
              <BadgeCheck className="w-4 h-4 mr-1" />
              {submitting ? "…" : "Verifizieren ✓"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
};

export default Admin;
