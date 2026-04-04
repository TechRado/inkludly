import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2,
  FileText,
  Copy,
  Check,
  Download,
  ArrowLeft,
  Receipt,
  AlertTriangle,
  Mail,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const BUDGET_MAX = 1612;
const BUDGET_WARN = 1400;

const RELATIONSHIP_OPTIONS = [
  { value: "nicht_verwandt", label: "Nicht verwandt / nicht verschwägert" },
  { value: "verwandt_2_grad", label: "Verwandt bis 2. Grad" },
];

interface ChildData {
  id: string;
  first_name: string;
  health_insurance: string;
  insurance_number: string;
  care_level: number | null;
}

interface CompletedBooking {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  hourly_rate_at_booking: number | null;
  total_price: number | null;
  created_at: string;
  sitter_profile_id: string;
  sitter_name: string;
  sitter_hourly_rate: number | null;
}

const BillingAssistant = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<CompletedBooking[]>([]);
  const [children, setChildren] = useState<ChildData[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [selectedBookingIds, setSelectedBookingIds] = useState<Set<string>>(new Set());
  const [relationship, setRelationship] = useState("");
  const [copied, setCopied] = useState(false);
  const [kassenEmail, setKassenEmail] = useState("");

  const selectedChild = useMemo(
    () => children.find((c) => c.id === selectedChildId) ?? null,
    [children, selectedChildId]
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    if (!roles.includes("eltern")) { navigate("/"); return; }
    fetchData();
  }, [user, roles, authLoading]);

  const fetchData = async () => {
    if (!user || !profile) return;
    setLoading(true);

    // Load children
    const { data: kids } = await supabase
      .from("children")
      .select("id, first_name, health_insurance, insurance_number, care_level")
      .eq("parent_id", user.id)
      .order("created_at");

    if (kids && kids.length > 0) {
      setChildren(kids.map((k: any) => ({
        id: k.id,
        first_name: k.first_name,
        health_insurance: k.health_insurance ?? "",
        insurance_number: k.insurance_number ?? "",
        care_level: k.care_level ?? null,
      })));
      setSelectedChildId(kids[0].id);
    }

    // Fetch completed bookings
    const { data: bk } = await supabase
      .from("bookings")
      .select(`
        id, day_of_week, start_time, end_time,
        hourly_rate_at_booking, total_price, created_at,
        sitter_profile_id,
        sitter_profiles!bookings_sitter_profile_id_fkey (
          hourly_rate,
          profiles!sitter_profiles_profile_id_fkey ( full_name )
        )
      `)
      .eq("parent_id", user.id)
      .eq("status", "completed")
      .order("created_at", { ascending: false });

    if (bk) {
      setBookings(
        bk.map((b: any) => ({
          id: b.id,
          day_of_week: b.day_of_week,
          start_time: b.start_time,
          end_time: b.end_time,
          hourly_rate_at_booking: b.hourly_rate_at_booking,
          total_price: b.total_price,
          created_at: b.created_at,
          sitter_profile_id: b.sitter_profile_id,
          sitter_name: b.sitter_profiles?.profiles?.full_name ?? "Unbekannt",
          sitter_hourly_rate: b.sitter_profiles?.hourly_rate ?? null,
        }))
      );
    }

    setLoading(false);
  };

  const getEffectiveRate = (b: CompletedBooking) =>
    b.hourly_rate_at_booking ?? b.sitter_hourly_rate ?? 0;

  const calcHours = (start: string, end: string) => {
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);
    return Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
  };

  const calcTotal = (b: CompletedBooking) => {
    if (b.total_price != null) return b.total_price;
    return calcHours(b.start_time, b.end_time) * getEffectiveRate(b);
  };

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

  const formatTime = (t: string) => t.slice(0, 5);

  // Budget calculations
  const currentYear = new Date().getFullYear();
  const allYearTotal = useMemo(
    () => bookings.filter((b) => new Date(b.created_at).getFullYear() === currentYear)
      .reduce((sum, b) => sum + calcTotal(b), 0),
    [bookings, currentYear]
  );

  const selectedBookings = useMemo(
    () => bookings.filter((b) => selectedBookingIds.has(b.id)),
    [bookings, selectedBookingIds]
  );

  const selectedTotal = useMemo(
    () => selectedBookings.reduce((sum, b) => sum + calcTotal(b), 0),
    [selectedBookings]
  );

  const budgetUsed = allYearTotal;
  const budgetPercent = Math.min((budgetUsed / BUDGET_MAX) * 100, 100);
  const budgetColor = budgetUsed >= BUDGET_MAX ? "text-destructive" : budgetUsed >= BUDGET_WARN ? "text-yellow-600" : "text-sage";

  const toggleBooking = (id: string) => {
    setSelectedBookingIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedBookingIds.size === bookings.length) {
      setSelectedBookingIds(new Set());
    } else {
      setSelectedBookingIds(new Set(bookings.map((b) => b.id)));
    }
  };

  // Period text from selected bookings
  const periodText = useMemo(() => {
    if (selectedBookings.length === 0) return "";
    const dates = selectedBookings.map((b) => new Date(b.created_at));
    const min = new Date(Math.min(...dates.map((d) => d.getTime())));
    const max = new Date(Math.max(...dates.map((d) => d.getTime())));
    return `${min.toLocaleDateString("de-DE")} – ${max.toLocaleDateString("de-DE")}`;
  }, [selectedBookings]);

  // E-Mail text
  const emailText = useMemo(() => {
    const kasse = selectedChild?.health_insurance || "[Krankenkasse]";
    const name = selectedChild?.first_name || "[Name des Kindes]";
    const versNr = selectedChild?.insurance_number || "[Versichertennummer]";
    const pg = selectedChild?.care_level ? `Pflegegrad ${selectedChild.care_level}` : "[Pflegegrad]";
    const dates = periodText || "[Startdatum] bis [Enddatum]";
    const summe = selectedTotal.toFixed(2);

    return `Sehr geehrte Damen und Herren der ${kasse},

hiermit beantrage ich die Erstattung der Verhinderungspflege für mein Kind ${name} (Vers.-Nr: ${versNr}, ${pg}).

Im Zeitraum vom ${dates} sind Kosten in Höhe von ${summe} € entstanden.

Bitte überweisen Sie den Betrag auf mein hinterlegtes Konto.

Bei Rückfragen stehe ich Ihnen gerne zur Verfügung.

Mit freundlichen Grüßen
${profile?.full_name ?? "[Ihr Name]"}`;
  }, [selectedChild, periodText, selectedTotal, profile]);

  const copyEmail = async () => {
    await navigator.clipboard.writeText(emailText);
    setCopied(true);
    toast({ title: "Kopiert", description: "E-Mail-Text wurde in die Zwischenablage kopiert." });
    setTimeout(() => setCopied(false), 2000);
  };

  const generatePDF = () => {
    if (!relationship) {
      toast({ title: "Pflichtfeld fehlt", description: "Bitte wählen Sie das Verhältnis zum Sitter aus.", variant: "destructive" });
      return;
    }
    if (selectedBookings.length === 0) {
      toast({ title: "Keine Termine ausgewählt", description: "Bitte wählen Sie mindestens einen Einsatz.", variant: "destructive" });
      return;
    }

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(
      "Leistungsnachweis über erbrachte stundenweise\nErsatzpflege gemäß § 39 SGB XI",
      pageW / 2, 20, { align: "center" }
    );

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    let y = 38;
    const meta = [
      ["Sorgeberechtigte/r:", profile?.full_name ?? ""],
      ["Name des Kindes:", selectedChild?.first_name || "–"],
      ["Versichertennummer:", selectedChild?.insurance_number || "–"],
      ["Pflegegrad:", selectedChild?.care_level ? `Pflegegrad ${selectedChild.care_level}` : "–"],
      ["Krankenkasse:", selectedChild?.health_insurance || "–"],
      ["Verhältnis zum Sitter:", relationship === "nicht_verwandt" ? "Nicht verwandt / nicht verschwägert" : "Verwandt bis 2. Grad"],
      ["Zeitraum:", periodText || "–"],
    ];
    meta.forEach(([label, value]) => {
      doc.setFont("helvetica", "bold");
      doc.text(label, 15, y);
      doc.setFont("helvetica", "normal");
      doc.text(value, 70, y);
      y += 6;
    });
    y += 4;

    const tableData = selectedBookings.map((b) => [
      formatDate(b.created_at),
      DAYS[b.day_of_week],
      `${formatTime(b.start_time)} – ${formatTime(b.end_time)}`,
      `${calcHours(b.start_time, b.end_time).toFixed(1)} Std.`,
      b.sitter_name,
      `${getEffectiveRate(b).toFixed(2)} €`,
      `${calcTotal(b).toFixed(2)} €`,
    ]);

    autoTable(doc, {
      startY: y,
      head: [["Datum", "Tag", "Zeitraum", "Stunden", "Fachkraft", "Satz/Std.", "Summe"]],
      body: tableData,
      foot: [["", "", "", "", "", "Gesamt:", `${selectedTotal.toFixed(2)} €`]],
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [74, 127, 181], textColor: 255 },
      footStyles: { fillColor: [240, 240, 240], fontStyle: "bold" },
      theme: "grid",
    });

    const finalY = (doc as any).lastAutoTable?.finalY ?? y + 60;

    let legalY = finalY + 12;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    const legalText =
      "Die Ersatzpflege wurde stundenweise (unter 8 Std./Tag) erbracht. " +
      "Es besteht kein Beschäftigungsverhältnis zwischen Sitter und Plattform. " +
      "Die aufgeführten Leistungen wurden tatsächlich erbracht und die Angaben sind vollständig und richtig.";
    const splitLegal = doc.splitTextToSize(legalText, pageW - 30);
    doc.text(splitLegal, 15, legalY);
    legalY += splitLegal.length * 4 + 12;

    if (legalY > 250) { doc.addPage(); legalY = 20; }
    const sigW = (pageW - 40) / 2;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.line(15, legalY + 10, 15 + sigW, legalY + 10);
    doc.text("Datum, Unterschrift Pflegeperson (Sitter)", 15, legalY + 15);
    doc.line(25 + sigW, legalY + 10, 25 + sigW + sigW, legalY + 10);
    doc.text("Datum, Unterschrift Sorgeberechtigte (Eltern)", 25 + sigW, legalY + 15);

    doc.save(`Leistungsnachweis_${selectedChild?.first_name ?? "Kind"}_${periodText.replace(/\s/g, "_") || "aktuell"}.pdf`);
    toast({ title: "PDF erstellt", description: "Der Leistungsnachweis wurde heruntergeladen." });
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex items-center justify-center pt-32">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-4xl">
          <button
            onClick={() => navigate("/eltern/profil")}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            Zurück zum Profil
          </button>

          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Receipt className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold text-foreground">Abrechnungs-Assistent</h1>
              <p className="text-sm text-muted-foreground">Leistungsnachweise für die Pflegekasse erstellen</p>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-6">

              {/* Kind-Auswahl & Stammdaten */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    Kind & Stammdaten
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {children.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Bitte legen Sie zuerst ein Kind in Ihrem{" "}
                      <button onClick={() => navigate("/eltern/profil")} className="text-primary underline">
                        Eltern-Profil
                      </button>{" "}
                      an.
                    </p>
                  ) : (
                    <>
                      <div>
                        <Label>Kind auswählen</Label>
                        <Select value={selectedChildId} onValueChange={setSelectedChildId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Kind wählen" />
                          </SelectTrigger>
                          <SelectContent>
                            {children.map((c) => (
                              <SelectItem key={c.id} value={c.id}>{c.first_name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {selectedChild && (
                        <div className="grid sm:grid-cols-2 gap-3 p-4 bg-muted/50 rounded-lg">
                          <div>
                            <p className="text-xs text-muted-foreground">Name</p>
                            <p className="text-sm font-medium text-foreground">{selectedChild.first_name || "–"}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Krankenkasse</p>
                            <p className="text-sm font-medium text-foreground">{selectedChild.health_insurance || "–"}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Versichertennummer</p>
                            <p className="text-sm font-medium text-foreground">{selectedChild.insurance_number || "–"}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Pflegegrad</p>
                            <p className="text-sm font-medium text-foreground">
                              {selectedChild.care_level ? `Pflegegrad ${selectedChild.care_level}` : "–"}
                            </p>
                          </div>
                          <p className="text-[11px] text-muted-foreground sm:col-span-2">
                            Diese Daten können im{" "}
                            <button onClick={() => navigate("/eltern/profil")} className="text-primary underline">Eltern-Profil</button>
                            {" "}bearbeitet werden.
                          </p>
                        </div>
                      )}

                      <div>
                        <Label>Verhältnis zum Sitter *</Label>
                        <Select value={relationship} onValueChange={setRelationship}>
                          <SelectTrigger>
                            <SelectValue placeholder="Bitte wählen" />
                          </SelectTrigger>
                          <SelectContent>
                            {RELATIONSHIP_OPTIONS.map((r) => (
                              <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Budget-Monitoring */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <AlertTriangle className={`w-4 h-4 ${budgetColor}`} />
                    Budget {currentYear}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Verbraucht (alle Einsätze {currentYear})</span>
                    <span className={`font-bold ${budgetColor}`}>{budgetUsed.toFixed(2)} € / {BUDGET_MAX.toFixed(2)} €</span>
                  </div>
                  <Progress
                    value={budgetPercent}
                    className={`h-3 ${budgetUsed >= BUDGET_MAX ? "[&>div]:bg-destructive" : budgetUsed >= BUDGET_WARN ? "[&>div]:bg-yellow-500" : "[&>div]:bg-sage"}`}
                  />
                  {budgetUsed >= BUDGET_MAX && (
                    <p className="text-xs text-destructive font-medium">
                      ⚠️ Budget überschritten! Nicht verbrauchte Kurzzeitpflege-Mittel (max. 806 €) können ggf. zusätzlich genutzt werden.
                    </p>
                  )}
                  {budgetUsed >= BUDGET_WARN && budgetUsed < BUDGET_MAX && (
                    <p className="text-xs text-yellow-600 font-medium">
                      ⚠️ Budget fast ausgeschöpft. Noch {(BUDGET_MAX - budgetUsed).toFixed(2)} € verbleibend.
                    </p>
                  )}
                  {selectedBookingIds.size > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Ausgewählte Termine: {selectedTotal.toFixed(2)} €
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Booking table with checkboxes */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center justify-between">
                    <span>Abgeschlossene Einsätze ({bookings.length})</span>
                    {bookings.length > 0 && (
                      <Button variant="ghost" size="sm" onClick={toggleAll} className="text-xs">
                        {selectedBookingIds.size === bookings.length ? "Alle abwählen" : "Alle auswählen"}
                      </Button>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {bookings.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      Noch keine abgeschlossenen Buchungen vorhanden.<br />
                      Buchungen mit Status „Abgeschlossen" erscheinen hier automatisch.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="py-2 px-1 w-8"></th>
                            <th className="text-left py-2 px-2 font-medium text-muted-foreground">Datum</th>
                            <th className="text-left py-2 px-2 font-medium text-muted-foreground">Fachkraft</th>
                            <th className="text-left py-2 px-2 font-medium text-muted-foreground">Zeit</th>
                            <th className="text-right py-2 px-2 font-medium text-muted-foreground">Satz</th>
                            <th className="text-right py-2 px-2 font-medium text-muted-foreground">Summe</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bookings.map((b) => (
                            <tr key={b.id} className={`border-b border-border/50 ${selectedBookingIds.has(b.id) ? "bg-primary/5" : ""}`}>
                              <td className="py-2 px-1">
                                <Checkbox
                                  checked={selectedBookingIds.has(b.id)}
                                  onCheckedChange={() => toggleBooking(b.id)}
                                />
                              </td>
                              <td className="py-2 px-2">{formatDate(b.created_at)}</td>
                              <td className="py-2 px-2">{b.sitter_name}</td>
                              <td className="py-2 px-2 whitespace-nowrap">
                                {formatTime(b.start_time)} – {formatTime(b.end_time)}
                              </td>
                              <td className="py-2 px-2 text-right">{getEffectiveRate(b).toFixed(2)} €</td>
                              <td className="py-2 px-2 text-right font-medium">{calcTotal(b).toFixed(2)} €</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t-2 border-border">
                            <td colSpan={5} className="py-2 px-2 font-semibold text-right">
                              Auswahl:
                            </td>
                            <td className="py-2 px-2 text-right font-bold text-primary">
                              {selectedTotal.toFixed(2)} €
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* E-Mail-Begleittext */}
              {selectedBookings.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Mail className="w-4 h-4 text-primary" />
                      E-Mail an die Krankenkasse
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="mb-3">
                      <Label htmlFor="kassen-email" className="text-sm font-medium mb-1 block">
                        E-Mail-Adresse der Krankenkasse (optional)
                      </Label>
                      <Input
                        id="kassen-email"
                        type="email"
                        placeholder="z.B. info@aok.de"
                        value={kassenEmail}
                        onChange={(e) => setKassenEmail(e.target.value)}
                        className="max-w-sm"
                      />
                    </div>
                    <div className="bg-muted rounded-lg p-4 text-sm text-foreground whitespace-pre-line font-mono leading-relaxed">
                      {emailText}
                    </div>
                    <div className="flex gap-2 mt-3">
                      <Button onClick={copyEmail} variant="outline" size="sm">
                        {copied ? <Check className="w-4 h-4 mr-2 text-sage" /> : <Copy className="w-4 h-4 mr-2" />}
                        {copied ? "Kopiert!" : "Text kopieren"}
                      </Button>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => {
                          const to = encodeURIComponent(kassenEmail.trim());
                          const subject = encodeURIComponent(
                            `Antrag auf Erstattung der Verhinderungspflege – ${selectedChild?.first_name || "Kind"}`
                          );
                          const body = encodeURIComponent(emailText);
                          window.open(`mailto:${to}?subject=${subject}&body=${body}`, "_self");
                        }}
                      >
                        <Mail className="w-4 h-4 mr-2" />
                        Im E-Mail-Programm öffnen
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">PDF erstellen</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Erstellt einen rechtssicheren Leistungsnachweis gemäß § 39 SGB XI. Nur markierte Termine werden berücksichtigt.
                  </p>
                  <Button
                    onClick={generatePDF}
                    disabled={selectedBookings.length === 0 || !selectedChild}
                    className="w-full"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Leistungsnachweis herunterladen
                  </Button>
                  {selectedBookings.length === 0 && (
                    <p className="text-xs text-muted-foreground/70 text-center">
                      Bitte wählen Sie Termine aus.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <h3 className="font-heading font-semibold text-foreground mb-2 text-sm">Hinweise zur Abrechnung</h3>
                  <ul className="text-xs text-muted-foreground space-y-2 list-disc pl-4">
                    <li>Nur Einsätze mit Status <strong>„Abgeschlossen"</strong> werden berücksichtigt.</li>
                    <li>Der Stundensatz wird zum Zeitpunkt der Buchung festgeschrieben.</li>
                    <li>Bei nicht verwandten Sitter:innen gilt ein erhöhter Erstattungsanspruch.</li>
                    <li>Das jährliche Budget für Verhinderungspflege beträgt 1.612 €.</li>
                    <li>Stammdaten (Krankenkasse, Vers.-Nr., Pflegegrad) werden im Eltern-Profil beim jeweiligen Kind gepflegt.</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BillingAssistant;
