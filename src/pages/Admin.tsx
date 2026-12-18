import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  isFuehrungszeugnis,
  latestValidUntil,
  profileReleasePatch,
  sightingInsert,
  sightingIsRecordable,
  utcToday,
} from "@/lib/fuehrungszeugnisSighting";
import {
  ADMIN_SITTER_RELEASE_BADGE,
  ADMIN_SITTER_RELEASE_COLUMN,
  FUEHRUNGSZEUGNIS_ADMIN_ARIA,
  FUEHRUNGSZEUGNIS_ADMIN_BUTTON,
  FUEHRUNGSZEUGNIS_CANCEL,
  FUEHRUNGSZEUGNIS_CONFIRM,
  FUEHRUNGSZEUGNIS_DIALOG_BODY,
  FUEHRUNGSZEUGNIS_DIALOG_TITLE,
  FUEHRUNGSZEUGNIS_ISSUE_HINT,
  FUEHRUNGSZEUGNIS_TOAST_DELETED,
} from "@/lib/verificationCopy";
import { saveSightingThenRemoveCopy } from "../../supabase/functions/_shared/fuehrungszeugnisCopy";
import {
  nachweisKindForDocument,
  nachweisSightingInsert,
  type SightingNachweisKind,
} from "@/lib/nachweisSighting";
import {
  NACHWEIS_ADMIN_ARIA,
  NACHWEIS_ADMIN_BUTTON,
  NACHWEIS_ERROR_TEXT,
  NACHWEIS_KIND_LABELS,
} from "@/lib/verificationCopy";
import NachweisSightingDialog, { type NachweisDialogValues } from "@/components/NachweisSightingDialog";
import AppShell from "@/components/AppShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AdminMeldungen from "@/components/AdminMeldungen";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fromPending } from "@/lib/pendingTables";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  FileCheck,
  FileX,
  Eye,
  Users,
  FileText,
  Loader2,
  Ban,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Brain,
  BadgeCheck,
  MessageSquare,
  Heart,
  TrendingUp,
  Star,
  ShieldCheck,
  Clock,
  RotateCcw,
  FlaskConical,
} from "lucide-react";

interface DocRow {
  id: string;
  sitter_profile_id: string;
  file_path: string;
  document_type: string;
  validation_status: string;
  validator_notes: string | null;
  created_at: string;
  updated_at: string;
  education_id: string | null;
  education_label: string | null;
  validated_at: string | null;
  copy_purged_at?: string | null;
}

interface SightingRow {
  id: string;
  sitter_profile_id: string;
  document_id: string | null;
  viewed_at: string;
  valid_until: string;
}

interface NachweisSightingListRow {
  id: string;
  sitter_profile_id: string;
  document_id: string | null;
  kind: SightingNachweisKind;
  outcome: "eingesehen" | "nicht_ausreichend";
  viewed_at: string;
}

interface VerificationRow {
  id: string;
  document_id: string;
  sitter_profile_id: string;
  status: string;
  confidence_score: number | null;
  ai_recommendation: string | null;
  qualification_type: string | null;
  issuing_institution: string | null;
  skills_summary: string | null;
  created_at: string;
  admin_notes: string | null;
  verified_at: string | null;
  verified_by: string | null;
  full_name: string | null;
  issue_date: string | null;
  education_match: boolean | null;
  document_category: string | null;
  verification_source: string;
}

interface UserRow {
  user_id: string;
  full_name: string;
  city: string | null;
  created_at: string;
  roles: string[];
  is_blocked: boolean;
  profile_id: string;
  billing_status: string;
  sitter_profile_id: string | null;
  is_verified: boolean | null;
  doc_total: number;
  doc_pending: number;
  doc_validated: number;
  doc_rejected: number;
}

interface FeedbackRow {
  id: string;
  user_id: string;
  user_name: string;
  message: string;
  created_at: string;
  status: string;
}

