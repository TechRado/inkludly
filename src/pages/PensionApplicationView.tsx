import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { motion } from "framer-motion";
import { ArrowLeft, FileText, Info, CheckCircle2, Loader2, Heart, Target } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { generatePensionApplicationPDF, downloadPDF } from "@/lib/generatePensionApplication";
import { decryptField } from "@/lib/encryption";
import SubmitConfirmationModal, { type ConfirmationLog } from "@/components/SubmitConfirmationModal";

const schema = z.object({
  rvNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{2}\s?[0-9]{6}\s?[A-Z]\s?[0-9]{3}$|^[0-9]{12}$/i, "RV-Nr. muss 12-stellig sein (z.B. 12 345678 A 901)"),
  childId: z.string().uuid("Bitte ein Kind auswählen"),
  careStartDate: z.string().min(1, "Startdatum erforderlich"),
  worksUnder30h: z.literal(true, { errorMap: () => ({ message: "Bestätigung erforderlich" }) }),
});

interface Child {
  id: string;
  first_name: string;
  insurance_number: string | null;
  health_insurance: string | null;
  care_level: number | null;
}

const PensionApplicationView = () => {
  const navigate = useNavigate();
  const { user, profile, loading } = useAuth();
  const [children, setChildren] = useState<Child[]>([]);
  const [childId, setChildId] = useState("");
  const [rvNumber, setRvNumber] = useState("");
  const [careStartDate, setCareStartDate] = useState("");
  const [worksUnder30h, setWorksUnder30h] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/auth");
  }, [loading, user, navigate]);

  useEffect(() => {
    if (profile) {
      setRvNumber((profile as any).rv_number ?? "");
      setCareStartDate((profile as any).care_start_date ?? "");
      setWorksUnder30h(profile.works_under_30h ?? false);
    }
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("children")
      .select("id, first_name, insurance_number, health_insurance, care_level")
      .eq("parent_id", user.id)
      .then(({ data }) => {
        setChildren(data ?? []);
        if (data && data.length === 1) setChildId(data[0].id);
      });
  }, [user]);

  const handleClickGenerate = () => {
    setErrors({});
    const parsed = schema.safeParse({ rvNumber, childId, careStartDate, worksUnder30h });
    if (!parsed.success) {
      const fe: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (fe[i.path[0] as string] = i.message));
      setErrors(fe);
      toast.error("Bitte alle Felder korrekt ausfüllen.");
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmed = async (log: ConfirmationLog) => {
    const child = children.find((c) => c.id === childId);
    if (!child || !profile || !user) return;

    setGenerating(true);
    try {
      // Save profile updates
      const { error: upErr } = await supabase
        .from("profiles")
        .update({
          rv_number: rvNumber.trim(),
          care_start_date: careStartDate,
          works_under_30h: worksUnder30h,
          pension_application_generated_at: new Date().toISOString(),
        } as any)
        .eq("user_id", user.id);

      if (upErr) throw upErr;

      // Decrypt child fields if encrypted
      const [decInsNr, decHealthIns] = await Promise.all([
        child.insurance_number ? decryptField(child.insurance_number, user.id) : Promise.resolve(""),
        child.health_insurance ? decryptField(child.health_insurance, user.id) : Promise.resolve(""),
      ]);

      // Generate PDF
      const blob = await generatePensionApplicationPDF({
        parentName: profile.full_name || "—",
        parentAddress: "",
        parentCity: profile.city || "",
        parentPostalCode: profile.postal_code || "",
        rvNumber: rvNumber.trim(),
        childName: child.first_name,
        childInsuranceNumber: decInsNr || "",
        childCareLevel: child.care_level,
        careStartDate,
        worksUnder30h,
        healthInsurance: decHealthIns || "",
        confirmation: {
          fullName: log.fullName,
          confirmedAt: new Date(log.confirmedAt),
          logId: log.id,
        },
      });

      downloadPDF(blob, `Rentenantrag-V0060-${child.first_name}.pdf`);
      toast.success("Bäm! Dein Antrag ist fertig. 🚀", {
        description: "PDF wurde heruntergeladen — jetzt nur noch abschicken.",
      });

      setTimeout(() => navigate("/dashboard"), 1500);
    } catch (e) {
      console.error(e);
      toast.error("Da ist was schiefgelaufen. Bitte nochmal versuchen.");
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        </div>
      </AppShell>
    );
  }

  const alreadyGenerated = !!(profile as any)?.pension_application_generated_at;

  return (
    <AppShell>
      <TooltipProvider>
        <div className="max-w-2xl mx-auto p-4 pb-24">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1 text-sm text-slate-500 mb-4 hover:text-slate-800"
          >
            <ArrowLeft className="w-4 h-4" /> Zurück
          </button>

          {/* Empathischer Header */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-6 rounded-[2rem] bg-gradient-to-br from-emerald-100 via-sky-50 to-emerald-50 border-2 border-emerald-200 mb-5"
          >
            <div className="flex items-center gap-2 mb-2">
              <Heart className="w-5 h-5 text-rose-500" />
              <p className="text-[10px] font-black uppercase text-emerald-700 tracking-widest">
                Rentenantrag · V0060
              </p>
            </div>
            <h1 className="text-2xl font-black text-slate-800 leading-tight">
              Deine Rente — wir erledigen den Papierkram.
            </h1>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              Wir füllen für dich das <strong>Formular-Monster V0060</strong> aus. Warum? Weil du für deine
              Herzensarbeit später keine "Dankeschön-Karte", sondern eine{" "}
              <strong>ordentliche Rente</strong> verdient hast! ✨
            </p>
            <div className="mt-4 p-4 rounded-2xl bg-white/80 border-l-4 border-emerald-500">
              <div className="flex items-center gap-2 mb-1.5">
                <Target className="w-4 h-4 text-emerald-600" />
                <p className="text-xs font-black uppercase text-emerald-700 tracking-wide">Das Ziel</p>
              </div>
              <div className="space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  Der Staat tut so, als ob du während der Pflege <strong>einen richtigen Job hättest</strong> —
                  und zahlt dafür Rentenbeiträge für dich ein. Komplett kostenlos für dich.
                </p>
                {(() => {
                  const pgRows = [
                    { pg: 2, gehalt: "748 €", beitrag: "139 €", rente: 7 },
                    { pg: 3, gehalt: "1.495 €", beitrag: "278 €", rente: 14 },
                    { pg: 4, gehalt: "2.615 €", beitrag: "487 €", rente: 24 },
                    { pg: 5, gehalt: "3.955 €", beitrag: "736 €", rente: 37 },
                  ];
                  const selectedChild = children.find((c) => c.id === childId);
                  const careLevel = selectedChild?.care_level ?? null;
                  const row = pgRows.find((r) => r.pg === careLevel);

                  if (!selectedChild || careLevel === null) {
                    return (
                      <div className="p-3 rounded-xl bg-white/70 border border-emerald-100 text-[11px] text-slate-500 leading-snug">
                        Wähle oben dein Kind aus, um deine persönliche Renten-Schätzung zu sehen.
                      </div>
                    );
                  }

                  if (careLevel === 1) {
                    return (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 leading-snug">
                        Bei <strong>PG 1</strong> zahlt die Pflegekasse leider keine Rentenbeiträge.
                      </div>
                    );
                  }

                  if (!row) return null;

                  return (
                    <>
                      <div className="flex items-center justify-between p-4 rounded-xl bg-emerald-100 border border-emerald-400 ring-2 ring-emerald-300 shadow-sm">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-slate-700">PG {row.pg}</span>
                          <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-emerald-600 text-white">
                            Dein Kind
                          </span>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-slate-500">Als-ob-Gehalt: {row.gehalt}/Mon</p>
                          <p className="text-[10px] text-slate-500">Beitrag der Kasse: {row.beitrag}/Mon</p>
                          <p className="text-sm font-black text-emerald-700">
                            = +{row.rente} € Rente/Mon · pro Pflegejahr
                          </p>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">
                        Beispiel: 5 Jahre PG {row.pg} = ca. +{row.rente * 5} € mehr Rente pro Monat für immer.
                        Unverbindliche Simulation · Quelle: BMG 2026 · Finale Berechnung durch die DRV.
                      </p>
                    </>
                  );
                })()}
              </div>
            </div>
            <div className="mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 leading-snug flex items-start gap-2">
              <span>⚠️</span>
              <span>
                <strong>So funktioniert die Einreichung:</strong> Wir bereiten das Formular V0060 vollständig
                für dich vor. Du lädst es herunter und schickst es per Post an die Deutsche Rentenversicherung.
                Eine digitale Einreichung per E-Mail ist bei der DRV leider nicht möglich.
              </span>
            </div>
            <div className="mt-3 p-3 rounded-xl bg-amber-50/80 border border-amber-200">
              <div className="flex items-start gap-2">
                <Info className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  <strong>Hinweis:</strong> Die tatsächliche Rentensteigerung hängt von Pflegegrad,
                  wöchentlichem Pflegeumfang und Pflegedauer ab. Es handelt sich nicht um eine garantierte
                  Summe, sondern um Beiträge in deine gesetzliche Rentenkasse.
                </p>
              </div>
            </div>
            {alreadyGenerated && (
              <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 bg-white rounded-full text-xs font-black text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" /> Bereits einmal generiert — du kannst neu erstellen
              </div>
            )}
          </motion.div>


          {/* Formular */}
          <div className="bg-white rounded-[2rem] border-2 border-slate-100 p-5 space-y-5">
            {/* Kind */}
            <div>
              <Label htmlFor="child" className="text-sm font-black text-slate-700">
                Für welches Kind?
              </Label>
              {children.length === 0 ? (
                <div className="mt-2 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  Du hast noch kein Kind angelegt.{" "}
                  <button onClick={() => navigate("/eltern/profil")} className="font-black underline">
                    Jetzt anlegen
                  </button>
                </div>
              ) : (
                <Select value={childId} onValueChange={setChildId}>
                  <SelectTrigger className="mt-2 rounded-2xl h-12">
                    <SelectValue placeholder="Kind auswählen" />
                  </SelectTrigger>
                  <SelectContent>
                    {children.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.first_name} {c.care_level ? `· PG ${c.care_level}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {errors.childId && <p className="text-xs text-red-600 mt-1">{errors.childId}</p>}
            </div>

            {/* RV-Nummer */}
            <div>
              <div className="flex items-center gap-1.5">
                <Label htmlFor="rv" className="text-sm font-black text-slate-700">
                  Deine Rentenversicherungsnummer
                </Label>
                <Tooltip>
                  <TooltipTrigger>
                    <Info className="w-3.5 h-3.5 text-slate-400" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-[240px] text-xs">
                    12-stellig, findest du auf deinem Renten-Bescheid (z.B. 12 345678 A 901).
                  </TooltipContent>
                </Tooltip>
              </div>
              <Input
                id="rv"
                value={rvNumber}
                onChange={(e) => setRvNumber(e.target.value.toUpperCase())}
                placeholder="12 345678 A 901"
                maxLength={15}
                className="mt-2 rounded-2xl h-12 font-mono"
              />
              {errors.rvNumber && <p className="text-xs text-red-600 mt-1">{errors.rvNumber}</p>}
            </div>

            {/* Startdatum */}
            <div>
              <Label htmlFor="start" className="text-sm font-black text-slate-700">
                Pflege-Startdatum
              </Label>
              <p className="text-[11px] text-slate-500 mb-2">Meist das Datum der Pflegegrad-Zuerkennung.</p>
              <Input
                id="start"
                type="date"
                value={careStartDate}
                onChange={(e) => setCareStartDate(e.target.value)}
                max={new Date().toISOString().slice(0, 10)}
                className="rounded-2xl h-12"
              />
              {errors.careStartDate && <p className="text-xs text-red-600 mt-1">{errors.careStartDate}</p>}
            </div>

            {/* Bestätigung */}
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <Checkbox
                id="under30"
                checked={worksUnder30h}
                onCheckedChange={(c) => setWorksUnder30h(c === true)}
                className="mt-0.5"
              />
              <Label htmlFor="under30" className="text-sm text-slate-700 leading-relaxed cursor-pointer">
                Ich bestätige: Ich arbeite <strong>weniger als 30 Stunden pro Woche</strong> und pflege
                mindestens 10 Std./Woche.
              </Label>
            </div>
            {errors.worksUnder30h && <p className="text-xs text-red-600 -mt-3">{errors.worksUnder30h}</p>}

            {/* Generate */}
            <Button
              onClick={handleClickGenerate}
              disabled={generating || children.length === 0}
              className="w-full h-14 rounded-2xl font-black text-base bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-200"
            >
              {generating ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" /> Generiere PDF…
                </>
              ) : (
                <>
                  <FileText className="w-5 h-5 mr-2" /> V0060 + Anschreiben generieren
                </>
              )}
            </Button>

            <p className="text-[11px] text-center text-slate-400">
              Du bekommst zwei Seiten: Anschreiben an die Pflegekasse + ausgefüllter Fragebogen.
            </p>
          </div>
        </div>
      </TooltipProvider>

      <SubmitConfirmationModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        documentType="V0060"
        onConfirmed={handleConfirmed}
      />
    </AppShell>
  );
};

export default PensionApplicationView;
