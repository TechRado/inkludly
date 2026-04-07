import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  PartyPopper,
  Search,
  CalendarCheck,
  History,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import confetti from "canvas-confetti";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const BUDGET_MAX = 1612;
const BUDGET_WARN = 1400;

const KRANKENKASSEN = [
  "Techniker Krankenkasse (TK)",
  "Barmer",
  "DAK-Gesundheit",
  "AOK Bayern",
  "AOK Plus",
  "AOK Baden-Württemberg",
  "AOK Rheinland/Hamburg",
  "AOK Nordwest",
  "IKK classic",
  "Knappschaft",
  "hkk Krankenkasse",
  "Debeka (Privat)",
  "Allianz (Privat)",
  "Sonstige / Private Krankenkasse",
];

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
  last_billing_generated_at: string | null;
}

interface CompletedBooking {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  hourly_rate_at_booking: number | null;
  total_price: number | null;
  sitter_earnings: number | null;
  platform_fee: number | null;
  created_at: string;
  sitter_profile_id: string;
  sitter_name: string;
  sitter_hourly_rate: number | null;
}

interface BillingRecord {
  id: string;
  child_id: string;
  health_insurance: string;
  total_amount: number;
  booking_count: number;
  period_start: string | null;
  period_end: string | null;
  created_at: string;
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
  const [selectedKasse, setSelectedKasse] = useState("");
  const [kasseSearch, setKasseSearch] = useState("");
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successAmount, setSuccessAmount] = useState(0);
  const [billingHistory, setBillingHistory] = useState<BillingRecord[]>([]);
  const [showBounce, setShowBounce] = useState(false);
  const selectedChild = useMemo(
    () => children.find((c) => c.id === selectedChildId) ?? null,
    [children, selectedChildId]
  );

  // Sync selected Kasse from child's health_insurance
  useEffect(() => {
    if (selectedChild?.health_insurance) {
      const match = KRANKENKASSEN.find(
        (k) => k.toLowerCase() === selectedChild.health_insurance.toLowerCase()
      );
      setSelectedKasse(match || selectedChild.health_insurance);
    } else {
      setSelectedKasse("");
    }
  }, [selectedChild]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    if (!roles.includes("eltern")) { navigate("/"); return; }
    fetchData();
  }, [user, roles, authLoading]);

  const fetchData = async () => {
    if (!user || !profile) return;
    setLoading(true);

    const { data: kids } = await supabase
      .from("children")
      .select("id, first_name, health_insurance, insurance_number, care_level, last_billing_generated_at")
      .eq("parent_id", user.id)
      .order("created_at");

    if (kids && kids.length > 0) {
      setChildren(kids.map((k: any) => ({
        id: k.id,
        first_name: k.first_name,
        health_insurance: k.health_insurance ?? "",
        insurance_number: k.insurance_number ?? "",
        care_level: k.care_level ?? null,
        last_billing_generated_at: k.last_billing_generated_at ?? null,
      })));
      setSelectedChildId(kids[0].id);
    }

    const { data: bk } = await supabase
      .from("bookings")
      .select(`
        id, day_of_week, start_time, end_time,
        hourly_rate_at_booking, total_price, sitter_earnings, platform_fee, created_at,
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
          sitter_earnings: b.sitter_earnings,
          platform_fee: b.platform_fee,
          created_at: b.created_at,
          sitter_profile_id: b.sitter_profile_id,
          sitter_name: b.sitter_profiles?.profiles?.full_name ?? "Unbekannt",
          sitter_hourly_rate: b.sitter_profiles?.hourly_rate ?? null,
        }))
      );
    }

    // Fetch billing history
    const { data: history } = await supabase
      .from("billing_history")
      .select("id, child_id, health_insurance, total_amount, booking_count, period_start, period_end, created_at")
      .eq("parent_id", user.id)
      .order("created_at", { ascending: false });

    if (history) {
      setBillingHistory(history as BillingRecord[]);
    }

    setLoading(false);
  };

  const getEffectiveRate = (b: CompletedBooking) =>
    b.hourly_rate_at_booking ?? b.sitter_hourly_rate ?? 0;

  const isFeePaid = (b: CompletedBooking) => b.platform_fee != null && b.platform_fee > 0;

  // Sitter earnings for Pflegekasse PDF (excludes platform fee)
  const getSitterEarnings = (b: CompletedBooking) => {
    if (b.sitter_earnings != null) return b.sitter_earnings;
    return calcHours(b.start_time, b.end_time) * getEffectiveRate(b);
  };

  const calcHours = (start: string, end: string) => {
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);
    return Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
  };

  const calcTotal = (b: CompletedBooking) => {
    if (b.total_price != null) return b.total_price;
    return calcHours(b.start_time, b.end_time) * getEffectiveRate(b);
  };

  // Only fee-paid bookings are eligible for PDF export
  const billableBookings = useMemo(
    () => bookings.filter(isFeePaid),
    [bookings]
  );

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

  const formatTime = (t: string) => t.slice(0, 5);

  const currentYear = new Date().getFullYear();

  // Budget uses sitter_earnings only (what the Pflegekasse reimburses, excluding platform fee)
  const allYearBillableTotal = useMemo(
    () => billableBookings
      .filter((b) => new Date(b.created_at).getFullYear() === currentYear)
      .reduce((sum, b) => sum + getSitterEarnings(b), 0),
    [billableBookings, currentYear]
  );

  const selectedBookings = useMemo(
    () => billableBookings.filter((b) => selectedBookingIds.has(b.id)),
    [billableBookings, selectedBookingIds]
  );

  const selectedTotal = useMemo(
    () => selectedBookings.reduce((sum, b) => sum + getSitterEarnings(b), 0),
    [selectedBookings]
  );

  const budgetUsed = allYearBillableTotal;
  const budgetPercent = Math.min((budgetUsed / BUDGET_MAX) * 100, 100);
  const budgetColor = budgetUsed >= BUDGET_MAX ? "text-destructive" : budgetUsed >= BUDGET_WARN ? "text-yellow-600" : "text-sage";

  // Count non-billable bookings (fee not yet paid)
  const pendingFeeCount = bookings.filter((b) => !isFeePaid(b)).length;

  const toggleBooking = (id: string) => {
    setSelectedBookingIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedBookingIds.size === billableBookings.length) {
      setSelectedBookingIds(new Set());
    } else {
      setSelectedBookingIds(new Set(billableBookings.map((b) => b.id)));
    }
  };

  const periodText = useMemo(() => {
    if (selectedBookings.length === 0) return "";
    const dates = selectedBookings.map((b) => new Date(b.created_at));
    const min = new Date(Math.min(...dates.map((d) => d.getTime())));
    const max = new Date(Math.max(...dates.map((d) => d.getTime())));
    return `${min.toLocaleDateString("de-DE")} – ${max.toLocaleDateString("de-DE")}`;
  }, [selectedBookings]);

  const effectiveKasse = selectedKasse || selectedChild?.health_insurance || "[Krankenkasse]";

  const emailText = useMemo(() => {
    const kasse = effectiveKasse;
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
  }, [selectedChild, periodText, selectedTotal, profile, effectiveKasse]);

  const copyEmail = async () => {
    await navigator.clipboard.writeText(emailText);
    setCopied(true);
    toast({ title: "Kopiert", description: "E-Mail-Text wurde in die Zwischenablage kopiert." });
    setTimeout(() => setCopied(false), 2000);
  };

  const fireConfetti = () => {
    const duration = 2500;
    const end = Date.now() + duration;
    const colors = ["#4A7FB5", "#8FAE7E", "#F4A261", "#E76F51"];

    const frame = () => {
      confetti({
        particleCount: 4,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.7 },
        colors,
      });
      confetti({
        particleCount: 4,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.7 },
        colors,
      });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  };

  const generatePDF = async () => {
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
      ["Krankenkasse:", effectiveKasse],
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

    // PDF shows sitter earnings only (what the Pflegekasse reimburses)
    const tableData = selectedBookings.map((b) => [
      formatDate(b.created_at),
      DAYS[b.day_of_week],
      `${formatTime(b.start_time)} – ${formatTime(b.end_time)}`,
      `${calcHours(b.start_time, b.end_time).toFixed(1)} Std.`,
      b.sitter_name,
      `${getEffectiveRate(b).toFixed(2)} €`,
      `${getSitterEarnings(b).toFixed(2)} €`,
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
      "Die aufgeführten Leistungen wurden tatsächlich erbracht und die Angaben sind vollständig und richtig. " +
      "Hinweis: Inklusions-Match ist reiner Vermittler. Die Vergütung erfolgt im Rahmen einer Privatvereinbarung " +
      "direkt zwischen Eltern und Sitter (Direktabrechnung zwischen den Parteien).";
    const splitLegal = doc.splitTextToSize(legalText, pageW - 30);
    doc.text(splitLegal, 15, legalY);
    legalY += splitLegal.length * 4 + 10;

    // Quittungsfeld: Bestätigung des Erhalts der Vergütung
    if (legalY > 230) { doc.addPage(); legalY = 20; }
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Bestätigung des Erhalts der Vergütung", 15, legalY);
    legalY += 6;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("Hiermit bestätige ich den Erhalt der Vergütung in Höhe von:", 15, legalY);
    legalY += 6;
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text(`${selectedTotal.toFixed(2)} €`, 15, legalY);
    legalY += 8;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("Die Zahlung erfolgte als Direktabrechnung zwischen den Parteien.", 15, legalY);
    legalY += 10;

    // Signature lines
    if (legalY > 250) { doc.addPage(); legalY = 20; }
    const sigW = (pageW - 40) / 2;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.line(15, legalY + 10, 15 + sigW, legalY + 10);
    doc.text("Datum, Unterschrift Pflegeperson (Sitter)", 15, legalY + 15);
    doc.line(25 + sigW, legalY + 10, 25 + sigW + sigW, legalY + 10);
    doc.text("Datum, Unterschrift Sorgeberechtigte (Eltern)", 25 + sigW, legalY + 15);

    doc.save(`Leistungsnachweis_${selectedChild?.first_name ?? "Kind"}_${periodText.replace(/\s/g, "_") || "aktuell"}.pdf`);

    // Save billing history record & update last_billing_generated_at
    if (selectedChildId && user) {
      const now = new Date().toISOString();
      const dates = selectedBookings.map((b) => new Date(b.created_at));
      const minDate = new Date(Math.min(...dates.map((d) => d.getTime())));
      const maxDate = new Date(Math.max(...dates.map((d) => d.getTime())));

      const [, historyRes] = await Promise.all([
        supabase
          .from("children")
          .update({ last_billing_generated_at: now } as any)
          .eq("id", selectedChildId),
        supabase
          .from("billing_history")
          .insert({
            parent_id: user.id,
            child_id: selectedChildId,
            health_insurance: effectiveKasse,
            total_amount: selectedTotal,
            booking_count: selectedBookings.length,
            period_start: minDate.toISOString().slice(0, 10),
            period_end: maxDate.toISOString().slice(0, 10),
          } as any)
          .select()
          .single(),
      ]);

      setChildren((prev) =>
        prev.map((c) => c.id === selectedChildId ? { ...c, last_billing_generated_at: now } : c)
      );

      if (historyRes.data) {
        setBillingHistory((prev) => [historyRes.data as BillingRecord, ...prev]);
      }
    }

    // 🎉 Success moment
    setSuccessAmount(selectedTotal);
    setShowSuccessModal(true);
    setShowBounce(true);
    fireConfetti();
    setTimeout(() => setShowBounce(false), 800);
  };

  const filteredKassen = useMemo(
    () => KRANKENKASSEN.filter((k) => k.toLowerCase().includes(kasseSearch.toLowerCase())),
    [kasseSearch]
  );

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
    <>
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

          {/* Status-Leiste: Letzte Abrechnung */}
          {selectedChild && (
            <div className={`rounded-lg px-4 py-3 mb-6 text-sm flex items-center gap-2 ${
              selectedChild.last_billing_generated_at
                ? "bg-sage/10 border border-sage/20 text-foreground"
                : "bg-muted border border-border text-muted-foreground"
            }`}>
              {selectedChild.last_billing_generated_at ? (
                <>
                  <CalendarCheck className="w-4 h-4 text-sage shrink-0" />
                  <span>
                    ✅ Zuletzt erfolgreich abgerechnet am:{" "}
                    <span className="font-semibold">
                      {new Date(selectedChild.last_billing_generated_at).toLocaleDateString("de-DE", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })}
                    </span>
                  </span>
                </>
              ) : (
                <span>ℹ️ Du hast für diesen Zeitraum noch keinen Beleg erstellt.</span>
              )}
            </div>
          )}

          <motion.div
            animate={showBounce ? { scale: [1, 1.02, 0.98, 1] } : {}}
            transition={{ duration: 0.6, ease: "easeInOut" }}
            className="grid md:grid-cols-3 gap-6"
          >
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

                      {/* Krankenkassen-Auswahl */}
                      <div>
                        <Label>Pflegekasse / Krankenkasse</Label>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                          <Input
                            placeholder="Krankenkasse suchen…"
                            value={kasseSearch}
                            onChange={(e) => setKasseSearch(e.target.value)}
                            className="pl-9 mb-1"
                          />
                        </div>
                        {kasseSearch && filteredKassen.length > 0 && (
                          <div className="border rounded-md bg-popover shadow-md max-h-48 overflow-y-auto">
                            {filteredKassen.map((k) => (
                              <button
                                key={k}
                                onClick={() => { setSelectedKasse(k); setKasseSearch(""); }}
                                className={`w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors ${
                                  selectedKasse === k ? "bg-primary/10 font-medium text-primary" : "text-foreground"
                                }`}
                              >
                                {k}
                              </button>
                            ))}
                          </div>
                        )}
                        {selectedKasse && !kasseSearch && (
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-sm font-medium text-foreground">{selectedKasse}</span>
                            <button
                              onClick={() => setSelectedKasse("")}
                              className="text-xs text-muted-foreground hover:text-destructive"
                            >
                              ✕
                            </button>
                          </div>
                        )}
                        <p className="text-[11px] text-muted-foreground mt-1">
                          💡 Deine Pflegekasse ist rechtlich immer deiner Krankenkasse angegliedert. Wähle hier einfach deine normale Krankenkasse aus.
                        </p>
                      </div>

                      {selectedChild && (
                        <div className="grid sm:grid-cols-2 gap-3 p-4 bg-muted/50 rounded-lg">
                          <div>
                            <p className="text-xs text-muted-foreground">Name</p>
                            <p className="text-sm font-medium text-foreground">{selectedChild.first_name || "–"}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Krankenkasse</p>
                            <p className="text-sm font-medium text-foreground">{effectiveKasse || "–"}</p>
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
                    <div className="pt-2 border-t border-border/50">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Ausgewählte Termine</span>
                        <span className="font-semibold text-primary">{selectedTotal.toFixed(2)} €</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground mt-1">
                        <span>Nach Abrechnung verbleibend</span>
                        <span>{Math.max(0, BUDGET_MAX - budgetUsed).toFixed(2)} €</span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Booking table with checkboxes – only fee-paid bookings */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center justify-between">
                    <span>Abrechenbare Einsätze ({billableBookings.length})</span>
                    {billableBookings.length > 0 && (
                      <Button variant="ghost" size="sm" onClick={toggleAll} className="text-xs">
                        {selectedBookingIds.size === billableBookings.length ? "Alle abwählen" : "Alle auswählen"}
                      </Button>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {pendingFeeCount > 0 && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg px-3 py-2 mb-4">
                      <AlertTriangle className="w-3.5 h-3.5 text-yellow-600 shrink-0" />
                      {pendingFeeCount} Einsatz(e) ohne bezahlte Service-Gebühr – diese können erst nach Zahlung abgerechnet werden.
                    </div>
                  )}
                  {billableBookings.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      Noch keine abrechenbaren Buchungen vorhanden.<br />
                      Einsätze werden nach Bezahlung der Service-Gebühr hier freigeschaltet.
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
                            <th className="text-right py-2 px-2 font-medium text-muted-foreground">Erstattung</th>
                          </tr>
                        </thead>
                        <tbody>
                          {billableBookings.map((b) => (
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
                              <td className="py-2 px-2 text-right font-medium">{getSitterEarnings(b).toFixed(2)} €</td>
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
                      E-Mail an die {effectiveKasse}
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

              {/* Abrechnungshistorie */}
              {billingHistory.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <History className="w-4 h-4 text-primary" />
                      Abrechnungshistorie
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Datum</TableHead>
                            <TableHead>Kind</TableHead>
                            <TableHead>Zeitraum</TableHead>
                            <TableHead className="text-center">Einsätze</TableHead>
                            <TableHead className="text-right">Summe</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {billingHistory.map((record) => {
                            const child = children.find((c) => c.id === record.child_id);
                            return (
                              <TableRow key={record.id}>
                                <TableCell className="whitespace-nowrap">
                                  {new Date(record.created_at).toLocaleDateString("de-DE", {
                                    day: "2-digit",
                                    month: "2-digit",
                                    year: "numeric",
                                  })}
                                </TableCell>
                                <TableCell className="font-medium">
                                  {child?.first_name ?? "–"}
                                </TableCell>
                                <TableCell className="whitespace-nowrap text-muted-foreground">
                                  {record.period_start && record.period_end
                                    ? `${new Date(record.period_start).toLocaleDateString("de-DE")} – ${new Date(record.period_end).toLocaleDateString("de-DE")}`
                                    : "–"}
                                </TableCell>
                                <TableCell className="text-center">{record.booking_count}</TableCell>
                                <TableCell className="text-right font-semibold text-primary">
                                  {Number(record.total_amount).toFixed(2)} €
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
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

              {/* Zuletzt abgerechnet */}
              {selectedChild?.last_billing_generated_at && (
                <Card className="border-sage/30 bg-sage/5">
                  <CardContent className="pt-5">
                    <div className="flex items-center gap-2 mb-1">
                      <CalendarCheck className="w-4 h-4 text-sage" />
                      <span className="text-sm font-medium text-foreground">Zuletzt abgerechnet</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {new Date(selectedChild.last_billing_generated_at).toLocaleDateString("de-DE", {
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardContent className="pt-6">
                  <h3 className="font-heading font-semibold text-foreground mb-2 text-sm">Hinweise zur Abrechnung</h3>
                  <ul className="text-xs text-muted-foreground space-y-2 list-disc pl-4">
                    <li>Nur Einsätze mit bezahlter <strong>Service-Gebühr</strong> können abgerechnet werden.</li>
                    <li>Im PDF erscheint nur der <strong>Sitter-Lohn</strong> (ohne Service-Gebühr) – das ist der erstattungsfähige Betrag für die Pflegekasse.</li>
                    <li>Der Stundensatz wird zum Zeitpunkt der Buchung festgeschrieben.</li>
                    <li>Bei nicht verwandten Sitter:innen gilt ein erhöhter Erstattungsanspruch.</li>
                    <li>Das jährliche Budget für Verhinderungspflege beträgt 1.612 €.</li>
                    <li>Stammdaten (Krankenkasse, Vers.-Nr., Pflegegrad) werden im Eltern-Profil beim jeweiligen Kind gepflegt.</li>
                  </ul>
                </CardContent>
              </Card>

              {/* Legal Disclaimer */}
              <Card className="border-border/50">
                <CardContent className="pt-5">
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    <strong>Hinweis:</strong> Inklusions-Match ist reiner Vermittler. Die Vergütung erfolgt im Rahmen einer Privatvereinbarung direkt zwischen Eltern und Sitter (Direktabrechnung zwischen den Parteien). Bitte beachtet die geltenden Bestimmungen zur Anmeldung von Minijobs und zur Versteuerung von Einkünften.
                  </p>
                </CardContent>
              </Card>
            </div>
          </motion.div>
          </div>
        </div>
      </div>

      {/* 🎉 Success Modal */}
      <Dialog open={showSuccessModal} onOpenChange={setShowSuccessModal}>
        <DialogContent className="sm:max-w-md text-center">
          <DialogHeader className="items-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 12, delay: 0.2 }}
              className="w-20 h-20 rounded-full bg-sage/15 flex items-center justify-center mx-auto mb-3"
            >
              <motion.div
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ delay: 0.5, duration: 0.5 }}
              >
                <Check className="w-10 h-10 text-sage" strokeWidth={3} />
              </motion.div>
            </motion.div>
            <DialogTitle className="text-xl font-heading">Bürokratie besiegt! 🚀</DialogTitle>
            <DialogDescription className="text-base text-foreground/80 pt-2">
              Hervorragend! Du hast soeben den Abrechnungsbeleg für{" "}
              <span className="font-bold text-foreground">{selectedChild?.first_name || "dein Kind"}</span>{" "}
              erstellt und damit{" "}
              <span className="font-bold text-primary">{successAmount.toFixed(2)} €</span>{" "}
              zur Erstattung bei der{" "}
              <span className="font-semibold">{effectiveKasse}</span>{" "}
              vorbereitet.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <p className="text-sm text-muted-foreground">
              Vergiss nicht, den Nachweis zusammen mit dem E-Mail-Text an deine Pflegekasse zu senden.
            </p>
            <Button onClick={() => { setShowSuccessModal(false); navigate("/eltern/profil"); }} className="w-full">
              Zurück zum Dashboard
            </Button>
            <Button variant="outline" onClick={() => setShowSuccessModal(false)} className="w-full">
              Weitere Belege erstellen
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
    
  );
};

export default BillingAssistant;