const Admin = () => {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();
  const isAdmin = roles.includes("admin");

  const [docs, setDocs] = useState<DocRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [verifications, setVerifications] = useState<VerificationRow[]>([]);
  const [sightings, setSightings] = useState<SightingRow[]>([]);
  const [nachweisSightings, setNachweisSightings] = useState<NachweisSightingListRow[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [userFilter, setUserFilter] = useState<"all" | "sitter" | "parent">("all");
  const [userSearch, setUserSearch] = useState("");
  const [docFilter, setDocFilter] = useState<"all" | "pending" | "validated" | "rejected" | "ai_checked">("all");
  const [verFilter, setVerFilter] = useState<"all" | "ai_checked" | "admin_confirmed" | "rejected">("all");

  // Document dialog
  const [docDialog, setDocDialog] = useState<{ doc: DocRow; action: "validate" | "reject" } | null>(null);
  const [docNotes, setDocNotes] = useState("");
  const [sightingDoc, setSightingDoc] = useState<DocRow | null>(null);
  const [sightingViewedOn, setSightingViewedOn] = useState("");
  const [sightingValidUntil, setSightingValidUntil] = useState("");
  const [purgeErrors, setPurgeErrors] = useState<Record<string, string>>({});
  const [nachweisDoc, setNachweisDoc] = useState<{ doc: DocRow; kind: SightingNachweisKind } | null>(null);

  // Verification detail dialog
  const [verDetail, setVerDetail] = useState<VerificationRow | null>(null);

  // Delete confirm
  const [deleteUser, setDeleteUser] = useState<UserRow | null>(null);

  // Test-Reset confirm (Eltern-Daten löschen)
  const [resetUser, setResetUser] = useState<UserRow | null>(null);

  // Demo-Daten löschen
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoPreview, setDemoPreview] = useState<{
    sitters: { id: string; full_name: string }[];
    counts: Record<string, number>;
  } | null>(null);

  // Name mapping
  const [sitterNameMap, setSitterNameMap] = useState<Record<string, string>>({});

  const fetchData = async () => {
    setLoadingData(true);
    const [docsRes, profilesRes, rolesRes, sitterProfilesRes, verificationsRes, feedbackRes, sightingsRes, releaseRes, nachweisRes] = await Promise.all([
      supabase.from("sitter_documents").select("*"),
      supabase.rpc("list_profiles_for_admin"),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("sitter_profiles").select("id, profile_id"),
      supabase.from("sitter_verifications").select("*").order("created_at", { ascending: false }),
      supabase.from("feedback").select("*").order("created_at", { ascending: false }),
      fromPending("fuehrungszeugnis_sightings").select("id, sitter_profile_id, document_id, viewed_at, valid_until"),
      fromPending("sitter_verification_effective").select("sitter_profile_id, is_verified"),
      fromPending("sitter_nachweis_sightings").select("id, sitter_profile_id, document_id, kind, outcome, viewed_at"),
    ]);

    const docsList = (docsRes.data || []) as unknown as DocRow[];
    setDocs(docsList);
    setSightings((sightingsRes.data || []) as SightingRow[]);
    setNachweisSightings((nachweisRes.data || []) as NachweisSightingListRow[]);
    setVerifications((verificationsRes.data || []) as unknown as VerificationRow[]);

    const profilesList = profilesRes.data || [];
    const rolesList = rolesRes.data || [];
    const sitterProfilesList = sitterProfilesRes.data || [];

    const rolesMap: Record<string, string[]> = {};
    rolesList.forEach((r) => {
      if (!rolesMap[r.user_id]) rolesMap[r.user_id] = [];
      rolesMap[r.user_id].push(r.role);
    });

    const currentRelease = new Set(
      (releaseRes.data || [])
        .filter((row) => row.is_verified === true)
        .map((row) => row.sitter_profile_id),
    );
    const sitterMap: Record<string, { id: string; is_verified: boolean | null }> = {};
    sitterProfilesList.forEach((sp) => {
      sitterMap[sp.profile_id] = { id: sp.id, is_verified: currentRelease.has(sp.id) };
    });

    // sitter_profile_id → full_name for doc/verification display
    const nameMap: Record<string, string> = {};
    profilesList.forEach((p) => {
      const sp = sitterMap[p.id];
      if (sp) nameMap[sp.id] = p.full_name;
    });
    setSitterNameMap(nameMap);

    setUsers(
      profilesList.map((p) => {
        const sp = sitterMap[p.id];
        const sitterProfileId = sp?.id || null;
        const userDocs = docsList.filter((d) => d.sitter_profile_id === sitterProfileId);
        return {
          user_id: p.user_id,
          full_name: p.full_name,
          city: p.city,
          created_at: p.created_at,
          roles: rolesMap[p.user_id] || [],
          is_blocked: p.is_blocked,
          profile_id: p.id,
          billing_status: p.billing_status || "pioneer_free",
          sitter_profile_id: sitterProfileId,
          is_verified: sp?.is_verified ?? null,
          doc_total: userDocs.length,
          doc_pending: userDocs.filter((d) => d.validation_status === "pending").length,
          doc_validated: userDocs.filter((d) => d.validation_status === "validated").length,
          doc_rejected: userDocs.filter((d) => d.validation_status === "rejected").length,
        } as UserRow;
      }),
    );

    setFeedback((feedbackRes.data || []) as unknown as FeedbackRow[]);
    setLoadingData(false);
  };

  useEffect(() => {
    if (!isAdmin) return;
    fetchData();
  }, [isAdmin]);

  // --- Actions ---

  const handleBlockUser = async (u: UserRow) => {
    setSubmitting(true);
    const newBlocked = !u.is_blocked;
    const { error } = await supabase.from("profiles").update({ is_blocked: newBlocked }).eq("id", u.profile_id);
    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      toast.success(newBlocked ? "Nutzer gesperrt" : "Nutzer entsperrt");
      fetchData();
    }
    setSubmitting(false);
  };

  const handleDeleteUser = async () => {
    if (!deleteUser) return;
    setSubmitting(true);
    const { data, error } = await supabase.functions.invoke("delete-user", {
      body: { userId: deleteUser.user_id },
    });
    if (error) {
      toast.error("Fehler beim Löschen: " + error.message);
    } else if (data?.error) {
      toast.error("Fehler beim Löschen: " + data.error);
    } else {
      toast.success("Nutzer vollständig gelöscht");
      if (data?.partialErrors?.length) {
        console.warn("delete-user partial errors:", data.partialErrors);
      }
      fetchData();
    }
    setDeleteUser(null);
    setSubmitting(false);
  };

  const handleResetParentData = async () => {
    if (!resetUser) return;
    setSubmitting(true);
    try {
      const parentId = resetUser.user_id;

      // 1. billing_submissions via billing_history
      const { data: bhRows } = await supabase
        .from("billing_history")
        .select("id")
        .eq("parent_id", parentId);
      const bhIds = (bhRows || []).map((r) => r.id);
      if (bhIds.length > 0) {
        await supabase.from("billing_submissions").delete().in("billing_history_id", bhIds);
      }

      // 2. reviews
      await supabase.from("reviews").delete().eq("parent_id", parentId);

      // 3. billing_cancellations
      await supabase.from("billing_cancellations").delete().eq("parent_id", parentId);

      // 4. billing_history
      await supabase.from("billing_history").delete().eq("parent_id", parentId);

      // 5. manual_trackings
      await supabase.from("manual_trackings").delete().eq("parent_id", parentId);

      // 6. bookings (RLS erlaubt aktuell kein DELETE → wir versuchen UPDATE auf cancelled-Stub fallback)
      const { error: bookErr } = await supabase.from("bookings").delete().eq("parent_id", parentId);
      if (bookErr) {
        console.warn("Bookings konnten nicht gelöscht werden:", bookErr.message);
      }

      // 7. Profil-Felder zurücksetzen
      await supabase
        .from("profiles")
        .update({
          external_spent: 0,
          budget_boost_active: false,
        })
        .eq("id", resetUser.profile_id);

      try {
        const { logAccess } = await import("@/lib/auditLog");
        await logAccess("test_reset_parent_data" as any, "profile" as any, resetUser.profile_id, {
          parent_name: resetUser.full_name,
        });
      } catch {
        /* Audit-Log darf den Reset nicht blockieren */
      }

      toast.success(`Test-Daten von ${resetUser.full_name} wurden zurückgesetzt.`);
      fetchData();
    } catch (e: any) {
      toast.error("Fehler beim Reset: " + (e?.message || "Unbekannt"));
    } finally {
      setResetUser(null);
      setSubmitting(false);
    }
  };

  const openDemoDialog = async () => {
    setDemoOpen(true);
    setDemoPreview(null);
    setDemoLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("delete-demo-data", {
        body: { mode: "preview" },
      });
      if (error) throw error;
      setDemoPreview({ sitters: data.sitters || [], counts: data.counts || {} });
    } catch (e: any) {
      toast.error("Vorschau fehlgeschlagen: " + (e?.message || "Unbekannt"));
      setDemoOpen(false);
    } finally {
      setDemoLoading(false);
    }
  };

  const handleDeleteDemo = async () => {
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("delete-demo-data", {
        body: { mode: "delete" },
      });
      if (error) throw error;
      if (data?.errors?.length) {
        toast.warning(`Teilweise gelöscht (${data.deleted_auth_users} Auth-User). Fehler: ${data.errors.join("; ")}`);
      } else {
        toast.success(`Demo-Daten gelöscht (${data.deleted_auth_users} Sitter entfernt).`);
      }
      setDemoOpen(false);
      setDemoPreview(null);
      fetchData();
    } catch (e: any) {
      toast.error("Löschen fehlgeschlagen: " + (e?.message || "Unbekannt"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDocAction = async () => {
    if (!docDialog) return;
    setSubmitting(true);
    const newStatus = docDialog.action === "validate" ? "validated" : "rejected";
    const { error } = await supabase
      .from("sitter_documents")
      .update({
        validation_status: newStatus as any,
        validator_notes: docNotes || null,
        validated_at: new Date().toISOString(),
      })
      .eq("id", docDialog.doc.id);
    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      toast.success(newStatus === "validated" ? "Als eingesehen vermerkt" : "Dokument abgelehnt");
      fetchData();
    }
    setDocDialog(null);
    setDocNotes("");
    setSubmitting(false);
  };

  const handleVerificationConfirm = async (v: VerificationRow) => {
    setSubmitting(true);
    const { error } = await supabase
      .from("sitter_verifications")
      .update({
        status: "admin_confirmed",
        verified_by: user?.id || null,
        verified_at: new Date().toISOString(),
      })
      .eq("id", v.id);
    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      const release = profileReleasePatch(
        latestValidUntil(sightings, v.sitter_profile_id),
        utcToday(),
      );
      if (!release) {
        toast.error("Eintrag bestätigt. Sitter nicht freigegeben: kein Führungszeugnis mit gültig bis heute oder später.");
        fetchData();
        setSubmitting(false);
        return;
      }
      await supabase
        .from("sitter_profiles")
        .update(release)
        .eq("id", v.sitter_profile_id);

      // Audit-Log: Admin hat Sitter manuell freigegeben
      try {
        const { logAccess } = await import("@/lib/auditLog");
        await logAccess("approve_sitter_document", "sitter_profile", v.sitter_profile_id, {
          verification_id: v.id,
          confidence: v.confidence_score,
        });
      } catch {
        /* Audit-Log darf die Freigabe nicht blockieren */
      }

      toast.success("Sitter manuell freigegeben");
      fetchData();
    }
    setSubmitting(false);
  };

  const openSighting = (doc: DocRow) => {
    setSightingDoc(doc);
    setSightingViewedOn(utcToday());
    setSightingValidUntil("");
  };

  const handleFuehrungszeugnisSighting = async () => {
    if (!sightingDoc) return;
    const check = sightingIsRecordable({
      viewedOn: sightingViewedOn,
      validUntil: sightingValidUntil,
    });
    if (check.ok === false) {
      toast.error(check.reason === "valid_before_viewed"
        ? "Gültig bis liegt vor dem Datum der Einsicht."
        : "Bitte eingesehen am und gültig bis angeben.");
      return;
    }
    const insert = sightingInsert({
      sitterProfileId: sightingDoc.sitter_profile_id,
      documentId: sightingDoc.id,
      viewedOn: sightingViewedOn,
      validUntil: sightingValidUntil,
      recordedBy: user?.id || null,
    });
    setSubmitting(true);
    const doc = sightingDoc;
    const outcome = await saveSightingThenRemoveCopy({
      save: async () => {
        const { error } = await fromPending(insert.table).insert(insert.row);
        if (error) return { ok: false, error: error.message };
        return { ok: true };
      },
      removeCopy: async () => {
        const { data, error } = await supabase.functions.invoke("purge-fuehrungszeugnis-copies", {
          body: { mode: "sighting", document_id: doc.id },
        });
        if (error) return { ok: false, error: error.message };
        if (!data?.file_deleted) return { ok: false, error: data?.error || "delete_failed" };
        return { ok: true };
      },
    });
    if (!outcome.saved) {
      toast.error("Fehler: " + (outcome.saveError || "Speichern fehlgeschlagen"));
      setSubmitting(false);
      return;
    }
    try {
      const { logAccess } = await import("@/lib/auditLog");
      await logAccess("approve_sitter_document", "sitter_profile", doc.sitter_profile_id, {
        document_id: doc.id,
        viewed_at: sightingViewedOn,
        valid_until: sightingValidUntil,
        file_deleted: outcome.fileDeleted,
      });
    } catch {
      /* Audit-Log darf den Sichtvermerk nicht blockieren */
    }
    const release = profileReleasePatch(sightingValidUntil, utcToday());
    if (!release) {
      toast.success("Führungszeugnis erfasst. Sitter nicht freigegeben: gültig bis liegt vor heute.");
    } else {
      const { error: profileError } = await supabase
        .from("sitter_profiles")
        .update(release)
        .eq("id", sightingDoc.sitter_profile_id);
      if (profileError) {
        toast.error("Erfasst, Freigabe abgelehnt: " + profileError.message);
      } else {
        toast.success("Führungszeugnis erfasst. Sitter freigegeben.");
      }
    }
    if (outcome.fileDeleted) {
      setPurgeErrors((prev) => {
        const next = { ...prev };
        delete next[doc.id];
        return next;
      });
      toast.success(FUEHRUNGSZEUGNIS_TOAST_DELETED);
    } else {
      const message = outcome.deleteError || "unbekannt";
      setPurgeErrors((prev) => ({ ...prev, [doc.id]: message }));
      toast.error("Sichtvermerk gespeichert. Die Datei konnte nicht gelöscht werden: " + message);
    }
    setSightingDoc(null);
    fetchData();
    setSubmitting(false);
  };

  const retryPurge = async (doc: DocRow) => {
    setSubmitting(true);
    const { data, error } = await supabase.functions.invoke("purge-fuehrungszeugnis-copies", {
      body: { mode: "sighting", document_id: doc.id },
    });
    if (error || !data?.file_deleted) {
      const message = error?.message || data?.error || "Löschen fehlgeschlagen";
      setPurgeErrors((prev) => ({ ...prev, [doc.id]: message }));
      toast.error("Datei nicht gelöscht: " + message);
    } else {
      setPurgeErrors((prev) => {
        const next = { ...prev };
        delete next[doc.id];
        return next;
      });
      toast.success(FUEHRUNGSZEUGNIS_TOAST_DELETED);
      fetchData();
    }
    setSubmitting(false);
  };

  /** Ausweis, Praxis, Ausbildung (#77): Vermerk speichern, dann Datei löschen. */
  const handleNachweisSighting = async (values: NachweisDialogValues) => {
    if (!nachweisDoc) return;
    const { doc } = nachweisDoc;
    const insert = nachweisSightingInsert({
      ...values,
      sitterProfileId: doc.sitter_profile_id,
      documentId: doc.id,
      today: utcToday(),
      recordedBy: user?.id || null,
    });
    if (insert.ok === false) {
      toast.error(NACHWEIS_ERROR_TEXT[insert.error] || "Bitte die Angaben vervollständigen.");
      return;
    }
    setSubmitting(true);
    const outcome = await saveSightingThenRemoveCopy({
      save: async () => {
        const { error } = await fromPending(insert.table).insert(insert.row);
        if (error) return { ok: false, error: error.message };
        return { ok: true };
      },
      removeCopy: async () => {
        const { data, error } = await supabase.functions.invoke("purge-fuehrungszeugnis-copies", {
          body: { mode: "sighting", document_id: doc.id },
        });
        if (error) return { ok: false, error: error.message };
        if (!data?.file_deleted) return { ok: false, error: data?.error || "delete_failed" };
        return { ok: true };
      },
    });
    if (!outcome.saved) {
      toast.error("Fehler: " + (outcome.saveError || "Speichern fehlgeschlagen"));
      setSubmitting(false);
      return;
    }
    // Alte Ansichten lesen validation_status. Der Vermerk ist die Quelle.
    await supabase
      .from("sitter_documents")
      .update({
        validation_status: (insert.row.outcome === "eingesehen" ? "validated" : "rejected") as any,
        validated_at: new Date().toISOString(),
      })
      .eq("id", doc.id);
    toast.success(
      insert.row.outcome === "eingesehen"
        ? `${NACHWEIS_KIND_LABELS[insert.row.kind]} eingesehen.`
        : `${NACHWEIS_KIND_LABELS[insert.row.kind]}: nicht ausreichend vermerkt.`,
    );
    if (outcome.fileDeleted) {
      setPurgeErrors((prev) => {
        const next = { ...prev };
        delete next[doc.id];
        return next;
      });
      toast.success(FUEHRUNGSZEUGNIS_TOAST_DELETED);
    } else {
      const message = outcome.deleteError || "unbekannt";
      setPurgeErrors((prev) => ({ ...prev, [doc.id]: message }));
      toast.error("Vermerk gespeichert. Die Datei konnte nicht gelöscht werden: " + message);
    }
    setNachweisDoc(null);
    fetchData();
    setSubmitting(false);
  };

  const handleFeedbackRead = async (id: string) => {
    await supabase.from("feedback").update({ status: "read" }).eq("id", id);
    fetchData();
  };

  // Privater Bucket: nur ein kurzer signierter Link, kein öffentlicher.
  const getDocFileUrl = async (filePath: string) => {
    const { data, error } = await supabase.storage.from("sitter-documents").createSignedUrl(filePath, 60);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  };

  const openSitterDoc = async (doc: DocRow) => {
    try {
      const { logAccess } = await import("@/lib/auditLog");
      await logAccess("view_sitter_certificate", "sitter_document", doc.id, {
        document_type: doc.document_type,
        sitter_profile_id: doc.sitter_profile_id,
      });
    } catch {
      /* Audit-Log darf das Öffnen nicht blockieren */
    }
    const tab = window.open("", "_blank");
    const url = await getDocFileUrl(doc.file_path);
    if (!url) {
      tab?.close();
      toast.error("Datei konnte nicht geöffnet werden.");
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.open(url, "_blank", "noopener");
    }
  };

  // --- Computed ---
  const pioneerGoal = 250;
  const currentPioneers = users.filter((u) => u.billing_status === "pioneer_free").length;
  const progressPercent = Math.min((currentPioneers / pioneerGoal) * 100, 100);

  const filteredUsers = users.filter((u) => {
    if (userFilter === "sitter" && !u.sitter_profile_id) return false;
    if (userFilter === "parent" && u.sitter_profile_id) return false;
    if (userSearch) {
      const q = userSearch.toLowerCase();
      if (!u.full_name.toLowerCase().includes(q) && !(u.city || "").toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const filteredDocs = docs.filter((d) => docFilter === "all" || d.validation_status === docFilter);
  const filteredVerifications = verifications.filter((v) => verFilter === "all" || v.status === verFilter);

  const docStatusBadge = (status: string) => {
    if (status === "validated") return <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">✅ Eingesehen</Badge>;
    if (status === "rejected") return <Badge className="bg-rose-100 text-rose-800 border-rose-200">❌ Abgelehnt</Badge>;
    if (status === "ai_checked") return <Badge className="bg-blue-100 text-blue-800 border-blue-200">🤖 KI-Vorschlag</Badge>;
    return <Badge className="bg-amber-100 text-amber-800 border-amber-200">⏳ Offen</Badge>;
  };

  const confidenceBadge = (score: number | null) => {
    if (score === null) return <span className="text-muted-foreground">—</span>;
    if (score >= 80) return <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">{score}%</Badge>;
    if (score >= 50) return <Badge className="bg-amber-100 text-amber-800 border-amber-200">{score}%</Badge>;
    return <Badge className="bg-rose-100 text-rose-800 border-rose-200">{score}%</Badge>;
  };

  if (loading || loadingData) {
    return (
      <AppShell backTo="/dashboard" title="Admin">
        <div className="flex justify-center items-center py-24">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </AppShell>
    );
  }

  if (!isAdmin) {
    return (
      <AppShell backTo="/dashboard" title="Admin">
        <div className="text-center py-24 text-muted-foreground">Kein Zugriff.</div>
      </AppShell>
    );
  }

  return (
    <AppShell backTo="/dashboard" title="Admin">
      <div className="px-4 pt-4 pb-6 max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 bg-white p-6 rounded-2xl border border-border shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
              <h1 className="font-heading text-2xl font-bold">Hallo Papa-Gründer!</h1>
            </div>
            <p className="text-muted-foreground">Hier ist der Puls deiner Community.</p>
            <div className="flex flex-wrap gap-2 mt-2">
              <Button variant="outline" size="sm" onClick={() => navigate("/admin/audit-log")}>
                <ShieldCheck className="w-4 h-4 mr-1" /> Audit-Log (DSGVO)
              </Button>
              <Button variant="outline" size="sm" onClick={openDemoDialog} className="text-rose-700 border-rose-200 hover:bg-rose-50">
                <FlaskConical className="w-4 h-4 mr-1" /> Demo-Daten löschen
              </Button>
            </div>
          </div>
          <div className="w-full md:w-72 space-y-2">
            <div className="flex justify-between text-sm font-medium">
              <span className="flex items-center gap-1">
                <TrendingUp className="w-4 h-4 text-mint-600" /> Mission 250
              </span>
              <span>{currentPioneers} / {pioneerGoal}</span>
            </div>
            <div className="h-3 w-full bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-mint-500 transition-all duration-1000 ease-out" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-mint-50/50 border-mint-100">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <Users className="w-5 h-5 text-mint-600" />
                <div>
                  <p className="text-2xl font-bold text-mint-900">{users.length}</p>
                  <p className="text-xs text-mint-700 font-medium">Nutzer gesamt</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-rose-50/50 border-rose-100">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <Star className="w-5 h-5 text-rose-600" />
                <div>
                  <p className="text-2xl font-bold text-rose-900">{currentPioneers}</p>
                  <p className="text-xs text-rose-700 font-medium">Pioniere</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-blue-600" />
                <div>
                  <p className="text-2xl font-bold">{docs.filter((d) => d.validation_status === "pending").length}</p>
                  <p className="text-xs text-muted-foreground font-medium">Offene Dokus</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <MessageSquare className="w-5 h-5 text-amber-600" />
                <div>
                  <p className="text-2xl font-bold">{feedback.filter((f) => f.status === "unread").length}</p>
                  <p className="text-xs text-muted-foreground font-medium">Neue Nachrichten</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="documents" className="w-full">
          <TabsList className="grid w-full grid-cols-5 mb-8">
            <TabsTrigger value="documents">Dokumente</TabsTrigger>
            <TabsTrigger value="users">Nutzer</TabsTrigger>
            <TabsTrigger value="verifications">KI-Check</TabsTrigger>
            <TabsTrigger value="feedback" className="relative">
              Feedback
              {feedback.filter((f) => f.status === "unread").length > 0 && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-rose-500 rounded-full border-2 border-white" />
              )}
            </TabsTrigger>
            <TabsTrigger value="meldungen">Meldungen</TabsTrigger>
          </TabsList>

          <TabsContent value="meldungen">
            <AdminMeldungen />
          </TabsContent>

          {/* ============ DOCUMENTS TAB ============ */}
          <TabsContent value="documents">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <CardTitle>Dokumente einsehen</CardTitle>
                  <div className="flex gap-2 flex-wrap">
                    {([["all", "Alle"], ["pending", "⏳ Offen"], ["ai_checked", "🤖 KI-Vorschlag"], ["validated", "✅ Eingesehen"], ["rejected", "❌ Abgelehnt"]] as const).map(([key, label]) => (
                      <Button key={key} size="sm" variant={docFilter === key ? "default" : "outline"} onClick={() => setDocFilter(key as any)} className="text-xs h-7">
                        {label}
                      </Button>
                    ))}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {filteredDocs.length === 0 ? (
                  <p className="text-center py-12 text-muted-foreground">Keine Dokumente vorhanden.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sitter</TableHead>
                        <TableHead>Typ</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Datum</TableHead>
                        <TableHead className="text-right">Aktionen</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDocs.map((d) => (
                        <TableRow key={d.id}>
                          <TableCell className="font-medium">{sitterNameMap[d.sitter_profile_id] || "—"}</TableCell>
                          <TableCell className="capitalize text-sm">{d.document_type}</TableCell>
                          <TableCell>{docStatusBadge(d.validation_status)}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(d.created_at).toLocaleDateString("de-DE")}
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            {!d.copy_purged_at && (
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openSitterDoc(d)}>
                                <Eye className="w-4 h-4" />
                              </Button>
                            )}
                            {isFuehrungszeugnis(d.document_type, d.education_label, d.file_path) ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 text-xs"
                                  aria-label={FUEHRUNGSZEUGNIS_ADMIN_ARIA}
                                  onClick={() => openSighting(d)}
                                >
                                  {FUEHRUNGSZEUGNIS_ADMIN_BUTTON}
                                </Button>
                                {!d.copy_purged_at && sightings.some((s) => s.document_id === d.id) && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 text-xs text-rose-700"
                                    disabled={submitting}
                                    onClick={() => retryPurge(d)}
                                  >
                                    Erneut löschen
                                  </Button>
                                )}
                                {purgeErrors[d.id] && (
                                  <p className="text-xs text-rose-700 mt-1 max-w-[16rem] ml-auto">{purgeErrors[d.id]}</p>
                                )}
                              </>
                            ) : nachweisKindForDocument(d.document_type, d.education_label, d.file_path) ? (
                              <>
                                {!d.copy_purged_at && !nachweisSightings.some((s) => s.document_id === d.id) && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 text-xs"
                                    aria-label={NACHWEIS_ADMIN_ARIA}
                                    onClick={() => setNachweisDoc({
                                      doc: d,
                                      kind: nachweisKindForDocument(d.document_type, d.education_label, d.file_path) as SightingNachweisKind,
                                    })}
                                  >
                                    {NACHWEIS_ADMIN_BUTTON}
                                  </Button>
                                )}
                                {(() => {
                                  const seen = nachweisSightings.filter((s) => s.document_id === d.id);
                                  if (seen.length === 0) return null;
                                  const last = seen[seen.length - 1];
                                  return (
                                    <span className="text-xs text-muted-foreground">
                                      {last.outcome === "eingesehen" ? "Eingesehen" : "Nicht ausreichend"} am{" "}
                                      {new Date(last.viewed_at).toLocaleDateString("de-DE")}
                                    </span>
                                  );
                                })()}
                                {!d.copy_purged_at && nachweisSightings.some((s) => s.document_id === d.id) && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 text-xs text-rose-700"
                                    disabled={submitting}
                                    onClick={() => retryPurge(d)}
                                  >
                                    Erneut löschen
                                  </Button>
                                )}
                                {purgeErrors[d.id] && (
                                  <p className="text-xs text-rose-700 mt-1 max-w-[16rem] ml-auto">{purgeErrors[d.id]}</p>
                                )}
                              </>
                            ) : (
                              <>
                                {d.validation_status !== "validated" && (
                                  <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600" onClick={() => { setDocDialog({ doc: d, action: "validate" }); setDocNotes(""); }}>
                                    <FileCheck className="w-4 h-4" />
                                  </Button>
                                )}
                                {d.validation_status !== "rejected" && (
                                  <Button size="icon" variant="ghost" className="h-8 w-8 text-rose-600" onClick={() => { setDocDialog({ doc: d, action: "reject" }); setDocNotes(""); }}>
                                    <FileX className="w-4 h-4" />
                                  </Button>
                                )}
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============ USERS TAB ============ */}
          <TabsContent value="users">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <CardTitle>Nutzerverwaltung</CardTitle>
                  <div className="flex gap-2">
                    {(["all", "sitter", "parent"] as const).map((f) => (
                      <Button key={f} size="sm" variant={userFilter === f ? "default" : "outline"} onClick={() => setUserFilter(f)} className="text-xs h-7">
                        {f === "all" ? "Alle" : f === "sitter" ? "Sitter" : "Eltern"}
                      </Button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Name oder Stadt suchen…"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="mt-3 w-full sm:w-64 px-3 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>{ADMIN_SITTER_RELEASE_COLUMN}</TableHead>
                      <TableHead>Typ</TableHead>
                      <TableHead className="text-right">Aktionen</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((u) => (
                      <TableRow key={u.user_id} className={u.is_blocked ? "opacity-50" : ""}>
                        <TableCell className="font-medium">
                          {u.full_name}
                          <div className="text-xs text-muted-foreground">{u.city}</div>
                        </TableCell>
                        <TableCell>
                          {u.is_blocked ? (
                            <Badge className="bg-rose-100 text-rose-800 border-rose-200">🚫 Gesperrt</Badge>
                          ) : u.billing_status === "pioneer_free" ? (
                            <Badge className="bg-mint-100 text-mint-800 hover:bg-mint-100 border-mint-200">🛡️ Pionier</Badge>
                          ) : (
                            <Badge variant="outline">Regulär</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {u.sitter_profile_id ? (
                            u.is_verified ? (
                              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
                                <ShieldCheck className="w-3 h-3 mr-1" /> {ADMIN_SITTER_RELEASE_BADGE}
                              </Badge>
                            ) : (
                              <Badge className="bg-amber-100 text-amber-800 border-amber-200">
                                <Clock className="w-3 h-3 mr-1" /> Offen
                              </Badge>
                            )
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {u.roles.map((r) => (
                            <Badge key={r} variant="secondary" className="mr-1 text-xs capitalize">{r}</Badge>
                          ))}
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          {!u.sitter_profile_id && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-blue-600"
                              onClick={() => setResetUser(u)}
                              disabled={submitting}
                              title="Test-Reset: Buchungen & Abrechnungen löschen"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            className={`h-8 w-8 ${u.is_blocked ? "text-emerald-600" : "text-amber-600"}`}
                            onClick={() => handleBlockUser(u)}
                            disabled={submitting}
                            title={u.is_blocked ? "Entsperren" : "Sperren"}
                          >
                            <Ban className="w-4 h-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-rose-600"
                            onClick={() => setDeleteUser(u)}
                            disabled={submitting}
                            title="Löschen"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============ VERIFICATIONS TAB ============ */}
          <TabsContent value="verifications">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <CardTitle className="flex items-center gap-2">
                    <Brain className="w-5 h-5" /> KI-Dokumentencheck
                  </CardTitle>
                  <div className="flex gap-2 flex-wrap">
                    {([["all", "Alle"], ["ai_checked", "🤖 KI-Vorschlag"], ["admin_confirmed", "✅ Bestätigt"], ["rejected", "❌ Abgelehnt"]] as const).map(([key, label]) => (
                      <Button key={key} size="sm" variant={verFilter === key ? "default" : "outline"} onClick={() => setVerFilter(key as any)} className="text-xs h-7">
                        {label}
                      </Button>
                    ))}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {filteredVerifications.length === 0 ? (
                  <p className="text-center py-12 text-muted-foreground">Keine Einträge für diesen Filter.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sitter</TableHead>
                        <TableHead>Qualifikation</TableHead>
                        <TableHead>Confidence</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Aktionen</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredVerifications.map((v) => (
                        <TableRow key={v.id}>
                          <TableCell className="font-medium">{sitterNameMap[v.sitter_profile_id] || v.full_name || "—"}</TableCell>
                          <TableCell className="text-sm">{v.qualification_type || "—"}</TableCell>
                          <TableCell>{confidenceBadge(v.confidence_score)}</TableCell>
                          <TableCell>
                            {v.status === "admin_confirmed" ? (
                              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 mr-1" /> Bestätigt
                              </Badge>
                            ) : v.status === "ai_checked" ? (
                              <Badge className="bg-blue-100 text-blue-800 border-blue-200">🤖 KI-Vorschlag</Badge>
                            ) : (
                              <Badge variant="outline">{v.status}</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setVerDetail(v)} title="Details">
                              <Eye className="w-4 h-4" />
                            </Button>
                            {v.status !== "admin_confirmed" && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-emerald-600"
                                onClick={() => handleVerificationConfirm(v)}
                                disabled={submitting}
                                title="Bestätigen"
                              >
                                <BadgeCheck className="w-4 h-4" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============ FEEDBACK TAB ============ */}
          <TabsContent value="feedback">
            <Card>
              <CardHeader>
                <CardTitle>Deine direkte Leitung (Feedback)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {feedback.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      Noch keine Nachrichten von deiner Community.
                    </div>
                  ) : (
                    feedback.map((f) => (
                      <div
                        key={f.id}
                        className={`p-4 rounded-xl border ${f.status === "unread" ? "bg-mint-50/30 border-mint-100" : "bg-white"}`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-bold text-sm">{f.user_name}</span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(f.created_at).toLocaleString("de-DE")}
                          </span>
                        </div>
                        <p className="text-sm text-foreground italic">"{f.message}"</p>
                        {f.status === "unread" && (
                          <div className="mt-3 flex justify-end">
                            <Button size="sm" variant="ghost" className="text-xs h-7" onClick={() => handleFeedbackRead(f.id)}>
                              Als gelesen markieren
                            </Button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* ============ DIALOGS ============ */}

      {/* Document validate/reject dialog */}
      <Dialog open={!!docDialog} onOpenChange={() => setDocDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{docDialog?.action === "validate" ? "Als eingesehen vermerken" : "Dokument ablehnen"}</DialogTitle>
            <DialogDescription>
              {docDialog?.doc && `${sitterNameMap[docDialog.doc.sitter_profile_id] || "Sitter"} – ${docDialog.doc.document_type}`}
            </DialogDescription>
          </DialogHeader>
          <Textarea placeholder="Notizen (optional)" value={docNotes} onChange={(e) => setDocNotes(e.target.value)} rows={3} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDocDialog(null)}>Abbrechen</Button>
            <Button
              onClick={handleDocAction}
              disabled={submitting}
              className={docDialog?.action === "validate" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"}
            >
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {docDialog?.action === "validate" ? "Eingesehen" : "Ablehnen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!sightingDoc} onOpenChange={() => setSightingDoc(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{FUEHRUNGSZEUGNIS_DIALOG_TITLE}</DialogTitle>
            <DialogDescription>
              {FUEHRUNGSZEUGNIS_DIALOG_BODY} {FUEHRUNGSZEUGNIS_ISSUE_HINT} Gültig bis höchstens 5 Jahre nach dem Ausstellungsdatum setzen.
            </DialogDescription>
          </DialogHeader>
          <label className="block text-sm">
            Eingesehen am
            <input
              type="date"
              value={sightingViewedOn}
              onChange={(e) => setSightingViewedOn(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
            />
          </label>
          <label className="block text-sm">
            Gültig bis
            <input
              type="date"
              value={sightingValidUntil}
              onChange={(e) => setSightingValidUntil(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
            />
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSightingDoc(null)}>{FUEHRUNGSZEUGNIS_CANCEL}</Button>
            <Button onClick={handleFuehrungszeugnisSighting} disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {FUEHRUNGSZEUGNIS_CONFIRM}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <NachweisSightingDialog
        open={!!nachweisDoc}
        kind={nachweisDoc?.kind ?? null}
        sitterName={nachweisDoc ? sitterNameMap[nachweisDoc.doc.sitter_profile_id] || "Sitter" : ""}
        today={utcToday()}
        submitting={submitting}
        onOpenFile={() => { if (nachweisDoc) openSitterDoc(nachweisDoc.doc); }}
        onCancel={() => setNachweisDoc(null)}
        onSave={handleNachweisSighting}
      />

      {/* Delete user confirm dialog */}
      <Dialog open={!!deleteUser} onOpenChange={() => setDeleteUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nutzer wirklich löschen?</DialogTitle>
            <DialogDescription>
              <strong>{deleteUser?.full_name}</strong>: Dieser Nutzer wird vollständig und unwiderruflich gelöscht (DSGVO Art. 17). Fortfahren?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteUser(null)}>Abbrechen</Button>
            <Button variant="destructive" onClick={handleDeleteUser} disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Endgültig löschen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Test-Reset confirm dialog (Eltern) */}
      <Dialog open={!!resetUser} onOpenChange={() => setResetUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-blue-600" />
              Test-Reset durchführen?
            </DialogTitle>
            <DialogDescription>
              Für <strong>{resetUser?.full_name}</strong> werden <strong>alle Buchungen, Abrechnungen, manuellen Erfassungen, Stornos und Bewertungen</strong> gelöscht.
              Außerdem werden <em>external_spent</em> und der Booster-Status auf 0 zurückgesetzt.
              <br /><br />
              Stammdaten (Profil, Kinder, Pflegegrad, Wizard-Status) bleiben erhalten.
              <br /><br />
              <span className="text-rose-600 font-medium">Diese Aktion ist nicht rückgängig zu machen.</span>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetUser(null)}>Abbrechen</Button>
            <Button onClick={handleResetParentData} disabled={submitting} className="bg-blue-600 hover:bg-blue-700">
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Daten zurücksetzen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!verDetail} onOpenChange={() => setVerDetail(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>KI-Check Details</DialogTitle>
          </DialogHeader>
          {verDetail && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div><span className="text-muted-foreground">Sitter:</span> <strong>{sitterNameMap[verDetail.sitter_profile_id] || verDetail.full_name || "—"}</strong></div>
                <div><span className="text-muted-foreground">Confidence:</span> {confidenceBadge(verDetail.confidence_score)}</div>
                <div><span className="text-muted-foreground">Qualifikation:</span> {verDetail.qualification_type || "—"}</div>
                <div><span className="text-muted-foreground">Institution:</span> {verDetail.issuing_institution || "—"}</div>
                <div><span className="text-muted-foreground">Ausstelldatum:</span> {verDetail.issue_date || "—"}</div>
                <div><span className="text-muted-foreground">Kategorie:</span> {verDetail.document_category || "—"}</div>
                <div><span className="text-muted-foreground">Education Match:</span> {verDetail.education_match ? "✅ Ja" : "❌ Nein"}</div>
                <div><span className="text-muted-foreground">Quelle:</span> {verDetail.verification_source}</div>
              </div>
              {verDetail.ai_recommendation && (
                <div>
                  <p className="text-muted-foreground mb-1">KI-Empfehlung:</p>
                  <p className="p-3 bg-secondary rounded-lg">{verDetail.ai_recommendation}</p>
                </div>
              )}
              {verDetail.skills_summary && (
                <div>
                  <p className="text-muted-foreground mb-1">Skills-Zusammenfassung:</p>
                  <p className="p-3 bg-secondary rounded-lg">{verDetail.skills_summary}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      {/* Demo-Daten löschen */}
      <Dialog open={demoOpen} onOpenChange={(o) => { if (!o) { setDemoOpen(false); setDemoPreview(null); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-rose-600" />
              Demo-Daten löschen
            </DialogTitle>
            <DialogDescription>
              Entfernt alle Profile mit dem Präfix <code className="px-1 bg-muted rounded">[DEMO]</code> samt
              Sitter-Profilen, Kompetenzen, Verfügbarkeiten, Buchungen, Bewertungen, Favoriten und Auth-Logins.
            </DialogDescription>
          </DialogHeader>

          {demoLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : demoPreview ? (
            <div className="space-y-4 text-sm">
              {demoPreview.sitters.length === 0 ? (
                <p className="text-center py-6 text-muted-foreground">Keine Demo-Profile gefunden.</p>
              ) : (
                <>
                  <div>
                    <p className="font-medium mb-2">{demoPreview.sitters.length} Demo-Sitter werden gelöscht:</p>
                    <ul className="list-disc pl-5 space-y-0.5 text-muted-foreground max-h-40 overflow-auto">
                      {demoPreview.sitters.map((s) => (
                        <li key={s.id}>{s.full_name}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-medium mb-2">Abhängige Datensätze:</p>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      {Object.entries(demoPreview.counts)
                        .filter(([, v]) => v > 0)
                        .map(([k, v]) => (
                          <div key={k} className="flex justify-between">
                            <span className="text-muted-foreground">{k}</span>
                            <span className="font-mono">{v}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                  <p className="text-xs text-rose-600 font-medium">
                    Diese Aktion ist nicht rückgängig zu machen.
                  </p>
                </>
              )}
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => { setDemoOpen(false); setDemoPreview(null); }}>
              Abbrechen
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteDemo}
              disabled={submitting || demoLoading || !demoPreview || demoPreview.sitters.length === 0}
            >
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Endgültig löschen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
};

export default Admin;
