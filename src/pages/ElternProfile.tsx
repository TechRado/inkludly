import { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import ParentLayout from "@/components/ParentLayout";
import { Plus, Trash2, Loader2, Baby, Heart, FileText, Camera, UserRound } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import MyBookingsList from "@/components/MyBookingsList";
import CompletedBookingsList from "@/components/CompletedBookingsList";
import type { Database } from "@/integrations/supabase/types";
import CareNeedsSelector, { type CareNeedType } from "@/components/CareNeedsSelector";

type DiagnosisType = Database["public"]["Enums"]["diagnosis_type"];
type CommunicationType = Database["public"]["Enums"]["communication_type"];

const DIAGNOSES: { value: DiagnosisType; label: string }[] = [
  { value: "autismus", label: "Autismus-Spektrum" },
  { value: "adhs", label: "ADHS" },
  { value: "down_syndrom", label: "Down-Syndrom" },
  { value: "koerperliche_behinderung", label: "Körperliche Behinderung" },
  { value: "geistige_behinderung", label: "Geistige Behinderung" },
  { value: "sonstige", label: "Sonstige" },
];

const COMMUNICATION_METHODS: { value: CommunicationType; label: string }[] = [
  { value: "verbal", label: "Verbal" },
  { value: "nonverbal", label: "Nonverbal" },
  { value: "talker", label: "Talker / UK-Gerät" },
  { value: "gebaerden", label: "Gebärden" },
];

const MENTAL_COGNITIVE_OPTIONS = [
  "Reizschutz / Reizreduktion",
  "Strukturhilfe / Tagesablauf",
  "Meltdown-Begleitung",
  "Emotionsregulation",
  "Soziale Begleitung",
  "Aufmerksamkeitssteuerung",
];

const PHYSICAL_MEDICAL_OPTIONS = [
  "Grundpflege (Waschen, Anziehen)",
  "Mobilität / Transfer",
  "Medikamentengabe",
  "Nahrungsaufnahme / Sonde",
  "Lagerung / Positionswechsel",
  "Begleitung bei Anfällen",
];

const HEALTH_INSURANCE_OPTIONS = [
  "AOK", "TK (Techniker Krankenkasse)", "Barmer", "DAK-Gesundheit", "IKK classic",
  "KKH", "hkk", "Knappschaft", "BKK", "Sonstige",
];

const CARE_LEVELS_CHILD = [
  { value: 1, label: "Pflegegrad 1" },
  { value: 2, label: "Pflegegrad 2" },
  { value: 3, label: "Pflegegrad 3" },
  { value: 4, label: "Pflegegrad 4" },
  { value: 5, label: "Pflegegrad 5" },
];

interface ChildForm {
  id?: string;
  first_name: string;
  birth_year: number | null;
  diagnoses: DiagnosisType[];
  communication_methods: CommunicationType[];
  mental_cognitive_needs: string[];
  physical_medical_needs: string[];
  notes: string;
  care_needs: CareNeedType[];
  health_insurance: string;
  insurance_number: string;
  care_level: number | null;
}

const emptyChild = (): ChildForm => ({
  first_name: "",
  birth_year: null,
  diagnoses: [],
  communication_methods: [],
  mental_cognitive_needs: [],
  physical_medical_needs: [],
  notes: "",
  care_needs: [],
  health_insurance: "",
  insurance_number: "",
  care_level: null,
});

const ElternProfile = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [children, setChildren] = useState<ChildForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [confirmedBookingsTotal, setConfirmedBookingsTotal] = useState(0);

  // Profile form
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    if (!roles.includes("eltern")) { navigate("/"); return; }
    fetchData();
  }, [user, roles, authLoading]);

  const fetchData = async () => {
    if (!user || !profile) return;
    setLoading(true);

    setFullName(profile.full_name);
    setBio(profile.bio ?? "");
    setCity(profile.city ?? "");
    setPostalCode(profile.postal_code ?? "");
    setAvatarUrl(profile.avatar_url ?? null);

    const { data: kids } = await supabase
      .from("children")
      .select("*")
      .eq("parent_id", user.id)
      .order("created_at");

    if (kids) {
      // Fetch care needs for all children
      const childIds = kids.map((k) => k.id);
      const { data: allCareNeeds } = await supabase
        .from("child_care_needs")
        .select("child_id, care_need_type")
        .in("child_id", childIds.length > 0 ? childIds : ["none"]);

      setChildren(kids.map((k: any) => ({
        id: k.id,
        first_name: k.first_name,
        birth_year: k.birth_year,
        diagnoses: k.diagnoses,
        communication_methods: k.communication_methods,
        mental_cognitive_needs: k.mental_cognitive_needs,
        physical_medical_needs: k.physical_medical_needs,
        notes: k.notes ?? "",
        care_needs: allCareNeeds?.filter((cn) => cn.child_id === k.id).map((cn) => cn.care_need_type as CareNeedType) ?? [],
        health_insurance: k.health_insurance ?? "",
        insurance_number: k.insurance_number ?? "",
        care_level: k.care_level ?? null,
      })));
    }

    // Fetch confirmed/completed bookings for budget display
    const { data: confirmedBk } = await supabase
      .from("bookings")
      .select("sitter_earnings, total_price, hourly_rate_at_booking, start_time, end_time, platform_fee")
      .eq("parent_id", user.id)
      .in("status", ["confirmed", "completed"]);

    if (confirmedBk) {
      const total = confirmedBk.reduce((sum, b: any) => {
        // Use sitter_earnings if available, otherwise fallback
        if (b.sitter_earnings != null) return sum + Number(b.sitter_earnings);
        const rate = b.hourly_rate_at_booking ?? 0;
        const [sh, sm] = (b.start_time || "0:0").split(":").map(Number);
        const [eh, em] = (b.end_time || "0:0").split(":").map(Number);
        const hours = Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
        return sum + rate * hours;
      }, 0);
      setConfirmedBookingsTotal(total);
    }

    setLoading(false);
  };

  const handleSave = async () => {
    if (!user || !profile) return;
    setSaving(true);

    // Update profile
    await supabase.from("profiles").update({
      full_name: fullName, bio, city, postal_code: postalCode,
    }).eq("id", profile.id);

    // Upsert children
    for (const child of children) {
      let childId = child.id;
      if (child.id) {
        await supabase.from("children").update({
          first_name: child.first_name,
          birth_year: child.birth_year,
          diagnoses: child.diagnoses,
          communication_methods: child.communication_methods,
          mental_cognitive_needs: child.mental_cognitive_needs,
          physical_medical_needs: child.physical_medical_needs,
          notes: child.notes,
          health_insurance: child.health_insurance,
          insurance_number: child.insurance_number,
          care_level: child.care_level,
        } as any).eq("id", child.id);
      } else {
        const { data } = await supabase.from("children").insert({
          parent_id: user.id,
          first_name: child.first_name,
          birth_year: child.birth_year,
          diagnoses: child.diagnoses,
          communication_methods: child.communication_methods,
          mental_cognitive_needs: child.mental_cognitive_needs,
          physical_medical_needs: child.physical_medical_needs,
          notes: child.notes,
          health_insurance: child.health_insurance,
          insurance_number: child.insurance_number,
          care_level: child.care_level,
        } as any).select("id").single();
        if (data) {
          child.id = data.id;
          childId = data.id;
        }
      }

      // Save care needs
      if (childId) {
        await supabase.from("child_care_needs").delete().eq("child_id", childId);
        if (child.care_needs.length > 0) {
          await supabase.from("child_care_needs").insert(
            child.care_needs.map((cn) => ({ child_id: childId!, care_need_type: cn }))
          );
        }
      }
    }

    toast({ title: "Profil gespeichert!" });
    setSaving(false);
  };

  const addChild = () => setChildren([...children, emptyChild()]);

  const removeChild = async (index: number) => {
    const child = children[index];
    if (child.id) {
      await supabase.from("children").delete().eq("id", child.id);
    }
    setChildren(children.filter((_, i) => i !== index));
  };

  const updateChild = (index: number, updates: Partial<ChildForm>) => {
    setChildren(children.map((c, i) => i === index ? { ...c, ...updates } : c));
  };

  const toggleArrayItem = <T,>(arr: T[], item: T): T[] =>
    arr.includes(item) ? arr.filter((v) => v !== item) : [...arr, item];

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !user || !profile) return;
    const file = e.target.files[0];
    if (!file.type.startsWith("image/")) {
      toast({ title: "Nur Bilddateien erlaubt", variant: "destructive" });
      return;
    }
    setUploadingAvatar(true);
    const ext = file.name.split(".").pop();
    const filePath = `${user.id}/avatar.${ext}`;
    await supabase.storage.from("avatars").remove([filePath]);
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(filePath, file, { upsert: true });
    if (uploadError) {
      toast({ title: "Upload fehlgeschlagen", description: uploadError.message, variant: "destructive" });
      setUploadingAvatar(false);
      return;
    }
    const { data: publicUrlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
    const newUrl = publicUrlData.publicUrl + "?t=" + Date.now();
    await supabase.from("profiles").update({ avatar_url: newUrl }).eq("id", profile.id);
    setAvatarUrl(newUrl);
    toast({ title: "Profilbild aktualisiert!" });
    setUploadingAvatar(false);
  };

  const handleAvatarDelete = async () => {
    if (!user || !profile) return;
    setUploadingAvatar(true);
    const { data: files } = await supabase.storage.from("avatars").list(user.id);
    if (files && files.length > 0) {
      await supabase.storage.from("avatars").remove(files.map((f) => `${user.id}/${f.name}`));
    }
    await supabase.from("profiles").update({ avatar_url: null }).eq("id", profile.id);
    setAvatarUrl(null);
    toast({ title: "Profilbild entfernt" });
    setUploadingAvatar(false);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="mb-8">
            <h1 className="font-heading text-3xl font-bold text-foreground">Mein Eltern-Profil</h1>
            <p className="text-muted-foreground mt-1">Verwalte dein Profil und die Angaben zu deinem Kind.</p>
          </div>

          {/* Personal Info */}
          <div className="bg-card rounded-xl p-6 border border-border mb-6">
            <h2 className="font-heading font-semibold text-foreground mb-4">Persönliche Daten</h2>
            
            {/* Avatar */}
            <div className="flex items-center gap-4 mb-6">
              <div className="relative group">
                <div className="w-20 h-20 rounded-full overflow-hidden bg-muted flex items-center justify-center border-2 border-border">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Profilbild" className="w-full h-full object-cover" />
                  ) : (
                    <UserRound className="w-8 h-8 text-muted-foreground" />
                  )}
                  {uploadingAvatar && (
                    <div className="absolute inset-0 bg-background/60 flex items-center justify-center rounded-full">
                      <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    </div>
                  )}
                </div>
                <label className="absolute inset-0 flex items-center justify-center bg-background/60 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                  <Camera className="w-5 h-5 text-foreground" />
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} disabled={uploadingAvatar} />
                </label>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Profilbild</p>
                <p className="text-xs text-muted-foreground">Klicke auf das Bild zum Ändern</p>
                {avatarUrl && (
                  <button onClick={handleAvatarDelete} disabled={uploadingAvatar} className="text-xs text-destructive hover:underline flex items-center gap-1">
                    <Trash2 className="w-3 h-3" /> Entfernen
                  </button>
                )}
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="fullName">Vollständiger Name</Label>
                <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="city">Stadt</Label>
                <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="postalCode">PLZ</Label>
                <Input id="postalCode" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
              </div>
            </div>
            <div className="mt-4">
              <Label htmlFor="bio">Über unsere Familie</Label>
              <Textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} placeholder="Optional: Erzähle kurz etwas über eure Situation..." />
            </div>
          </div>

          {/* Children */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-xl font-semibold text-foreground flex items-center gap-2">
                <Baby className="w-5 h-5 text-primary" />
                Kinder
              </h2>
              <Button variant="outline" size="sm" onClick={addChild}>
                <Plus className="w-4 h-4 mr-1" />
                Kind hinzufügen
              </Button>
            </div>

            {children.length === 0 && (
              <div className="bg-card rounded-xl p-8 border border-border text-center">
                <Baby className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">Noch kein Kind angelegt.</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={addChild}>
                  <Plus className="w-4 h-4 mr-1" />
                  Kind hinzufügen
                </Button>
              </div>
            )}

            {children.map((child, index) => (
              <div key={child.id ?? index} className="bg-card rounded-xl p-6 border border-border space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading font-semibold text-foreground">
                    {child.first_name || `Kind ${index + 1}`}
                  </h3>
                  <Button variant="ghost" size="icon" onClick={() => removeChild(index)}>
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Vorname</Label>
                    <Input value={child.first_name} onChange={(e) => updateChild(index, { first_name: e.target.value })} />
                  </div>
                  <div>
                    <Label>Geburtsjahr</Label>
                    <Input type="number" min={2000} max={new Date().getFullYear()} value={child.birth_year ?? ""} onChange={(e) => updateChild(index, { birth_year: e.target.value ? parseInt(e.target.value) : null })} />
                  </div>
                </div>

                {/* Abrechnungsdaten */}
                <div className="bg-muted/50 rounded-lg p-4 space-y-4">
                  <Label className="mb-1 block text-sm font-semibold flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    Abrechnungsdaten (für Pflegekasse)
                  </Label>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-xs">Krankenkasse</Label>
                      <Select value={child.health_insurance} onValueChange={(v) => updateChild(index, { health_insurance: v })}>
                        <SelectTrigger>
                          <SelectValue placeholder="Krankenkasse wählen" />
                        </SelectTrigger>
                        <SelectContent>
                          {HEALTH_INSURANCE_OPTIONS.map((hi) => (
                            <SelectItem key={hi} value={hi}>{hi}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Versichertennummer</Label>
                      <Input value={child.insurance_number} onChange={(e) => updateChild(index, { insurance_number: e.target.value })} placeholder="z.B. A123456789" />
                    </div>
                    <div>
                      <Label className="text-xs">Pflegegrad</Label>
                      <Select value={child.care_level?.toString() ?? ""} onValueChange={(v) => updateChild(index, { care_level: v ? parseInt(v) : null })}>
                        <SelectTrigger>
                          <SelectValue placeholder="Pflegegrad wählen" />
                        </SelectTrigger>
                        <SelectContent>
                          {CARE_LEVELS_CHILD.map((cl) => (
                            <SelectItem key={cl.value} value={cl.value.toString()}>{cl.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Diagnoses */}
                <div>
                  <Label className="mb-2 block">Diagnosen</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {DIAGNOSES.map((d) => (
                      <label key={d.value} className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-sm transition-colors ${
                        child.diagnoses.includes(d.value) ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                      }`}>
                        <Checkbox
                          checked={child.diagnoses.includes(d.value)}
                          onCheckedChange={() => updateChild(index, { diagnoses: toggleArrayItem(child.diagnoses, d.value) })}
                        />
                        {d.label}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Communication Methods */}
                <div>
                  <Label className="mb-2 block">Kommunikationsart</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {COMMUNICATION_METHODS.map((c) => (
                      <label key={c.value} className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-sm transition-colors ${
                        child.communication_methods.includes(c.value) ? "border-sage bg-sage/5" : "border-border hover:border-sage/30"
                      }`}>
                        <Checkbox
                          checked={child.communication_methods.includes(c.value)}
                          onCheckedChange={() => updateChild(index, { communication_methods: toggleArrayItem(child.communication_methods, c.value) })}
                        />
                        {c.label}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Mental/Cognitive Needs */}
                <div>
                  <Label className="mb-2 block flex items-center gap-2">
                    <Heart className="w-4 h-4 text-primary" />
                    Mentale / Kognitive Begleitung
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {MENTAL_COGNITIVE_OPTIONS.map((opt) => (
                      <label key={opt} className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-sm transition-colors ${
                        child.mental_cognitive_needs.includes(opt) ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                      }`}>
                        <Checkbox
                          checked={child.mental_cognitive_needs.includes(opt)}
                          onCheckedChange={() => updateChild(index, { mental_cognitive_needs: toggleArrayItem(child.mental_cognitive_needs, opt) })}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Physical/Medical Needs */}
                <div>
                  <Label className="mb-2 block flex items-center gap-2">
                    <Plus className="w-4 h-4 text-sage" />
                    Physische / Medizinische Hilfe
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PHYSICAL_MEDICAL_OPTIONS.map((opt) => (
                      <label key={opt} className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-sm transition-colors ${
                        child.physical_medical_needs.includes(opt) ? "border-sage bg-sage/5" : "border-border hover:border-sage/30"
                      }`}>
                        <Checkbox
                          checked={child.physical_medical_needs.includes(opt)}
                          onCheckedChange={() => updateChild(index, { physical_medical_needs: toggleArrayItem(child.physical_medical_needs, opt) })}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Care Needs */}
                <div>
                  <CareNeedsSelector
                    title="Besondere Bedürfnisse meines Kindes"
                    selected={child.care_needs}
                    onChange={(needs) => updateChild(index, { care_needs: needs })}
                  />
                </div>

                {/* Notes */}
                <div>
                  <Label>Zusätzliche Hinweise</Label>
                  <Textarea
                    value={child.notes}
                    onChange={(e) => updateChild(index, { notes: e.target.value })}
                    rows={2}
                    placeholder="z.B. besondere Bedürfnisse, Trigger, Lieblingsbeschäftigungen..."
                  />
                </div>
              </div>
            ))}
          </div>

          {/* My Bookings */}
          {user && <MyBookingsList parentId={user.id} />}

          {/* Completed Bookings */}
          {user && <CompletedBookingsList role="parent" id={user.id} />}

          {/* VP-Antrag Link */}
          <Link
            to="/antrag-verhinderungspflege"
            className="flex items-center gap-3 p-4 bg-card rounded-xl border border-border hover:border-primary/30 transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <FileText className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Antrag Verhinderungspflege (§ 39 SGB XI)</p>
              <p className="text-xs text-muted-foreground">PDF-Antrag erstellen und herunterladen</p>
            </div>
          </Link>

          {/* Budget-Übersicht */}
          <div className="bg-card rounded-xl p-5 border border-border mb-4">
            <div className="flex items-center gap-2 mb-3">
              <Receipt className="w-5 h-5 text-primary" />
              <h3 className="font-heading font-semibold text-foreground">Abrechenbares Budget für die Pflegekasse</h3>
            </div>
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-muted-foreground">Bestätigte Termine {new Date().getFullYear()}</span>
              <span className={`font-bold ${confirmedBookingsTotal >= 1612 ? "text-destructive" : confirmedBookingsTotal >= 1400 ? "text-yellow-600" : "text-sage"}`}>
                {confirmedBookingsTotal.toFixed(2)} € / 1.612,00 €
              </span>
            </div>
            <Progress
              value={Math.min((confirmedBookingsTotal / 1612) * 100, 100)}
              className={`h-2.5 ${confirmedBookingsTotal >= 1612 ? "[&>div]:bg-destructive" : confirmedBookingsTotal >= 1400 ? "[&>div]:bg-yellow-500" : "[&>div]:bg-sage"}`}
            />
            <p className="text-[11px] text-muted-foreground mt-2">
              Summe aller bestätigten und abgeschlossenen Termine (Sitter-Lohn, ohne Service-Gebühr).
            </p>
          </div>

          <Link
            to="/abrechnung"
            className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/30 transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-sage/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-sage" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Abrechnungs-Assistent</p>
              <p className="text-xs text-muted-foreground">Leistungsnachweise für die Pflegekasse erstellen</p>
            </div>
          </Link>

          <Button onClick={handleSave} disabled={saving} className="w-full mt-6">
            {saving ? "Speichern..." : "Profil speichern"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ElternProfile;
