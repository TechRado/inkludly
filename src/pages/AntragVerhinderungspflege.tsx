import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { FileText, Download, CalendarIcon, Loader2, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { Link } from "react-router-dom";
import { generateVerhinderungspflegeAntrag, downloadBlob, type VerhinderungspflegeData } from "@/lib/generateVerhinderungspflegeAntrag";
import SubmitConfirmationModal, { type ConfirmationLog } from "@/components/SubmitConfirmationModal";
import { logAccess, sha256Hex } from "@/lib/auditLog";
import { supabase } from "@/integrations/supabase/client";
import { loadProfilePrivate } from "@/lib/privateProfile";
import { isFeatureEnabled } from "@/lib/featureFlags";
import { BudgetRulesPendingNotice } from "@/components/BudgetRulesPendingNotice";

const AntragVerhinderungspflege = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Form state
  const [pbName, setPbName] = useState("");
  const [pbGeburtsdatum, setPbGeburtsdatum] = useState<Date>();
  const [pbStrasse, setPbStrasse] = useState("");
  const [pbPlz, setPbPlz] = useState("");
  const [pbOrt, setPbOrt] = useState("");
  const [pflegegrad, setPflegegrad] = useState("");
  const [pflegekasse, setPflegekasse] = useState("");
  const [versichertennummer, setVersichertennummer] = useState("");

  const [zeitraumVon, setZeitraumVon] = useState<Date>();
  const [zeitraumBis, setZeitraumBis] = useState<Date>();
  const [grund, setGrund] = useState("");

  const [epName, setEpName] = useState("");
  const [epStrasse, setEpStrasse] = useState("");
  const [epPlz, setEpPlz] = useState("");
  const [epOrt, setEpOrt] = useState("");
  const [verwandtschaftsgrad, setVerwandtschaftsgrad] = useState("");

  const [kostenProTag, setKostenProTag] = useState("");
  const [kostenGesamt, setKostenGesamt] = useState("");

  const [generating, setGenerating] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Pre-fill from profile
  useEffect(() => {
    if (profile) {
      setPbOrt(profile.city ?? "");
      setPbPlz(profile.postal_code ?? "");
    }
  }, [profile]);

  // Auth guard
  useEffect(() => {
    if (!authLoading && (!user || !roles.includes("eltern"))) {
      navigate("/auth");
    }
  }, [authLoading, user, roles, navigate]);

  const handleClickGenerate = () => {
    if (!pbName || !pflegegrad || !pflegekasse || !zeitraumVon || !zeitraumBis || !epName || !kostenGesamt) {
      toast({ title: "Bitte fülle alle Pflichtfelder aus.", variant: "destructive" });
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmed = async (log: ConfirmationLog) => {
    setGenerating(true);
    try {
      const data: VerhinderungspflegeData = {
        pflegebeduerftiger: {
          name: pbName,
          geburtsdatum: pbGeburtsdatum ? format(pbGeburtsdatum, "dd.MM.yyyy") : "",
          strasse: pbStrasse,
          plz: pbPlz,
          ort: pbOrt,
          pflegegrad: `Pflegegrad ${pflegegrad}`,
          pflegekasse,
          versichertennummer,
        },
        zeitraum: {
          von: format(zeitraumVon!, "dd.MM.yyyy"),
          bis: format(zeitraumBis!, "dd.MM.yyyy"),
        },
        grund,
        ersatzpflegeperson: {
          name: epName,
          strasse: epStrasse,
          plz: epPlz,
          ort: epOrt,
          verwandtschaftsgrad,
        },
        kosten: {
          proTag: kostenProTag,
          gesamt: kostenGesamt,
        },
        unterschriftsdatum: format(new Date(), "dd.MM.yyyy"),
        antragstellerName: profile?.full_name ?? "",
        confirmation: {
          fullName: log.fullName,
          confirmedAt: new Date(log.confirmedAt),
          logId: log.id,
        },
        antragstellerSignaturePng: user
          ? (await loadProfilePrivate(user.id)).signature_data ?? null
          : null,
      };

      const blob = generateVerhinderungspflegeAntrag(data);
      const filename = `Antrag_Verhinderungspflege_${pbName.replace(/\s/g, "_") || "Pflegebeduerftiger"}.pdf`;
      const pdfHash = await sha256Hex(blob);

      // Upload to storage + persist path on confirmation_logs (best-effort)
      if (user) {
        const path = `${user.id}/confirmations/${log.id}.pdf`;
        const { error: upErr } = await supabase.storage
          .from("billing-pdfs")
          .upload(path, blob, { contentType: "application/pdf", upsert: true });
        if (!upErr) {
          await supabase
            .from("confirmation_logs")
            .update({ pdf_file_path: path } as any)
            .eq("id", log.id);
        } else {
          console.warn("[Verhinderungspflege] PDF-Upload fehlgeschlagen", upErr);
        }
      }

      // DSGVO Art. 5 Abs. 2 — PDF-Export mit kryptographischem Fingerabdruck
      logAccess("export", "billing_pdf", log.id, {
        documentType: "verhinderungspflege_antrag",
        filename,
        pdfBytes: blob.size,
        pdfHash,
        signatureMode: data.antragstellerSignaturePng
          ? "digital_audit_trail+embedded_signature"
          : "digital_audit_trail",
      });

      downloadBlob(blob, filename);
      toast({ title: "PDF erstellt!", description: "Im Archiv jederzeit erneut herunterladbar." });
    } catch (e) {
      console.error(e);
      toast({ title: "Fehler bei der PDF-Erstellung.", variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <AppShell bgClassName="bg-[#FBF9F3]" backTo="/eltern/profil" title="Antrag VP">
      <div className="px-4 pt-4 pb-6 max-w-lg mx-auto">

          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold text-foreground">Antrag Verhinderungspflege</h1>
              <p className="text-sm text-muted-foreground">§ 39 SGB XI – PDF zum Download</p>
            </div>
          </div>

          <p className="text-sm text-muted-foreground mb-8">
            Fülle die Felder aus und lade den fertigen Antrag als PDF herunter. Pflichtfelder sind mit * markiert.
          </p>

          <div className="space-y-8">
            {/* Section 1: Pflegebedürftige Person */}
            <section className="bg-card rounded-xl p-6 border border-border space-y-4">
              <h2 className="font-heading font-semibold text-foreground">1. Pflegebedürftige Person</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Name, Vorname *</Label>
                  <Input value={pbName} onChange={(e) => setPbName(e.target.value)} placeholder="Max Mustermann" />
                </div>
                <div>
                  <Label>Geburtsdatum</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !pbGeburtsdatum && "text-muted-foreground")}>
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {pbGeburtsdatum ? format(pbGeburtsdatum, "dd.MM.yyyy") : "Datum wählen"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={pbGeburtsdatum} onSelect={setPbGeburtsdatum} locale={de} className="p-3 pointer-events-auto" captionLayout="dropdown-buttons" fromYear={1950} toYear={new Date().getFullYear()} />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div>
                <Label>Straße, Hausnummer</Label>
                <Input value={pbStrasse} onChange={(e) => setPbStrasse(e.target.value)} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>PLZ</Label>
                  <Input value={pbPlz} onChange={(e) => setPbPlz(e.target.value)} maxLength={5} />
                </div>
                <div>
                  <Label>Ort</Label>
                  <Input value={pbOrt} onChange={(e) => setPbOrt(e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Pflegegrad *</Label>
                  <Select value={pflegegrad} onValueChange={setPflegegrad}>
                    <SelectTrigger><SelectValue placeholder="Auswählen" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2">Pflegegrad 2</SelectItem>
                      <SelectItem value="3">Pflegegrad 3</SelectItem>
                      <SelectItem value="4">Pflegegrad 4</SelectItem>
                      <SelectItem value="5">Pflegegrad 5</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Versichertennummer</Label>
                  <Input value={versichertennummer} onChange={(e) => setVersichertennummer(e.target.value)} />
                </div>
              </div>

              <div>
                <Label>Name der Pflegekasse *</Label>
                <Input value={pflegekasse} onChange={(e) => setPflegekasse(e.target.value)} placeholder="z.B. AOK Bayern" />
              </div>
            </section>

            {/* Section 2: Zeitraum */}
            <section className="bg-card rounded-xl p-6 border border-border space-y-4">
              <h2 className="font-heading font-semibold text-foreground">2. Zeitraum der Verhinderungspflege</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Von *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !zeitraumVon && "text-muted-foreground")}>
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {zeitraumVon ? format(zeitraumVon, "dd.MM.yyyy") : "Startdatum"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={zeitraumVon} onSelect={setZeitraumVon} locale={de} className="p-3 pointer-events-auto" />
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <Label>Bis *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !zeitraumBis && "text-muted-foreground")}>
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {zeitraumBis ? format(zeitraumBis, "dd.MM.yyyy") : "Enddatum"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={zeitraumBis} onSelect={setZeitraumBis} locale={de} className="p-3 pointer-events-auto" />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div>
                <Label>Grund der Verhinderung</Label>
                <Textarea value={grund} onChange={(e) => setGrund(e.target.value)} placeholder="z.B. Erholungsurlaub, Krankheit, berufliche Verpflichtung..." rows={2} />
              </div>
            </section>

            {/* Section 3: Ersatzpflegeperson */}
            <section className="bg-card rounded-xl p-6 border border-border space-y-4">
              <h2 className="font-heading font-semibold text-foreground">3. Ersatzpflegeperson</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Name, Vorname *</Label>
                  <Input value={epName} onChange={(e) => setEpName(e.target.value)} />
                </div>
                <div>
                  <Label>Verwandtschaftsgrad</Label>
                  <Input value={verwandtschaftsgrad} onChange={(e) => setVerwandtschaftsgrad(e.target.value)} placeholder="z.B. Schwester, Nachbarin, keiner" />
                </div>
              </div>

              <div>
                <Label>Straße, Hausnummer</Label>
                <Input value={epStrasse} onChange={(e) => setEpStrasse(e.target.value)} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>PLZ</Label>
                  <Input value={epPlz} onChange={(e) => setEpPlz(e.target.value)} maxLength={5} />
                </div>
                <div>
                  <Label>Ort</Label>
                  <Input value={epOrt} onChange={(e) => setEpOrt(e.target.value)} />
                </div>
              </div>
            </section>

            {/* Section 4: Kosten */}
            <section className="bg-card rounded-xl p-6 border border-border space-y-4">
              <h2 className="font-heading font-semibold text-foreground">4. Kosten</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Kosten pro Tag (€)</Label>
                  <Input type="number" value={kostenProTag} onChange={(e) => setKostenProTag(e.target.value)} placeholder="z.B. 50" />
                </div>
                <div>
                  <Label>Gesamtkosten (€) *</Label>
                  <Input type="number" value={kostenGesamt} onChange={(e) => setKostenGesamt(e.target.value)} placeholder="z.B. 350" />
                </div>
              </div>

              <div className="p-3 bg-accent/30 rounded-lg border border-border">
                {isFeatureEnabled("calculatorRules2027Approved") ? (
                  <p className="text-xs text-muted-foreground">
                    <strong>Hinweis:</strong> Seit 01.07.2025 gilt der gemeinsame Jahresbetrag für Verhinderungs- und Kurzzeitpflege (§ 42a SGB XI): 
                    bis zu <strong>3.539 € pro Kalenderjahr</strong> ab Pflegegrad 2 — flexibel einsetzbar, kein Transfer mehr nötig.
                  </p>
                ) : (
                  <BudgetRulesPendingNotice />
                )}
              </div>
            </section>

            {/* Download */}
            <Button onClick={handleClickGenerate} disabled={generating} className="w-full h-12 text-base" size="lg">
              {generating ? (
                <><Loader2 className="w-5 h-5 animate-spin mr-2" />PDF wird erstellt...</>
              ) : (
                <><Download className="w-5 h-5 mr-2" />Antrag als PDF herunterladen</>
              )}
            </Button>
          </div>
        </div>

      <SubmitConfirmationModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        documentType="Verhinderungspflege-Antrag"
        previewItems={[
          { label: "Empfänger", value: pflegekasse || "—" },
          { label: "Pflegebedürftige:r", value: pbName || "—" },
          {
            label: "Pflegegrad",
            value: pflegegrad ? `Pflegegrad ${pflegegrad}` : "—",
          },
          {
            label: "Zeitraum",
            value:
              zeitraumVon && zeitraumBis
                ? `${format(zeitraumVon, "dd.MM.yyyy")} – ${format(zeitraumBis, "dd.MM.yyyy")}`
                : "—",
          },
          { label: "Ersatzpflegeperson", value: epName || "—" },
          {
            label: "Gesamtkosten",
            value: kostenGesamt ? `${kostenGesamt} €` : "—",
            highlight: true,
          },
        ]}
        onConfirmed={handleConfirmed}
      />
    </AppShell>
  );
};

export default AntragVerhinderungspflege;
