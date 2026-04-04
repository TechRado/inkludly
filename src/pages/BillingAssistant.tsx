import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Save,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

const CARE_LEVELS = [
  { value: "1", label: "Pflegegrad 1" },
  { value: "2", label: "Pflegegrad 2" },
  { value: "3", label: "Pflegegrad 3" },
  { value: "4", label: "Pflegegrad 4" },
  { value: "5", label: "Pflegegrad 5" },
];

const RELATIONSHIP_OPTIONS = [
  { value: "nicht_verwandt", label: "Nicht verwandt / nicht verschwägert" },
  { value: "verwandt_2_grad", label: "Verwandt bis 2. Grad" },
];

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
  const [saving, setSaving] = useState(false);
  const [bookings, setBookings] = useState<CompletedBooking[]>([]);
  const [copied, setCopied] = useState(false);

  // Billing form state
  const [childName, setChildName] = useState("");
  const [insuranceNumber, setInsuranceNumber] = useState("");
  const [careLevel, setCareLevel] = useState("");
  const [relationship, setRelationship] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!roles.includes("eltern")) {
      navigate("/");
      return;
    }
    fetchData();
  }, [user, roles, authLoading]);

  const fetchData = async () => {
    if (!user || !profile) return;
    setLoading(true);

    // Load saved billing data from profile
    const { data: prof } = await supabase
      .from("profiles")
      .select("child_name_for_billing, insurance_number, care_level")
      .eq("user_id", user.id)
      .single();

    if (prof) {
      setChildName((prof as any).child_name_for_billing ?? "");
      setInsuranceNumber((prof as any).insurance_number ?? "");
      setCareLevel((prof as any).care_level?.toString() ?? "");
    }

    // Fetch completed bookings with sitter info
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

  const saveBillingData = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        child_name_for_billing: childName,
        insurance_number: insuranceNumber,
        care_level: careLevel ? parseInt(careLevel) : null,
      } as any)
      .eq("user_id", user.id);

    if (error) {
      toast({ title: "Fehler", description: "Stammdaten konnten nicht gespeichert werden.", variant: "destructive" });
    } else {
      toast({ title: "Gespeichert", description: "Abrechnungsdaten wurden aktualisiert." });
    }
    setSaving(false);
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

  const grandTotal = useMemo(
    () => bookings.reduce((sum, b) => sum + calcTotal(b), 0),
    [bookings]
  );

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

  const formatTime = (t: string) => t.slice(0, 5);

  const periodText = useMemo(() => {
    if (bookings.length === 0) return "";
    const dates = bookings.map((b) => new Date(b.created_at));
    const min = new Date(Math.min(...dates.map((d) => d.getTime())));
    const max = new Date(Math.max(...dates.map((d) => d.getTime())));
    return `${min.toLocaleDateString("de-DE")} – ${max.toLocaleDateString("de-DE")}`;
  }, [bookings]);

  const generatePDF = () => {
    if (!relationship) {
      toast({
        title: "Pflichtfeld fehlt",
        description: "Bitte wählen Sie das Verhältnis zum Sitter aus.",
        variant: "destructive",
      });
      return;
    }

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();

    // Title
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(
      "Leistungsnachweis über erbrachte stundenweise\nErsatzpflege gemäß § 39 SGB XI",
      pageW / 2,
      20,
      { align: "center" }
    );

    // Meta info
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    let y = 38;
    const meta = [
      ["Sorgeberechtigte/r:", profile?.full_name ?? ""],
      ["Name des Kindes:", childName || "–"],
      ["Versichertennummer:", insuranceNumber || "–"],
      ["Pflegegrad:", careLevel ? `Pflegegrad ${careLevel}` : "–"],
      [
        "Verhältnis zum Sitter:",
        relationship === "nicht_verwandt"
          ? "Nicht verwandt / nicht verschwägert"
          : "Verwandt bis 2. Grad",
      ],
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

    // Table
    const tableData = bookings.map((b) => [
      formatDate(b.created_at),
      `${DAYS[b.day_of_week]}`,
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
      foot: [["", "", "", "", "", "Gesamt:", `${grandTotal.toFixed(2)} €`]],
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [74, 127, 181], textColor: 255 },
      footStyles: { fillColor: [240, 240, 240], fontStyle: "bold" },
      theme: "grid",
    });

    const finalY = (doc as any).lastAutoTable?.finalY ?? y + 60;

    // Legal text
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

    // Signature fields
    if (legalY > 250) {
      doc.addPage();
      legalY = 20;
    }
    const sigW = (pageW - 40) / 2;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");

    // Left: Sitter
    doc.line(15, legalY + 10, 15 + sigW, legalY + 10);
    doc.text("Datum, Unterschrift Pflegeperson (Sitter)", 15, legalY + 15);

    // Right: Parent
    doc.line(25 + sigW, legalY + 10, 25 + sigW + sigW, legalY + 10);
    doc.text("Datum, Unterschrift Sorgeberechtigte (Eltern)", 25 + sigW, legalY + 15);

    doc.save(`Leistungsnachweis_${periodText.replace(/\s/g, "_") || "aktuell"}.pdf`);
    toast({ title: "PDF erstellt", description: "Der Leistungsnachweis wurde heruntergeladen." });
  };

  const emailText = useMemo(() => {
    return `Sehr geehrte Damen und Herren,

anbei übersende ich Ihnen den Leistungsnachweis über erbrachte stundenweise Ersatzpflege gemäß § 39 SGB XI.

Versicherte/r: ${childName || "[Name des Kindes]"}
Versichertennummer: ${insuranceNumber || "[Versichertennummer]"}
Pflegegrad: ${careLevel ? `Pflegegrad ${careLevel}` : "[Pflegegrad]"}
Zeitraum: ${periodText || "[Zeitraum]"}
Gesamtsumme: ${grandTotal.toFixed(2)} €

Ich bitte um Erstattung des oben genannten Betrags auf das bei Ihnen hinterlegte Konto.

Bei Rückfragen stehe ich Ihnen gerne zur Verfügung.

Mit freundlichen Grüßen
${profile?.full_name ?? "[Ihr Name]"}`;
  }, [childName, insuranceNumber, careLevel, periodText, grandTotal, profile]);

  const copyEmail = async () => {
    await navigator.clipboard.writeText(emailText);
    setCopied(true);
    toast({ title: "Kopiert", description: "E-Mail-Text wurde in die Zwischenablage kopiert." });
    setTimeout(() => setCopied(false), 2000);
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
          {/* Back link */}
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
              <h1 className="font-heading text-2xl font-bold text-foreground">
                Abrechnungs-Assistent
              </h1>
              <p className="text-sm text-muted-foreground">
                Leistungsnachweise für die Pflegekasse erstellen
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Main content */}
            <div className="md:col-span-2 space-y-6">
              {/* Stammdaten */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    Stammdaten für Abrechnung
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="childName">Name des versicherten Kindes</Label>
                      <Input
                        id="childName"
                        value={childName}
                        onChange={(e) => setChildName(e.target.value)}
                        placeholder="Vor- und Nachname"
                      />
                    </div>
                    <div>
                      <Label htmlFor="insuranceNumber">Versichertennummer</Label>
                      <Input
                        id="insuranceNumber"
                        value={insuranceNumber}
                        onChange={(e) => setInsuranceNumber(e.target.value)}
                        placeholder="z.B. A123456789"
                      />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <Label>Pflegegrad</Label>
                      <Select value={careLevel} onValueChange={setCareLevel}>
                        <SelectTrigger>
                          <SelectValue placeholder="Pflegegrad wählen" />
                        </SelectTrigger>
                        <SelectContent>
                          {CARE_LEVELS.map((cl) => (
                            <SelectItem key={cl.value} value={cl.value}>
                              {cl.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Verhältnis zum Sitter *</Label>
                      <Select value={relationship} onValueChange={setRelationship}>
                        <SelectTrigger>
                          <SelectValue placeholder="Bitte wählen" />
                        </SelectTrigger>
                        <SelectContent>
                          {RELATIONSHIP_OPTIONS.map((r) => (
                            <SelectItem key={r.value} value={r.value}>
                              {r.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button onClick={saveBillingData} disabled={saving} variant="outline" size="sm">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                    Stammdaten speichern
                  </Button>
                </CardContent>
              </Card>

              {/* Booking table */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">
                    Abgeschlossene Einsätze ({bookings.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {bookings.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      Noch keine abgeschlossenen Buchungen vorhanden.
                      <br />
                      Buchungen mit Status „Abgeschlossen" erscheinen hier automatisch.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left py-2 px-2 font-medium text-muted-foreground">Datum</th>
                            <th className="text-left py-2 px-2 font-medium text-muted-foreground">Fachkraft</th>
                            <th className="text-left py-2 px-2 font-medium text-muted-foreground">Zeit</th>
                            <th className="text-right py-2 px-2 font-medium text-muted-foreground">Satz</th>
                            <th className="text-right py-2 px-2 font-medium text-muted-foreground">Summe</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bookings.map((b) => (
                            <tr key={b.id} className="border-b border-border/50">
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
                            <td colSpan={4} className="py-2 px-2 font-semibold text-right">
                              Gesamt:
                            </td>
                            <td className="py-2 px-2 text-right font-bold text-primary">
                              {grandTotal.toFixed(2)} €
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Email copy */}
              {bookings.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Copy className="w-4 h-4 text-primary" />
                      Begleittext für Pflegekasse
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-muted rounded-lg p-4 text-sm text-foreground whitespace-pre-line font-mono leading-relaxed">
                      {emailText}
                    </div>
                    <Button onClick={copyEmail} variant="outline" size="sm" className="mt-3">
                      {copied ? (
                        <Check className="w-4 h-4 mr-2 text-sage" />
                      ) : (
                        <Copy className="w-4 h-4 mr-2" />
                      )}
                      {copied ? "Kopiert!" : "Text kopieren"}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Generate PDF */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">PDF erstellen</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Erstellt einen rechtssicheren Leistungsnachweis gemäß § 39 SGB XI als PDF zum Download.
                  </p>
                  <Button
                    onClick={generatePDF}
                    disabled={bookings.length === 0}
                    className="w-full"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Leistungsnachweis herunterladen
                  </Button>
                  {bookings.length === 0 && (
                    <p className="text-xs text-muted-foreground/70 text-center">
                      Keine abgeschlossenen Einsätze vorhanden.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Info */}
              <Card>
                <CardContent className="pt-6">
                  <h3 className="font-heading font-semibold text-foreground mb-2 text-sm">
                    Hinweise zur Abrechnung
                  </h3>
                  <ul className="text-xs text-muted-foreground space-y-2 list-disc pl-4">
                    <li>
                      Nur Einsätze mit Status <strong>„Abgeschlossen"</strong> werden berücksichtigt.
                    </li>
                    <li>
                      Der Stundensatz wird zum Zeitpunkt der Buchung festgeschrieben.
                    </li>
                    <li>
                      Bei nicht verwandten Sitter:innen gilt ein erhöhter Erstattungsanspruch.
                    </li>
                    <li>
                      Das PDF enthält Unterschriftenfelder für Sitter und Sorgeberechtigte.
                    </li>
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
