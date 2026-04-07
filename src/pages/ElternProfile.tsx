import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import AppShell from "@/components/AppShell";
import {
  Plus, Trash2, Loader2, Baby, Camera, UserRound, ChevronDown, LogOut, FileText,
  CalendarCheck, Receipt, ClipboardList, Heart,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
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

const HEALTH_INSURANCE_OPTIONS = [
  "AOK", "TK (Techniker Krankenkasse)", "Barmer", "DAK-Gesundheit", "IKK classic",
  "KKH", "hkk", "Knappschaft", "BKK", "Sonstige",
];

const CARE_LEVELS_CHILD = [
  { value: 1, label: "Pflegegrad 1" }, { value: 2, label: "Pflegegrad 2" },
  { value: 3, label: "Pflegegrad 3" }, { value: 4, label: "Pflegegrad 4" },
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
  first_name: "", birth_year: null, diagnoses: [], communication_methods: [],
  mental_cognitive_needs: [], physical_medical_needs: [], notes: "", care_needs: [],
  health_insurance: "", insurance_number: "", care_level: null,
});

const ElternProfile = () => {
  const { user, profile, roles, signOut, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [children, setChildren] = useState<ChildForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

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

    const { data: kids } = await supabase.from("children").select("*").eq("parent_id", user.id).order("created_at");
    if (kids) {
      const childIds = kids.map((k) => k.id);
      const { data: allCareNeeds } = await supabase.from("child_care_needs").select("child_id, care_need_type").in("child_id", childIds.length > 0 ? childIds : ["none"]);
      setChildren(kids.map((k: any) => ({
        id: k.id, first_name: k.first_name, birth_year: k.birth_year, diagnoses: k.diagnoses,
        communication_methods: k.communication_methods, mental_cognitive_needs: k.mental_cognitive_needs,
        physical_medical_needs: k.physical_medical_needs, notes: k.notes ?? "",
        care_needs: allCareNeeds?.filter((cn) => cn.child_id === k.id).map((cn) => cn.care_need_type as CareNeedType) ?? [],
        health_insurance: k.health_insurance ?? "", insurance_number: k.insurance_number ?? "", care_level: k.care_level ?? null,
      })));
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!user || !profile) return;
    setSaving(true);
    await supabase.from("profiles").update({ full_name: fullName, bio, city, postal_code: postalCode }).eq("id", profile.id);
    for (const child of children) {
      let childId = child.id;
      if (child.id) {
        await supabase.from("children").update({
          first_name: child.first_name, birth_year: child.birth_year, diagnoses: child.diagnoses,
          communication_methods: child.communication_methods, mental_cognitive_needs: child.mental_cognitive_needs,
          physical_medical_needs: child.physical_medical_needs, notes: child.notes, health_insurance: child.health_insurance,
          insurance_number: child.insurance_number, care_level: child.care_level,
        } as any).eq("id", child.id);
      } else {
        const { data } = await supabase.from("children").insert({
          parent_id: user.id, first_name: child.first_name, birth_year: child.birth_year, diagnoses: child.diagnoses,
          communication_methods: child.communication_methods, mental_cognitive_needs: child.mental_cognitive_needs,
          physical_medical_needs: child.physical_medical_needs, notes: child.notes, health_insurance: child.health_insurance,
          insurance_number: child.insurance_number, care_level: child.care_level,
        } as any).select("id").single();
        if (data) { child.id = data.id; childId = data.id; }
      }
      if (childId) {
        await supabase.from("child_care_needs").delete().eq("child_id", childId);
        if (child.care_needs.length > 0) {
          await supabase.from("child_care_needs").insert(child.care_needs.map((cn) => ({ child_id: childId!, care_need_type: cn })));
        }
      }
    }
    toast({ title: "Profil gespeichert! ✨" });
    setSaving(false);
  };

  const addChild = () => setChildren([...children, emptyChild()]);
  const removeChild = async (index: number) => {
    const child = children[index];
    if (child.id) await supabase.from("children").delete().eq("id", child.id);
    setChildren(children.filter((_, i) => i !== index));
  };
  const updateChild = (index: number, updates: Partial<ChildForm>) => {
    setChildren(children.map((c, i) => i === index ? { ...c, ...updates } : c));
  };
  const toggleArrayItem = <T,>(arr: T[], item: T): T[] => arr.includes(item) ? arr.filter((v) => v !== item) : [...arr, item];

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !user || !profile) return;
    const file = e.target.files[0];
    if (!file.type.startsWith("image/")) { toast({ title: "Nur Bilddateien erlaubt", variant: "destructive" }); return; }
    setUploadingAvatar(true);
    const ext = file.name.split(".").pop();
    const filePath = `${user.id}/avatar.${ext}`;
    await supabase.storage.from("avatars").remove([filePath]);
    const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, file, { upsert: true });
    if (uploadError) { toast({ title: "Upload fehlgeschlagen", description: uploadError.message, variant: "destructive" }); setUploadingAvatar(false); return; }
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
    if (files && files.length > 0) await supabase.storage.from("avatars").remove(files.map((f) => `${user.id}/${f.name}`));
    await supabase.from("profiles").update({ avatar_url: null }).eq("id", profile.id);
    setAvatarUrl(null);
    toast({ title: "Profilbild entfernt" });
    setUploadingAvatar(false);
  };

  if (authLoading || loading) {
    return (
      <AppShell>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  const CHILD_COLORS = [
    { bg: "bg-amber-50", text: "text-amber-500" },
    { bg: "bg-sky-50", text: "text-sky-500" },
    { bg: "bg-violet-50", text: "text-violet-500" },
    { bg: "bg-emerald-50", text: "text-emerald-500" },
    { bg: "bg-rose-50", text: "text-rose-500" },
  ];

  return (
    <AppShell>
      <div className="px-4 lg:px-6 pt-4 pb-6 max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">

            {/* AVATAR & NAME — Sitter style */}
            <div className="flex flex-col items-center py-4 text-center">
              <div className="relative w-32 h-32 lg:w-48 lg:h-48 group">
                <div className="w-full h-full rounded-full overflow-hidden shadow-xl ring-4 ring-white bg-gradient-to-br from-rose-100 to-amber-100 flex items-center justify-center">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Profilbild" className="w-full h-full object-cover" />
                  ) : (
                    <UserRound className="w-16 h-16 lg:w-20 lg:h-20 text-white" />
                  )}
                  {uploadingAvatar && (
                    <div className="absolute inset-0 bg-background/60 flex items-center justify-center rounded-full">
                      <Loader2 className="w-6 h-6 animate-spin text-primary" />
                    </div>
                  )}
                </div>
                <label className="absolute inset-0 flex items-center justify-center bg-background/60 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                  <Camera className="w-6 h-6 text-foreground" />
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} disabled={uploadingAvatar} />
                </label>
              </div>
              <h2 className="text-2xl lg:text-3xl font-black text-foreground mt-4 lg:mt-6 tracking-tight">
                {fullName || "Dein Name"}
              </h2>
              {city && (
                <p className="text-sm text-muted-foreground mt-1">{city}{postalCode ? ` · ${postalCode}` : ""}</p>
              )}
              {avatarUrl && (
                <button onClick={handleAvatarDelete} disabled={uploadingAvatar} className="text-xs text-destructive hover:underline flex items-center gap-1 mt-2">
                  <Trash2 className="w-3 h-3" /> Bild entfernen
                </button>
              )}
            </div>

            {/* PERSÖNLICHE DATEN */}
            <Collapsible defaultOpen className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden">
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-6 hover:bg-slate-50 transition-colors group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-sky-50 flex items-center justify-center text-sky-500">
                    <UserRound className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-foreground text-lg">Persönliche Daten</h2>
                </div>
                <ChevronDown className="w-5 h-5 text-muted-foreground group-data-[state=open]:rotate-180 transition-transform" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 lg:px-6 pb-4 lg:pb-6">
                <div className="space-y-4">
                  <div>
                    <Label className="text-xs font-semibold">Name</Label>
                    <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs font-semibold">Stadt</Label>
                      <Input value={city} onChange={(e) => setCity(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold">PLZ</Label>
                      <Input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold">Über unsere Familie</Label>
                    <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} placeholder="Erzähle etwas über eure Familie..." />
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>

            {/* KINDER */}
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
                    <Heart className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-foreground text-lg">Kinder</h2>
                </div>
                <Button variant="outline" size="sm" onClick={addChild} className="rounded-full text-xs h-9 px-4">
                  <Plus className="w-3.5 h-3.5 mr-1" /> Hinzufügen
                </Button>
              </div>

              {children.length === 0 && (
                <div className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm p-8 text-center">
                  <Baby className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground mb-3">Noch kein Kind angelegt.</p>
                  <Button variant="outline" size="sm" className="rounded-full text-xs" onClick={addChild}>
                    <Plus className="w-3.5 h-3.5 mr-1" /> Kind hinzufügen
                  </Button>
                </div>
              )}

              {children.map((child, index) => {
                const color = CHILD_COLORS[index % CHILD_COLORS.length];
                return (
                  <Collapsible key={child.id ?? index} defaultOpen={children.length === 1} className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden">
                    <div className="flex items-center justify-between p-4 lg:p-6 pb-0 lg:pb-0">
                      <CollapsibleTrigger className="flex items-center gap-3 cursor-pointer group flex-1">
                        <div className={`w-10 h-10 rounded-full ${color.bg} flex items-center justify-center ${color.text}`}>
                          <Baby className="w-5 h-5" />
                        </div>
                        <h3 className="font-bold text-foreground text-lg">{child.first_name || `Kind ${index + 1}`}</h3>
                        <ChevronDown className="w-5 h-5 text-muted-foreground group-data-[state=open]:rotate-180 transition-transform" />
                      </CollapsibleTrigger>
                      <Button variant="ghost" size="icon" onClick={() => removeChild(index)} className="h-9 w-9 rounded-full">
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                    <CollapsibleContent className="p-4 lg:p-6 pt-3 lg:pt-3 space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs font-semibold">Vorname</Label>
                          <Input value={child.first_name} onChange={(e) => updateChild(index, { first_name: e.target.value })} />
                        </div>
                        <div>
                          <Label className="text-xs font-semibold">Geburtsjahr</Label>
                          <Input type="number" min={2000} max={new Date().getFullYear()} value={child.birth_year ?? ""} onChange={(e) => updateChild(index, { birth_year: e.target.value ? parseInt(e.target.value) : null })} />
                        </div>
                      </div>

                      {/* Abrechnungsdaten */}
                      <div className="bg-slate-50/80 rounded-2xl p-4 space-y-3">
                        <Label className="text-xs font-bold flex items-center gap-2 text-foreground">
                          <FileText className="w-4 h-4 text-primary" /> Abrechnungsdaten
                        </Label>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <Label className="text-[11px]">Krankenkasse</Label>
                            <Select value={child.health_insurance} onValueChange={(v) => updateChild(index, { health_insurance: v })}>
                              <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Wählen" /></SelectTrigger>
                              <SelectContent>{HEALTH_INSURANCE_OPTIONS.map((hi) => <SelectItem key={hi} value={hi}>{hi}</SelectItem>)}</SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="text-[11px]">Versichertennr.</Label>
                            <Input className="h-9 text-xs" value={child.insurance_number} onChange={(e) => updateChild(index, { insurance_number: e.target.value })} />
                          </div>
                        </div>
                        <div>
                          <Label className="text-[11px]">Pflegegrad</Label>
                          <Select value={child.care_level?.toString() ?? ""} onValueChange={(v) => updateChild(index, { care_level: v ? parseInt(v) : null })}>
                            <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Wählen" /></SelectTrigger>
                            <SelectContent>{CARE_LEVELS_CHILD.map((cl) => <SelectItem key={cl.value} value={cl.value.toString()}>{cl.label}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* Diagnosen */}
                      <div>
                        <Label className="text-xs font-semibold mb-2 block">Diagnosen</Label>
                        <div className="flex flex-wrap gap-2">
                          {DIAGNOSES.map((d) => (
                            <label key={d.value} className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border cursor-pointer transition-all ${child.diagnoses.includes(d.value) ? "border-primary/30 bg-primary/5 text-foreground" : "border-slate-100 bg-white text-muted-foreground"}`}>
                              <Checkbox className="w-3.5 h-3.5" checked={child.diagnoses.includes(d.value)} onCheckedChange={() => updateChild(index, { diagnoses: toggleArrayItem(child.diagnoses, d.value) })} />
                              {d.label}
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Kommunikation */}
                      <div>
                        <Label className="text-xs font-semibold mb-2 block">Kommunikation</Label>
                        <div className="flex flex-wrap gap-2">
                          {COMMUNICATION_METHODS.map((c) => (
                            <label key={c.value} className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border cursor-pointer transition-all ${child.communication_methods.includes(c.value) ? "border-primary/30 bg-primary/5 text-foreground" : "border-slate-100 bg-white text-muted-foreground"}`}>
                              <Checkbox className="w-3.5 h-3.5" checked={child.communication_methods.includes(c.value)} onCheckedChange={() => updateChild(index, { communication_methods: toggleArrayItem(child.communication_methods, c.value) })} />
                              {c.label}
                            </label>
                          ))}
                        </div>
                      </div>

                      <CareNeedsSelector selected={child.care_needs} onChange={(needs) => updateChild(index, { care_needs: needs })} />

                      <div>
                        <Label className="text-xs font-semibold">Notizen</Label>
                        <Textarea value={child.notes} onChange={(e) => updateChild(index, { notes: e.target.value })} rows={2} placeholder="Besonderheiten..." />
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}
            </div>

            {/* SAVE BUTTON */}
            <Button onClick={handleSave} disabled={saving} className="w-full rounded-2xl py-6 font-bold text-base shadow-md">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Profil speichern
            </Button>
          </div>

          {/* SIDEBAR — Quick Links */}
          <div className="lg:col-span-1 space-y-4">
            <div className="lg:sticky lg:top-20 space-y-4">

              {/* Quick Links as styled cards */}
              <Link to="/buchungen" className="flex items-center gap-3 bg-white rounded-[1.5rem] border border-slate-100 shadow-sm p-4 hover:bg-slate-50 transition-colors group">
                <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center text-orange-500 shrink-0">
                  <CalendarCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-sm">Meine Buchungen</h3>
                  <p className="text-[11px] text-muted-foreground">Übersicht & Status</p>
                </div>
              </Link>

              <Link to="/abrechnung" className="flex items-center gap-3 bg-white rounded-[1.5rem] border border-slate-100 shadow-sm p-4 hover:bg-slate-50 transition-colors group">
                <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-500 shrink-0">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-sm">Abrechnung & Pflegekasse</h3>
                  <p className="text-[11px] text-muted-foreground">Rechnungen & Erstattung</p>
                </div>
              </Link>

              <Link to="/antrag-verhinderungspflege" className="flex items-center gap-3 bg-white rounded-[1.5rem] border border-slate-100 shadow-sm p-4 hover:bg-slate-50 transition-colors group">
                <div className="w-10 h-10 rounded-full bg-violet-50 flex items-center justify-center text-violet-500 shrink-0">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-sm">Antrag Verhinderungspflege</h3>
                  <p className="text-[11px] text-muted-foreground">§39 SGB XI Antrag</p>
                </div>
              </Link>

              {/* Abmelden */}
              <Button variant="ghost" onClick={signOut} className="w-full rounded-2xl text-muted-foreground hover:text-destructive mt-4">
                <LogOut className="w-4 h-4 mr-2" /> Abmelden
              </Button>

              <div className="flex justify-center gap-4 text-[10px] text-muted-foreground pt-2">
                <Link to="/impressum" className="hover:underline">Impressum</Link>
                <Link to="/datenschutz" className="hover:underline">Datenschutz</Link>
                <Link to="/agb" className="hover:underline">AGB</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
};

export default ElternProfile;
