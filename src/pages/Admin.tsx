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
import { Progress } from "@/components/ui/progress"; // Falls vorhanden, sonst div
import { toast } from "sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
  Download,
  Users,
  FileText,
  Loader2,
  Shield,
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
} from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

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
  billing_status: string; // NEU
  sitter_profile_id: string | null;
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
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]); // NEU
  const [loadingData, setLoadingData] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // ... (Bestehende Dialog States beibehalten)

  const fetchData = async () => {
    setLoadingData(true);
    const [docsRes, profilesRes, rolesRes, sitterProfilesRes, verificationsRes, feedbackRes] = await Promise.all([
      supabase.from("sitter_documents").select("*"),
      supabase.from("profiles").select("id, user_id, full_name, city, created_at, is_blocked, billing_status"),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("sitter_profiles").select("id, profile_id"),
      supabase.from("sitter_verifications").select("*").order("created_at", { ascending: false }),
      supabase.from("feedback").select("*").order("created_at", { ascending: false }),
    ]);

    const docsList = (docsRes.data || []) as unknown as DocRow[];
    setDocs(docsList);
    setVerifications((verificationsRes.data || []) as unknown as VerificationRow[]);

    const profilesList = profilesRes.data || [];
    const rolesList = rolesRes.data || [];
    const sitterProfilesList = sitterProfilesRes.data || [];

    const rolesMap: Record<string, string[]> = {};
    rolesList.forEach((r) => {
      if (!rolesMap[r.user_id]) rolesMap[r.user_id] = [];
      rolesMap[r.user_id].push(r.role);
    });

    const sitterMap: Record<string, string> = {};
    sitterProfilesList.forEach((sp) => {
      sitterMap[sp.profile_id] = sp.id;
    });

    setUsers(
      profilesList.map((p) => {
        const userDocs = docsList.filter((d) => d.sitter_profile_id === sitterMap[p.id]);
        return {
          user_id: p.user_id,
          full_name: p.full_name,
          city: p.city,
          created_at: p.created_at,
          roles: rolesMap[p.user_id] || [],
          is_blocked: p.is_blocked,
          profile_id: p.id,
          billing_status: p.billing_status || "pioneer_free",
          sitter_profile_id: sitterMap[p.id] || null,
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

  // NEU: Pioneer Progress Kalkulation
  const pioneerGoal = 250;
  const currentPioneers = users.filter((u) => u.billing_status === "pioneer_free").length;
  const progressPercent = Math.min((currentPioneers / pioneerGoal) * 100, 100);

  return (
    <AppShell backTo="/dashboard" title="Admin">
      <div className="px-4 pt-4 pb-6 max-w-5xl mx-auto space-y-8">
        {/* Header Section mit "Mission 250" */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 bg-white p-6 rounded-2xl border border-border shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
              <h1 className="font-heading text-2xl font-bold">Hallo Papa-Gründer!</h1>
            </div>
            <p className="text-muted-foreground">Hier ist der Puls deiner Community.</p>
          </div>

          <div className="w-full md:w-72 space-y-2">
            <div className="flex justify-between text-sm font-medium">
              <span className="flex items-center gap-1">
                <TrendingUp className="w-4 h-4 text-mint-600" /> Mission 250
              </span>
              <span>
                {currentPioneers} / {pioneerGoal}
              </span>
            </div>
            <div className="h-3 w-full bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-mint-500 transition-all duration-1000 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Stats Cards */}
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
          <TabsList className="grid w-full grid-cols-4 mb-8">
            <TabsTrigger value="documents">Dokumente</TabsTrigger>
            <TabsTrigger value="users">Nutzer & Billing</TabsTrigger>
            <TabsTrigger value="verifications">KI-Check</TabsTrigger>
            <TabsTrigger value="feedback" className="relative">
              Feedback
              {feedback.filter((f) => f.status === "unread").length > 0 && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-rose-500 rounded-full border-2 border-white" />
              )}
            </TabsTrigger>
          </TabsList>

          {/* ... (TabsContent für documents und verifications wie in deinem Code) */}

          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle>Nutzerverwaltung & Pionier-Status</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Typ</TableHead>
                      <TableHead className="text-right">Aktionen</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.user_id}>
                        <TableCell className="font-medium">
                          {u.full_name}
                          <div className="text-[10px] text-muted-foreground">{u.city}</div>
                        </TableCell>
                        <TableCell>
                          {u.billing_status === "pioneer_free" ? (
                            <Badge className="bg-mint-100 text-mint-800 hover:bg-mint-100 border-mint-200">
                              🛡️ Pionier
                            </Badge>
                          ) : (
                            <Badge variant="outline">Regulär</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {u.roles.map((r) => (
                            <Badge key={r} variant="secondary" className="mr-1 text-[10px] capitalize">
                              {r}
                            </Badge>
                          ))}
                        </TableCell>
                        <TableCell className="text-right">{/* Deine Buttons zum Sperren/Löschen */}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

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
                          <span className="text-[10px] text-muted-foreground">
                            {new Date(f.created_at).toLocaleString("de-DE")}
                          </span>
                        </div>
                        <p className="text-sm text-foreground italic">"{f.message}"</p>
                        <div className="mt-3 flex justify-end">
                          <Button size="sm" variant="ghost" className="text-xs h-7">
                            Als gelesen markieren
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* ... (Deine Dialoge) */}
    </AppShell>
  );
};

export default Admin;
