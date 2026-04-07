import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import {
  User as UserIcon,
  Baby,
  Heart,
  Shield,
  MapPin,
  LogOut,
  Loader2,
  ChevronDown,
  Plus,
  Pencil,
  Save,
  MessageCircle,
  FileText,
  Upload,
  X,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { Database } from "@/integrations/supabase/types";

type DiagnosisType = Database["public"]["Enums"]["diagnosis_type"];
type CommunicationType = Database["public"]["Enums"]["communication_type"];

const DIAGNOSIS_LABELS: Record<string, string> = {
  autismus: "Autismus",
  adhs: "ADHS",
  down_syndrom: "Down-Syndrom",
  koerperliche_behinderung: "Körperliche Behinderung",
  geistige_behinderung: "Geistige Behinderung",
  sonstige: "Sonstige",
};

const COMMUNICATION_LABELS: Record<string, string> = {
  nonverbal: "Nonverbal",
  verbal: "Verbal",
  talker: "Talker",
  gebaerden: "Gebärden",
};

interface ChildRow {
  id: string;
  first_name: string;
  birth_year: number | null;
  care_level: number | null;
  diagnoses: DiagnosisType[];
  communication_methods: CommunicationType[];
  health_insurance: string | null;
  insurance_number: string | null;
  notes: string | null;
}

const ElternProfile = () => {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Profile state
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Children
  const [children, setChildren] = useState<ChildRow[]>([]);

  // Loading
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);

  // Add child dialog
  const [addChildOpen, setAddChildOpen] = useState(false);
  const [newChildName, setNewChildName] = useState("");
  const [newChildYear, setNewChildYear] = useState("");
  const [newChildCareLevel, setNewChildCareLevel] = useState("");
  const [newChildInsurance, setNewChildInsurance] = useState("");
  const [newChildInsuranceNr, setNewChildInsuranceNr] = useState("");
  const [newChildDiagnoses, setNewChildDiagnoses] = useState<DiagnosisType[]>([]);
  const [newChildComm, setNewChildComm] = useState<CommunicationType[]>([]);
  const [addingChild, setAddingChild] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    fetchData();
  }, [user, authLoading]);

  const fetchData = async () => {
    if (!user || !profile) return;
    setLoading(true);

    setFullName(profile.full_name || "");
    setBio(profile.bio || "");
    setCity(profile.city || "");
    setPostalCode(profile.postal_code || "");
    setAvatarUrl(profile.avatar_url || null);

    const { data: kids } = await supabase
      .from("children")
      .select("*")
      .eq("parent_id", user.id)
      .order("created_at", { ascending: true });

    if (kids) setChildren(kids as ChildRow[]);
    setLoading(false);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !user) return;
    const file = e.target.files[0];
    const filePath = `${user.id}/${Date.now()}_${file.name}`;
    const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, file);
    if (uploadError) {
      toast({ title: "Upload fehlgeschlagen", variant: "destructive" });
      return;
    }
    const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
    const newUrl = urlData.publicUrl;
    await supabase.from("profiles").update({ avatar_url: newUrl }).eq("user_id", user.id);
    setAvatarUrl(newUrl);
    toast({ title: "Profilbild aktualisiert ✨" });
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName, bio, city, postal_code: postalCode })
      .eq("user_id", user.id);
    if (error) {
      toast({ title: "Fehler beim Speichern", variant: "destructive" });
    } else {
      toast({ title: "Profil gespeichert ✨" });
      setEditingProfile(false);
    }
    setSaving(false);
  };

  const handleAddChild = async () => {
    if (!user || !newChildName.trim()) return;
    setAddingChild(true);
    const { error } = await supabase.from("children").insert({
      parent_id: user.id,
      first_name: newChildName.trim(),
      birth_year: newChildYear ? parseInt(newChildYear) : null,
      care_level: newChildCareLevel ? parseInt(newChildCareLevel) : null,
      health_insurance: newChildInsurance || null,
      insurance_number: newChildInsuranceNr || null,
      diagnoses: newChildDiagnoses,
      communication_methods: newChildComm,
    });
    if (error) {
      toast({ title: "Fehler beim Hinzufügen", variant: "destructive" });
    } else {
      toast({ title: "Kind hinzugefügt ✨" });
      setAddChildOpen(false);
      resetChildForm();
      fetchData();
    }
    setAddingChild(false);
  };

  const resetChildForm = () => {
    setNewChildName("");
    setNewChildYear("");
    setNewChildCareLevel("");
    setNewChildInsurance("");
    setNewChildInsuranceNr("");
    setNewChildDiagnoses([]);
    setNewChildComm([]);
  };

  const toggleDiagnosis = (d: DiagnosisType) => {
    setNewChildDiagnoses((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  };

  const toggleComm = (c: CommunicationType) => {
    setNewChildComm((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-10 h-10 animate-spin text-sky-400" />
      </div>
    );
  }

  return (
    <AppShell>
      <div className="px-4 lg:px-6 pt-4 pb-6 max-w-3xl mx-auto space-y-6">
        {/* AVATAR & NAME HEADER */}
        <div className="flex flex-col items-center py-4 text-center">
          <div className="relative w-28 h-28">
            <div className="w-full h-full rounded-full overflow-hidden shadow-xl ring-4 ring-white bg-gradient-to-br from-sky-100 to-emerald-100 flex items-center justify-center">
              {avatarUrl ? (
                <img src={avatarUrl} className="w-full h-full object-cover" alt="Profilbild" />
              ) : (
                <UserIcon className="w-14 h-14 text-white" />
              )}
            </div>
            <label className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-sky-500 text-white flex items-center justify-center cursor-pointer shadow-md hover:bg-sky-600 transition-colors">
              <Upload className="w-4 h-4" />
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
            </label>
          </div>
          <h2 className="text-2xl font-black text-slate-800 mt-4 tracking-tight">
            {fullName || "Dein Name"}
          </h2>
          {(postalCode || city) && (
            <p className="text-sm text-slate-400 font-medium flex items-center gap-1 mt-1">
              <MapPin className="w-3.5 h-3.5" />
              {[postalCode, city].filter(Boolean).join(" ")}
            </p>
          )}
        </div>

        {/* ALLGEMEINE INFOS */}
        <Collapsible
          defaultOpen
          className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
        >
          <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-slate-50 transition-colors group">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-sky-50 flex items-center justify-center text-sky-500">
                <UserIcon className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-slate-800 text-lg">Allgemeine Infos</h2>
            </div>
            <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
          </CollapsibleTrigger>
          <CollapsibleContent className="px-4 pb-4">
            {editingProfile ? (
              <div className="space-y-4">
                <div>
                  <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Name</Label>
                  <Input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="rounded-xl mt-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">PLZ</Label>
                    <Input
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      className="rounded-xl mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Stadt</Label>
                    <Input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="rounded-xl mt-1"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Über uns</Label>
                  <Textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="rounded-xl mt-1 min-h-[80px]"
                    placeholder="Erzähle etwas über deine Familie..."
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={handleSaveProfile}
                    disabled={saving}
                    className="rounded-xl flex-1 bg-gradient-to-r from-sky-500 to-sky-600 hover:from-sky-600 hover:to-sky-700 shadow-md"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Speichern
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setEditingProfile(false)}
                    className="rounded-xl"
                  >
                    Abbrechen
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Name</p>
                    <p className="text-sm font-semibold text-slate-700">{fullName || "–"}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setEditingProfile(true)}
                    className="rounded-full text-slate-400 hover:text-sky-500"
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">PLZ</p>
                    <p className="text-sm font-semibold text-slate-700">{postalCode || "–"}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Stadt</p>
                    <p className="text-sm font-semibold text-slate-700">{city || "–"}</p>
                  </div>
                </div>
                {bio && (
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Über uns</p>
                    <p className="text-sm text-slate-600 leading-relaxed">{bio}</p>
                  </div>
                )}
              </div>
            )}
          </CollapsibleContent>
        </Collapsible>

        {/* KINDER */}
        <Collapsible
          defaultOpen
          className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
        >
          <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-slate-50 transition-colors group">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-slate-800 text-lg">Meine Kinder</h2>
                <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest">
                  {children.length} {children.length === 1 ? "Kind" : "Kinder"} angelegt
                </p>
              </div>
            </div>
            <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
          </CollapsibleTrigger>
          <CollapsibleContent className="px-4 pb-4">
            <div className="space-y-3">
              {children.map((child) => (
                <motion.div
                  key={child.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-2xl border-2 border-slate-50 bg-slate-50/30 hover:border-sky-100 hover:bg-sky-50/20 transition-all cursor-pointer"
                  onClick={() => navigate(`/kind/${child.id}`)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-100 to-amber-100 flex items-center justify-center">
                        <Baby className="w-5 h-5 text-rose-500" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-800">{child.first_name}</p>
                        <p className="text-xs text-slate-400 font-medium">
                          {child.birth_year ? `Geb. ${child.birth_year}` : ""}
                          {child.care_level ? ` · Pflegegrad ${child.care_level}` : ""}
                        </p>
                      </div>
                    </div>
                    <ChevronDown className="w-4 h-4 text-slate-300 -rotate-90" />
                  </div>

                  {/* Diagnosen Badges */}
                  {child.diagnoses && child.diagnoses.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {child.diagnoses.map((d) => (
                        <span
                          key={d}
                          className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 text-[11px] font-bold"
                        >
                          {DIAGNOSIS_LABELS[d] || d}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Kommunikation */}
                  {child.communication_methods && child.communication_methods.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {child.communication_methods.map((c) => (
                        <span
                          key={c}
                          className="px-2.5 py-1 rounded-full bg-violet-50 text-violet-600 text-[11px] font-bold"
                        >
                          {COMMUNICATION_LABELS[c] || c}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Krankenkasse / Versicherung */}
                  {(child.health_insurance || child.insurance_number) && (
                    <div className="mt-3 flex gap-4 text-xs text-slate-500">
                      {child.health_insurance && (
                        <span className="flex items-center gap-1">
                          <Shield className="w-3 h-3" /> {child.health_insurance}
                        </span>
                      )}
                      {child.insurance_number && (
                        <span className="flex items-center gap-1">
                          <FileText className="w-3 h-3" /> {child.insurance_number}
                        </span>
                      )}
                    </div>
                  )}
                </motion.div>
              ))}

              {/* Kind hinzufügen */}
              <Dialog open={addChildOpen} onOpenChange={setAddChildOpen}>
                <DialogTrigger asChild>
                  <button className="w-full p-4 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-sky-300 hover:text-sky-500 transition-all flex items-center justify-center gap-2 font-bold">
                    <Plus className="w-5 h-5" />
                    Kind hinzufügen
                  </button>
                </DialogTrigger>
                <DialogContent className="rounded-[1.5rem] max-h-[85vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="font-black text-slate-800">Neues Kind anlegen</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 mt-2">
                    <div>
                      <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Vorname *
                      </Label>
                      <Input
                        value={newChildName}
                        onChange={(e) => setNewChildName(e.target.value)}
                        className="rounded-xl mt-1"
                        placeholder="Name des Kindes"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Geburtsjahr
                        </Label>
                        <Input
                          type="number"
                          value={newChildYear}
                          onChange={(e) => setNewChildYear(e.target.value)}
                          className="rounded-xl mt-1"
                          placeholder="z.B. 2018"
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Pflegegrad
                        </Label>
                        <Select value={newChildCareLevel} onValueChange={setNewChildCareLevel}>
                          <SelectTrigger className="rounded-xl mt-1">
                            <SelectValue placeholder="Wählen" />
                          </SelectTrigger>
                          <SelectContent>
                            {[1, 2, 3, 4, 5].map((l) => (
                              <SelectItem key={l} value={l.toString()}>
                                Pflegegrad {l}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Krankenkasse
                        </Label>
                        <Input
                          value={newChildInsurance}
                          onChange={(e) => setNewChildInsurance(e.target.value)}
                          className="rounded-xl mt-1"
                          placeholder="z.B. AOK"
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Versicherungsnr.
                        </Label>
                        <Input
                          value={newChildInsuranceNr}
                          onChange={(e) => setNewChildInsuranceNr(e.target.value)}
                          className="rounded-xl mt-1"
                          placeholder="A123456789"
                        />
                      </div>
                    </div>

                    {/* Diagnosen */}
                    <div>
                      <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Diagnosen
                      </Label>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {(Object.entries(DIAGNOSIS_LABELS) as [DiagnosisType, string][]).map(
                          ([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => toggleDiagnosis(key)}
                              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${
                                newChildDiagnoses.includes(key)
                                  ? "bg-rose-500 border-rose-500 text-white"
                                  : "bg-white border-slate-200 text-slate-500 hover:border-rose-200"
                              }`}
                            >
                              {label}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {/* Kommunikation */}
                    <div>
                      <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Kommunikation
                      </Label>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {(Object.entries(COMMUNICATION_LABELS) as [CommunicationType, string][]).map(
                          ([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => toggleComm(key)}
                              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${
                                newChildComm.includes(key)
                                  ? "bg-violet-500 border-violet-500 text-white"
                                  : "bg-white border-slate-200 text-slate-500 hover:border-violet-200"
                              }`}
                            >
                              {label}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <Button
                      onClick={handleAddChild}
                      disabled={addingChild || !newChildName.trim()}
                      className="w-full rounded-xl h-12 bg-gradient-to-r from-sky-500 to-sky-600 hover:from-sky-600 hover:to-sky-700 shadow-md font-bold"
                    >
                      {addingChild ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      Kind anlegen
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* ABMELDEN */}
        <button
          onClick={async () => {
            await signOut();
            navigate("/");
          }}
          className="w-full flex items-center justify-center gap-2 p-4 rounded-[1.5rem] text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all font-bold"
        >
          <LogOut className="w-5 h-5" />
          Abmelden
        </button>
      </div>
    </AppShell>
  );
};

export default ElternProfile;
