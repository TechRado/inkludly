import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
import { useToast } from "@/hooks/use-toast";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Loader2,
  FileText,
  Copy,
  Check,
  Download,
  Receipt,
  AlertTriangle,
  Mail,
  Search,
  CalendarCheck,
  History,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Clock,
  Send,
  ShieldCheck,
  CalendarDays,
  Filter,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import confetti from "canvas-confetti";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const DAYS_FULL = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const BUDGET_MAX = 1612;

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

type TimeFilterType = "this_month" | "last_month" | "this_year" | "custom";

interface ChildData {
  id: string;
  first_name: string;
  health_insurance: string;
  insurance_number: string;
  care_level: number | null;
  birth_year: number | null;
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
  pdf_file_path: string | null;
}

/* ─── Collapsible Section (inkludly design) ─── */
function Section({
  label,
  icon,
  iconColor,
  expanded,
  onToggle,
  children: ch,
}: {
  label: string;
  icon: React.ReactNode;
  iconColor: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between p-5 rounded-[2.5rem] border-[3px] transition-all ${expanded ? "border-slate-800 bg-white shadow-xl" : "border-slate-50 bg-slate-50/50"}`}
      >
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center bg-white shadow-sm ${iconColor}`}>
            {icon}
          </div>
          <span className="font-black text-slate-700 text-lg">{label}</span>
        </div>
        {expanded ? <ChevronUp className="text-slate-400" /> : <ChevronDown className="text-slate-400" />}
      </button>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            {ch}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── Filter Chip ─── */
function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-full text-xs font-black transition-all whitespace-nowrap ${
        active ? "bg-slate-800 text-white shadow-sm" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
      }`}
    >
      {label}
    </button>
  );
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
  const [copied, setCopied] = useState(false);
  const [kassenEmail, setKassenEmail] = useState("");
  const [selectedKasse, setSelectedKasse] = useState("");
  const [kasseSearch, setKasseSearch] = useState("");
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successAmount, setSuccessAmount] = useState(0);
  const [billingHistory, setBillingHistory] = useState<BillingRecord[]>([]);
  const [showBounce, setShowBounce] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>("einsaetze");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [generatedPdfBlob, setGeneratedPdfBlob] = useState<Blob | null>(null);
  const [generatedPdfFilename, setGeneratedPdfFilename] = useState("");

  // Filter state
  const [timeFilter, setTimeFilter] = useState<TimeFilterType>("this_month");
  const [customDateFrom, setCustomDateFrom] = useState<Date | undefined>(undefined);
  const [customDateTo, setCustomDateTo] = useState<Date | undefined>(undefined);
  const [sitterFilter, setSitterFilter] = useState<string | null>(null);

  const selectedChild = useMemo(
    () => children.find((c) => c.id === selectedChildId) ?? null,
    [children, selectedChildId],
  );

  useEffect(() => {
    if (selectedChild?.health_insurance) {
      const match = KRANKENKASSEN.find((k) => k.toLowerCase() === selectedChild.health_insurance.toLowerCase());
      setSelectedKasse(match || selectedChild.health_insurance);
    } else {
      setSelectedKasse("");
    }
  }, [selectedChild]);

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

    const { data: kids } = await supabase
      .from("children")
      .select("id, first_name, health_insurance, insurance_number, care_level, birth_year, last_billing_generated_at")
      .eq("parent_id", user.id)
      .order("created_at");

    if (kids && kids.length > 0) {
      setChildren(
        kids.map((k: any) => ({
          id: k.id,
          first_name: k.first_name,
          health_insurance: k.health_insurance ?? "",
          insurance_number: k.insurance_number ?? "",
          care_level: k.care_level ?? null,
          birth_year: k.birth_year ?? null,
          last_billing_generated_at: k.last_billing_generated_at ?? null,
        })),
      );
      setSelectedChildId(kids[0].id);
    }

    const { data: bk } = await supabase
      .from("bookings")
      .select(
        `
        id, day_of_week, start_time, end_time,
        hourly_rate_at_booking, total_price, sitter_earnings, platform_fee, created_at,
        sitter_profile_id,
        sitter_profiles!bookings_sitter_profile_id_fkey (
          hourly_rate,
          profiles!sitter_profiles_profile_id_fkey ( full_name )
        )
      `,
      )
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
        })),
      );
    }

    const { data: history } = await supabase
      .from("billing_history")
      .select("id, child_id, health_insurance, total_amount, booking_count, period_start, period_end, created_at, pdf_file_path")
      .eq("parent_id", user.id)
      .order("created_at", { ascending: false });

    if (history) setBillingHistory(history as BillingRecord[]);
    setLoading(false);
  };

  const getEffectiveRate = (b: CompletedBooking) => b.hourly_rate_at_booking ?? b.sitter_hourly_rate ?? 0;

  const getSitterEarnings = (b: CompletedBooking) => {
    if (b.sitter_earnings != null) return b.sitter_earnings;
    return calcHours(b.start_time, b.end_time) * getEffectiveRate(b);
  };

  const calcHours = (start: string, end: string) => {
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);
    return Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
  };

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

  const formatTime = (t: string) => t.slice(0, 5);

  const currentYear = new Date().getFullYear();

  // Unique sitter names for filter
  const uniqueSitterNames = useMemo(() => [...new Set(bookings.map((b) => b.sitter_name))].sort(), [bookings]);

  // Filtered bookings based on time & sitter filters
  const filteredBookings = useMemo(() => {
    const now = new Date();
    return bookings.filter((b) => {
      const d = new Date(b.created_at);

      // Time filter
      if (timeFilter === "this_month") {
        if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) return false;
      } else if (timeFilter === "last_month") {
        const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        if (d.getMonth() !== lm.getMonth() || d.getFullYear() !== lm.getFullYear()) return false;
      } else if (timeFilter === "this_year") {
        if (d.getFullYear() !== now.getFullYear()) return false;
      } else if (timeFilter === "custom") {
        if (customDateFrom && d < customDateFrom) return false;
        if (customDateTo) {
          const endOfDay = new Date(customDateTo);
          endOfDay.setHours(23, 59, 59, 999);
          if (d > endOfDay) return false;
        }
      }

      // Sitter filter
      if (sitterFilter && b.sitter_name !== sitterFilter) return false;

      return true;
    });
  }, [bookings, timeFilter, customDateFrom, customDateTo, sitterFilter]);

  const allYearTotal = useMemo(
    () =>
      bookings
        .filter((b) => new Date(b.created_at).getFullYear() === currentYear)
        .reduce((sum, b) => sum + getSitterEarnings(b), 0),
    [bookings, currentYear],
  );

  const selectedBookings = useMemo(
    () => filteredBookings.filter((b) => selectedBookingIds.has(b.id)),
    [filteredBookings, selectedBookingIds],
  );

  const selectedTotal = useMemo(
    () => selectedBookings.reduce((sum, b) => sum + getSitterEarnings(b), 0),
    [selectedBookings],
  );

  const budgetUsed = allYearTotal;
  const budgetPercent = Math.min((budgetUsed / BUDGET_MAX) * 100, 100);

  const toggleBooking = (id: string) => {
    setSelectedBookingIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    setSelectedBookingIds(new Set(filteredBookings.map((b) => b.id)));
  };

  const deselectAll = () => {
    setSelectedBookingIds(new Set());
  };

  const allSelected = filteredBookings.length > 0 && filteredBookings.every((b) => selectedBookingIds.has(b.id));

  const effectiveKasse = selectedKasse || selectedChild?.health_insurance || "[Krankenkasse]";

  const periodText = useMemo(() => {
    if (selectedBookings.length === 0) return "";
    const dates = selectedBookings.map((b) => new Date(b.created_at));
    const min = new Date(Math.min(...dates.map((d) => d.getTime())));
    const max = new Date(Math.max(...dates.map((d) => d.getTime())));
    return `${min.toLocaleDateString("de-DE")} – ${max.toLocaleDateString("de-DE")}`;
  }, [selectedBookings]);

  // Validation
  const missingData = useMemo(() => {
    const issues: string[] = [];
    if (!selectedChild?.first_name) issues.push("Name des Kindes");
    if (!selectedChild?.insurance_number) issues.push("Versichertennummer");
    return issues;
  }, [selectedChild]);

  const canExport = missingData.length === 0 && selectedBookings.length > 0 && selectedChild;

  const emailText = useMemo(() => {
    const parentName = profile?.full_name ?? "[Ihr Name]";
    const childName = selectedChild?.first_name || "[Name des Kindes]";
    const childBirthday = selectedChild?.birth_year ? `Geburtsjahr ${selectedChild.birth_year}` : "[Geburtsdatum]";
    const insuranceNumber = selectedChild?.insurance_number || "[Versichertennummer]";

    const sitterNames = [...new Set(selectedBookings.map((b) => b.sitter_name))].join(", ") || "[Sitter-Name]";
    const dates = periodText || "[Zeitraum]";
    const totalHours = selectedBookings.reduce((sum, b) => sum + calcHours(b.start_time, b.end_time), 0);
    const avgRate =
      selectedBookings.length > 0
        ? selectedBookings.reduce((sum, b) => sum + getEffectiveRate(b), 0) / selectedBookings.length
        : 0;
    const totalAmount = selectedTotal.toFixed(2);

    return `Sehr geehrte Damen und Herren,

hiermit beantrage ich, ${parentName}, für mein versichertes Kind:

Name: ${childName} | Geburtsdatum: ${childBirthday} | Versichertennummer: ${insuranceNumber}

die Erstattung der Kosten für die erbrachte Verhinderungspflege.

Die Ersatzpflege wurde durch die nicht mit dem Pflegebedürftigen bis zum zweiten Grade verwandte oder verschwägerte Person ${sitterNames} durchgeführt.

Details zum Einsatz:
Datum: ${dates}
Zeitraum: ${totalHours.toFixed(1)} Stunden zu ${avgRate.toFixed(2)} €/Std.
Gesamtbetrag: ${totalAmount} €

Die Pflege fand im häuslichen Umfeld statt. Ich bestätige die Richtigkeit der Angaben. Bitte überweisen Sie den Betrag auf mein hinterlegtes Konto.

Mit freundlichen Grüßen,
${parentName}
(Digital eingereicht via App)`;
  }, [selectedChild, profile, selectedBookings, selectedTotal, periodText]);

  const copyEmail = async () => {
    await navigator.clipboard.writeText(emailText);
    setCopied(true);
    toast({ title: "Kopiert", description: "Text wurde in die Zwischenablage kopiert." });
    setTimeout(() => setCopied(false), 2000);
  };

  const fireConfetti = () => {
    const duration = 2500;
    const end = Date.now() + duration;
    const colors = ["#4A7FB5", "#8FAE7E", "#F4A261", "#E76F51"];
    const frame = () => {
      confetti({ particleCount: 4, angle: 60, spread: 55, origin: { x: 0, y: 0.7 }, colors });
      confetti({ particleCount: 4, angle: 120, spread: 55, origin: { x: 1, y: 0.7 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  };

  const handleExportClick = () => {
    if (!canExport) {
      toast({
        title: "Profil unvollständig",
        description: `Bitte vervollständige: ${missingData.join(", ")}`,
        variant: "destructive",
      });
      return;
    }
    setShowConfirmModal(true);
  };

  /* ─── PDF: Leistungsnachweis ─── */
  const generatePDF = async () => {
    setShowConfirmModal(false);

    const parentName = profile?.full_name ?? "";
    const childName = selectedChild?.first_name || "";
    const insuranceNumber = selectedChild?.insurance_number || "";
    const careLevel = selectedChild?.care_level ? `Pflegegrad ${selectedChild.care_level}` : "–";

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const ml = 20;
    const cw = pageW - ml * 2;

    // Title
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    const titleLines = doc.splitTextToSize(
      "Leistungsnachweis über erbrachte stundenweise Ersatzpflege gemäß § 39 SGB XI",
      cw,
    );
    doc.text(titleLines, ml, 22);

    let y = 22 + titleLines.length * 6 + 6;

    // Stammdaten block
    const stammdaten = [
      ["Sorgeberechtigte/r:", parentName],
      ["Name des Kindes:", childName],
      ["Versichertennummer:", insuranceNumber],
      ["Pflegegrad:", careLevel],
      ["Verhältnis zum Sitter:", "Nicht verwandt / nicht verschwägert"],
      ["Zeitraum:", periodText || "–"],
    ];

    autoTable(doc, {
      startY: y,
      body: stammdaten,
      theme: "plain",
      styles: { fontSize: 9, cellPadding: { top: 1.5, bottom: 1.5, left: 2, right: 2 } },
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 50 },
        1: { cellWidth: cw - 50 },
      },
      margin: { left: ml, right: ml },
    });

    y = (doc as any).lastAutoTable?.finalY ?? y + 40;
    y += 6;

    // Leistungstabelle
    const tableData = selectedBookings.map((b) => [
      formatDate(b.created_at),
      DAYS_FULL[b.day_of_week] ?? DAYS[b.day_of_week],
      `${formatTime(b.start_time)} – ${formatTime(b.end_time)}`,
      `${calcHours(b.start_time, b.end_time).toFixed(1)}`,
      b.sitter_name,
      `${getEffectiveRate(b).toFixed(2)} €`,
      `${getSitterEarnings(b).toFixed(2)} €`,
    ]);

    autoTable(doc, {
      startY: y,
      head: [["Datum", "Tag", "Zeitraum", "Std.", "Fachkraft", "Satz/Std.", "Summe"]],
      body: tableData,
      foot: [["", "", "", "", "", "Gesamt:", `${selectedTotal.toFixed(2)} €`]],
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [74, 127, 181], textColor: 255 },
      footStyles: { fillColor: [240, 240, 240], fontStyle: "bold" },
      theme: "grid",
      margin: { left: ml, right: ml },
    });

    let cy = (doc as any).lastAutoTable?.finalY ?? y + 60;
    cy += 10;

    // Rechtliche Texte
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const legalText1 =
      "Die Ersatzpflege wurde stundenweise (unter 8 Std./Tag) erbracht. Es besteht kein Beschäftigungsverhältnis zwischen Sitter und Plattform.";
    const legalText2 =
      "Die aufgeführten Leistungen wurden tatsächlich erbracht und die Angaben sind vollständig und richtig.";

    const l1 = doc.splitTextToSize(legalText1, cw);
    doc.text(l1, ml, cy);
    cy += l1.length * 4 + 4;

    const l2 = doc.splitTextToSize(legalText2, cw);
    doc.text(l2, ml, cy);
    cy += l2.length * 4 + 20;

    // Check for page overflow before signatures
    if (cy > 250) {
      doc.addPage();
      cy = 25;
    }

    // Unterschriften-Felder (zwei Boxen nebeneinander)
    const boxW = (cw - 10) / 2;
    const boxH = 30;

    // Left box
    doc.setDrawColor(180);
    doc.setLineWidth(0.3);
    doc.rect(ml, cy, boxW, boxH);
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text("Datum, Unterschrift Sitter", ml + 3, cy + boxH - 4);

    // Right box
    doc.rect(ml + boxW + 10, cy, boxW, boxH);
    doc.text("Datum, Unterschrift Sorgeberechtigte", ml + boxW + 13, cy + boxH - 4);

    cy += boxH + 10;

    // Footer
    doc.setFontSize(7);
    doc.setTextColor(150);
    doc.text("Erstellt mit SpezialSitter · www.spezialsitter.de", ml, 285);

    const filename = `Leistungsnachweis_${childName.replace(/\s/g, "_")}_${periodText.replace(/\s/g, "_") || "aktuell"}.pdf`;
    const pdfBlob = doc.output("blob");
    setGeneratedPdfBlob(pdfBlob);
    setGeneratedPdfFilename(filename);

    // Save billing history & upload PDF to storage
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

      setChildren((prev) => prev.map((c) => (c.id === selectedChildId ? { ...c, last_billing_generated_at: now } : c)));

      // Upload PDF to storage and save path
      if (historyRes.data) {
        const historyId = (historyRes.data as any).id;
        const storagePath = `${user.id}/${historyId}.pdf`;

        const { error: uploadError } = await supabase.storage
          .from("billing-pdfs")
          .upload(storagePath, pdfBlob, { contentType: "application/pdf" });

        if (!uploadError) {
          await supabase
            .from("billing_history")
            .update({ pdf_file_path: storagePath } as any)
            .eq("id", historyId);

          setBillingHistory((prev) => [{ ...(historyRes.data as BillingRecord), pdf_file_path: storagePath }, ...prev]);
        } else {
          console.error("PDF upload failed:", uploadError);
          setBillingHistory((prev) => [{ ...(historyRes.data as BillingRecord), pdf_file_path: null }, ...prev]);
        }
      }
    }

    // Auto-download PDF
    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setSuccessAmount(selectedTotal);
    setShowSuccessModal(true);
    setShowBounce(true);
    fireConfetti();
    setTimeout(() => setShowBounce(false), 800);
  };

  const filteredKassen = useMemo(
    () => KRANKENKASSEN.filter((k) => k.toLowerCase().includes(kasseSearch.toLowerCase())),
    [kasseSearch],
  );

  const toggleSection = (id: string) => setExpandedSection(expandedSection === id ? null : id);

  if (authLoading || loading) {
    return (
      <AppShell backTo="/eltern/profil" title="Abrechnung">
        <div className="flex items-center justify-center pt-32">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  return (
    <>
      <AppShell backTo="/eltern/profil" title="Abrechnung">
        <div className="space-y-6 max-w-2xl mx-auto p-4 pb-6">
          {/* HEADER */}
          <div className="flex items-center gap-4 mb-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center shadow-sm">
              <Receipt className="w-7 h-7 text-emerald-600" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-800 tracking-tight">Abrechnungs-Assistent</h1>
              <p className="text-sm text-slate-400 font-medium">Leistungsnachweis § 39 SGB XI</p>
            </div>
          </div>

          {/* BUDGET BAR */}
          <motion.div
            animate={showBounce ? { scale: [1, 1.02, 0.98, 1] } : {}}
            transition={{ duration: 0.6 }}
            className="p-5 bg-emerald-50 rounded-[2rem] border-2 border-emerald-100"
          >
            <p className="text-[10px] font-black uppercase text-emerald-600 mb-1">Jahresbudget {currentYear}</p>
            <div className="flex items-end justify-between">
              <p className="text-2xl font-black text-emerald-700">
                {Math.max(0, BUDGET_MAX - budgetUsed)
                  .toFixed(2)
                  .replace(".", ",")}{" "}
                €
              </p>
              <p className="text-xs font-bold text-emerald-500">von {BUDGET_MAX.toFixed(2).replace(".", ",")} €</p>
            </div>
            <div className="mt-3 h-2 bg-emerald-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${budgetPercent}%` }}
              />
            </div>
            <p className="text-[10px] font-bold text-emerald-500 mt-1">
              {budgetUsed.toFixed(2).replace(".", ",")} € verbraucht
            </p>
            {budgetUsed >= BUDGET_MAX && (
              <p className="text-[10px] font-bold text-red-500 mt-1">
                ⚠️ Budget überschritten! Max. 806 € zusätzlich aus Kurzzeitpflege möglich.
              </p>
            )}
          </motion.div>

          {/* VALIDATION HINT */}
          {missingData.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-start gap-3 p-4 bg-amber-50 rounded-2xl border-2 border-amber-200"
            >
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-black text-amber-700">Profil unvollständig</p>
                <p className="text-xs text-amber-600 mt-0.5">
                  Bitte vervollständige dein Profil für den Export: <strong>{missingData.join(", ")}</strong>
                </p>
                <button
                  onClick={() => navigate("/eltern/profil")}
                  className="mt-2 text-xs font-black text-amber-700 underline"
                >
                  Zum Profil →
                </button>
              </div>
            </motion.div>
          )}

          {/* SECTION: KIND & STAMMDATEN */}
          <Section
            label="Kind & Stammdaten"
            icon={<FileText className="w-5 h-5" />}
            iconColor="text-blue-500"
            expanded={expandedSection === "stammdaten"}
            onToggle={() => toggleSection("stammdaten")}
          >
            <div className="p-6 space-y-4">
              {children.length === 0 ? (
                <p className="text-sm text-slate-400 font-medium text-center py-4">
                  Bitte lege zuerst ein Kind im{" "}
                  <button onClick={() => navigate("/eltern/profil")} className="text-blue-500 underline font-bold">
                    Profil
                  </button>{" "}
                  an.
                </p>
              ) : (
                <>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Kind auswählen</label>
                    <select
                      value={selectedChildId}
                      onChange={(e) => setSelectedChildId(e.target.value)}
                      className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm"
                    >
                      {children.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.first_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-2">
                      Pflegekasse / Krankenkasse
                    </label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 pointer-events-none" />
                      <input
                        placeholder="Krankenkasse suchen…"
                        value={kasseSearch}
                        onChange={(e) => setKasseSearch(e.target.value)}
                        className="w-full p-3 pl-9 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm"
                      />
                    </div>
                    {kasseSearch && filteredKassen.length > 0 && (
                      <div className="border-2 border-slate-100 rounded-xl bg-white shadow-lg max-h-48 overflow-y-auto mt-1">
                        {filteredKassen.map((k) => (
                          <button
                            key={k}
                            onClick={() => {
                              setSelectedKasse(k);
                              setKasseSearch("");
                            }}
                            className={`w-full text-left px-4 py-2.5 text-sm font-bold hover:bg-slate-50 transition-colors ${selectedKasse === k ? "bg-emerald-50 text-emerald-700" : "text-slate-700"}`}
                          >
                            {k}
                          </button>
                        ))}
                      </div>
                    )}
                    {selectedKasse && !kasseSearch && (
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-sm font-bold text-slate-700">{selectedKasse}</span>
                        <button
                          onClick={() => setSelectedKasse("")}
                          className="text-xs text-slate-400 hover:text-red-500 font-bold"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>

                  {selectedChild && (
                    <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 rounded-2xl">
                      <InfoField label="Name" value={selectedChild.first_name} />
                      <InfoField
                        label="Geburtsjahr"
                        value={selectedChild.birth_year ? String(selectedChild.birth_year) : "–"}
                      />
                      <InfoField
                        label="Versichertennr."
                        value={selectedChild.insurance_number || "–"}
                        warn={!selectedChild.insurance_number}
                      />
                      <InfoField
                        label="Pflegegrad"
                        value={selectedChild.care_level ? `Pflegegrad ${selectedChild.care_level}` : "–"}
                      />
                      <InfoField label="Krankenkasse" value={effectiveKasse} />
                      <div className="col-span-2">
                        <button
                          onClick={() => navigate("/eltern/profil")}
                          className="text-[10px] font-bold text-blue-500 underline"
                        >
                          Im Profil bearbeiten →
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </Section>

          {/* SECTION: EINSÄTZE */}
          <Section
            label={`Einsätze (${filteredBookings.length})`}
            icon={<CalendarCheck className="w-5 h-5" />}
            iconColor="text-emerald-500"
            expanded={expandedSection === "einsaetze"}
            onToggle={() => toggleSection("einsaetze")}
          >
            <div className="p-6 space-y-4">
              {/* FILTER BAR */}
              <div className="space-y-3">
                {/* Time filter chips */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <CalendarDays className="w-4 h-4 text-slate-400" />
                    <span className="text-[10px] font-black uppercase text-slate-400">Zeitraum</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Chip
                      label="Diesen Monat"
                      active={timeFilter === "this_month"}
                      onClick={() => setTimeFilter("this_month")}
                    />
                    <Chip
                      label="Letzter Monat"
                      active={timeFilter === "last_month"}
                      onClick={() => setTimeFilter("last_month")}
                    />
                    <Chip
                      label="Dieses Jahr"
                      active={timeFilter === "this_year"}
                      onClick={() => setTimeFilter("this_year")}
                    />
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          className={`px-4 py-2 rounded-full text-xs font-black transition-all whitespace-nowrap ${
                            timeFilter === "custom"
                              ? "bg-slate-800 text-white shadow-sm"
                              : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                          }`}
                          onClick={() => setTimeFilter("custom")}
                        >
                          Individuell
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-3" align="start">
                        <div className="space-y-3">
                          <div>
                            <p className="text-[10px] font-black uppercase text-slate-400 mb-1">Von</p>
                            <Calendar
                              mode="single"
                              selected={customDateFrom}
                              onSelect={(d) => {
                                setCustomDateFrom(d);
                                setTimeFilter("custom");
                              }}
                              className="p-0 pointer-events-auto"
                            />
                          </div>
                          <div>
                            <p className="text-[10px] font-black uppercase text-slate-400 mb-1">Bis</p>
                            <Calendar
                              mode="single"
                              selected={customDateTo}
                              onSelect={(d) => {
                                setCustomDateTo(d);
                                setTimeFilter("custom");
                              }}
                              className="p-0 pointer-events-auto"
                            />
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                {/* Sitter filter chips */}
                {uniqueSitterNames.length > 1 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Filter className="w-4 h-4 text-slate-400" />
                      <span className="text-[10px] font-black uppercase text-slate-400">Fachkraft</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Chip label="Alle" active={sitterFilter === null} onClick={() => setSitterFilter(null)} />
                      {uniqueSitterNames.map((name) => (
                        <Chip
                          key={name}
                          label={name}
                          active={sitterFilter === name}
                          onClick={() => setSitterFilter(name)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Hint text */}
              <div className="p-3 bg-blue-50 rounded-xl">
                <p className="text-xs text-blue-600 font-medium">
                  Wähle die Einsätze aus, die du bei der Krankenkasse einreichen möchtest. Privat bezahlte Einsätze
                  kannst du weglassen.
                </p>
              </div>

              {/* Select all / deselect all */}
              {filteredBookings.length > 0 && (
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-400">{filteredBookings.length} Einsätze</p>
                  <button
                    onClick={allSelected ? deselectAll : selectAll}
                    className="text-xs font-black text-slate-600 hover:text-slate-800 transition-colors"
                  >
                    {allSelected ? "Alle abwählen" : "Alle auswählen"}
                  </button>
                </div>
              )}

              {/* Booking list */}
              {filteredBookings.length === 0 ? (
                <p className="text-sm text-slate-400 font-medium text-center py-6">
                  Keine Einsätze im gewählten Zeitraum.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredBookings.map((b) => (
                    <motion.div
                      key={b.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                        selectedBookingIds.has(b.id)
                          ? "border-emerald-400 bg-emerald-50"
                          : "border-slate-100 bg-white hover:border-slate-200"
                      }`}
                      onClick={() => toggleBooking(b.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="font-black text-slate-700 text-sm">{b.sitter_name}</p>
                          <p className="text-xs text-slate-400 font-medium">
                            {formatDate(b.created_at)} · {DAYS[b.day_of_week]} · {formatTime(b.start_time)} –{" "}
                            {formatTime(b.end_time)}
                          </p>
                          <p className="text-xs font-bold text-slate-500 mt-0.5">
                            {calcHours(b.start_time, b.end_time).toFixed(1)} Std. × {getEffectiveRate(b).toFixed(2)} € ={" "}
                            <span className="text-emerald-600">{getSitterEarnings(b).toFixed(2)} €</span>
                          </p>
                        </div>

                        <div className="ml-3 shrink-0">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center border-2 transition-all ${
                              selectedBookingIds.has(b.id)
                                ? "bg-emerald-500 border-emerald-500 text-white"
                                : "bg-white border-slate-200 text-slate-300"
                            }`}
                          >
                            <Check className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}

              {/* Summary bar */}
              {selectedBookingIds.size > 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="p-4 bg-slate-800 rounded-2xl flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-400">{selectedBookings.length} Einsätze ausgewählt</p>
                    <p className="text-lg font-black text-white">{selectedTotal.toFixed(2)} €</p>
                  </div>
                  <button
                    onClick={handleExportClick}
                    disabled={!canExport}
                    className="px-5 py-3 bg-emerald-500 text-white rounded-2xl font-black text-sm hover:bg-emerald-600 transition-all hover:scale-105 disabled:opacity-40 disabled:hover:scale-100 flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    PDF erstellen
                  </button>
                </motion.div>
              )}
            </div>
          </Section>

          {/* SECTION: E-MAIL */}
          {selectedBookings.length > 0 && (
            <Section
              label="An Krankenkasse senden"
              icon={<Mail className="w-5 h-5" />}
              iconColor="text-blue-500"
              expanded={expandedSection === "email"}
              onToggle={() => toggleSection("email")}
            >
              <div className="p-6 space-y-4">
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 ml-2">
                    E-Mail-Adresse der Krankenkasse
                  </label>
                  <input
                    type="email"
                    placeholder="z.B. info@aok.de"
                    value={kassenEmail}
                    onChange={(e) => setKassenEmail(e.target.value)}
                    className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm"
                  />
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl text-xs text-slate-600 font-medium whitespace-pre-line leading-relaxed">
                  {emailText}
                </div>

                {/* Download button */}
                <button
                  onClick={() => {
                    if (!generatedPdfBlob) return;
                    const url = URL.createObjectURL(generatedPdfBlob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = generatedPdfFilename || "Leistungsnachweis.pdf";
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                  }}
                  disabled={!generatedPdfBlob}
                  className="w-full flex items-center justify-center gap-2 p-3 bg-emerald-600 rounded-2xl text-sm font-black text-white hover:bg-emerald-700 transition-all disabled:opacity-40"
                >
                  <Download className="w-4 h-4" />
                  Leistungsnachweis herunterladen
                </button>

                <div className="flex gap-2">
                  <button
                    onClick={copyEmail}
                    className="flex-1 flex items-center justify-center gap-2 p-3 bg-slate-100 rounded-2xl text-sm font-black text-slate-600 hover:bg-slate-200 transition-all"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                    {copied ? "Kopiert!" : "Kopieren"}
                  </button>
                  <button
                    onClick={async () => {
                      const childName = selectedChild?.first_name || "Kind";
                      const insNr = selectedChild?.insurance_number || "";
                      const subject = `Leistungsnachweis Verhinderungspflege - ${childName}${insNr ? ` - ${insNr}` : ""}`;
                      const body = `Sehr geehrte Damen und Herren, anbei erhalten Sie den Leistungsnachweis über erbrachte stundenweise Ersatzpflege für mein Kind ${childName}. Das Dokument befindet sich im Anhang.`;

                      if (generatedPdfBlob) {
                        const pdfFile = new File([generatedPdfBlob], generatedPdfFilename || "Leistungsnachweis.pdf", {
                          type: "application/pdf",
                        });

                        if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
                          try {
                            await navigator.share({
                              files: [pdfFile],
                              title: subject,
                              text: body,
                            });
                            setSuccessAmount(selectedTotal);
                            setShowSuccessModal(true);
                            fireConfetti();
                            return;
                          } catch (err: any) {
                            if (err.name === "AbortError") return;
                          }
                        }
                      }

                      // Desktop fallback
                      if (generatedPdfBlob) {
                        const url = URL.createObjectURL(generatedPdfBlob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = generatedPdfFilename || "Leistungsnachweis.pdf";
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                      }

                      const to = encodeURIComponent(kassenEmail.trim());
                      const subjectEnc = encodeURIComponent(subject);
                      const bodyEnc = encodeURIComponent(body);
                      window.location.href = `mailto:${to}?subject=${subjectEnc}&body=${bodyEnc}`;

                      setSuccessAmount(selectedTotal);
                      setShowSuccessModal(true);
                      fireConfetti();
                    }}
                    disabled={!generatedPdfBlob}
                    className="flex-1 flex items-center justify-center gap-2 p-3 bg-blue-500 rounded-2xl text-sm font-black text-white hover:bg-blue-600 transition-all disabled:opacity-40"
                  >
                    <Send className="w-4 h-4" />
                    Senden
                  </button>
                </div>

                {generatedPdfBlob && (
                  <p className="text-[10px] text-slate-400 font-medium text-center mt-1">
                    💡 Tipp: Das PDF wird beim Senden automatisch heruntergeladen. Bitte füge es manuell als Anhang in
                    der E-Mail hinzu.
                  </p>
                )}
              </div>
            </Section>
          )}

          {/* SECTION: HISTORIE */}
          {billingHistory.length > 0 && (
            <Section
              label="Abrechnungshistorie"
              icon={<History className="w-5 h-5" />}
              iconColor="text-slate-500"
              expanded={expandedSection === "historie"}
              onToggle={() => toggleSection("historie")}
            >
              <div className="p-6 space-y-3">
                {billingHistory.map((record) => {
                  const child = children.find((c) => c.id === record.child_id);
                  return (
                    <div key={record.id} className="p-4 bg-slate-50 rounded-2xl">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-black text-slate-700">{child?.first_name ?? "–"}</p>
                          <p className="text-xs text-slate-400 font-medium">
                            {record.period_start && record.period_end
                              ? `${new Date(record.period_start).toLocaleDateString("de-DE")} – ${new Date(record.period_end).toLocaleDateString("de-DE")}`
                              : formatDate(record.created_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className="text-sm font-black text-emerald-600">
                              {Number(record.total_amount).toFixed(2)} €
                            </p>
                            <p className="text-[10px] text-slate-400 font-bold">{record.booking_count} Einsätze</p>
                          </div>
                          {record.pdf_file_path ? (
                            <button
                              onClick={async () => {
                                const { data, error } = await supabase.storage
                                  .from("billing-pdfs")
                                  .download(record.pdf_file_path!);
                                if (error || !data) {
                                  toast({ title: "Fehler", description: "PDF konnte nicht geladen werden.", variant: "destructive" });
                                  return;
                                }
                                const url = URL.createObjectURL(data);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = `Leistungsnachweis_${child?.first_name ?? "Kind"}.pdf`;
                                document.body.appendChild(a);
                                a.click();
                                document.body.removeChild(a);
                                URL.revokeObjectURL(url);
                              }}
                              className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center hover:bg-blue-100 transition-colors"
                              title="PDF herunterladen"
                            >
                              <Download className="w-4 h-4 text-blue-500" />
                            </button>
                          ) : (
                            <div
                              className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center opacity-40 cursor-not-allowed"
                              title="PDF nicht verfügbar"
                            >
                              <Download className="w-4 h-4 text-slate-400" />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>
          )}

          {/* HINWEISE */}
          <div className="p-5 bg-slate-50 rounded-[2rem] border-2 border-slate-100">
            <p className="text-[10px] font-black uppercase text-slate-400 mb-2">Hinweise</p>
            <ul className="text-xs text-slate-500 space-y-1.5 font-medium">
              <li>• Jährliches Budget für Verhinderungspflege: 1.612 €</li>
              <li>• Nicht verbrauchte Kurzzeitpflege-Mittel (max. 806 €) können zusätzlich genutzt werden</li>
              <li>• Im PDF erscheint nur der Sitter-Lohn (erstattungsfähiger Betrag)</li>
              <li>• Stammdaten werden im Eltern-Profil gepflegt</li>
            </ul>
          </div>
        </div>
      </AppShell>

      {/* CONFIRM MODAL */}
      <Dialog open={showConfirmModal} onOpenChange={setShowConfirmModal}>
        <DialogContent className="rounded-[1.5rem] max-w-md">
          <DialogHeader>
            <DialogTitle className="font-black text-slate-800 text-xl">Leistungsnachweis prüfen</DialogTitle>
            <DialogDescription className="text-sm text-slate-400">
              Bitte überprüfe die Daten vor der PDF-Erstellung.
            </DialogDescription>
          </DialogHeader>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3 pt-2">
            <div className="p-4 bg-slate-50 rounded-2xl space-y-2">
              <InfoRow label="Sorgeberechtigte/r" value={profile?.full_name ?? "–"} />
              <InfoRow label="Kind" value={selectedChild?.first_name ?? "–"} />
              <InfoRow label="Versichertennr." value={selectedChild?.insurance_number ?? "–"} />
              <InfoRow label="Krankenkasse" value={effectiveKasse} />
              <InfoRow label="Zeitraum" value={periodText || "–"} />
              <InfoRow label="Einsätze" value={String(selectedBookings.length)} />
              <div className="pt-2 border-t border-slate-200">
                <InfoRow label="Gesamtbetrag" value={`${selectedTotal.toFixed(2)} €`} bold />
              </div>
            </div>

            <button
              onClick={generatePDF}
              className="w-full flex items-center justify-center gap-2 py-4 bg-emerald-600 text-white rounded-2xl font-black text-base hover:bg-emerald-700 transition-all hover:scale-[1.02]"
            >
              <ShieldCheck className="w-5 h-5" />
              Leistungsnachweis als PDF erstellen
            </button>
          </motion.div>
        </DialogContent>
      </Dialog>

      {/* SUCCESS MODAL */}
      <Dialog open={showSuccessModal} onOpenChange={setShowSuccessModal}>
        <DialogContent className="rounded-[1.5rem] max-w-md text-center">
          <DialogHeader className="items-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 12, delay: 0.2 }}
              className="w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-3"
            >
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
                <Check className="w-10 h-10 text-emerald-500" strokeWidth={3} />
              </motion.div>
            </motion.div>
            <DialogTitle className="text-xl font-black text-slate-800">Leistungsnachweis erstellt! 🚀</DialogTitle>
            <DialogDescription className="text-sm text-slate-500 pt-2">
              Der Leistungsnachweis für{" "}
              <span className="font-bold text-slate-700">{selectedChild?.first_name || "dein Kind"}</span> über{" "}
              <span className="font-bold text-emerald-600">{successAmount.toFixed(2)} €</span> wurde erfolgreich
              erstellt.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <p className="text-xs text-slate-400 font-medium">
              Das PDF wurde automatisch heruntergeladen. Falls nicht, nutze den Button unten.
            </p>
            {generatedPdfBlob && (
              <button
                onClick={() => {
                  const url = URL.createObjectURL(generatedPdfBlob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = generatedPdfFilename;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                }}
                className="w-full py-3 bg-emerald-600 text-white rounded-2xl font-black hover:bg-emerald-700 transition-all flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" /> Leistungsnachweis herunterladen
              </button>
            )}
            <button
              onClick={() => {
                setShowSuccessModal(false);
                navigate("/eltern/profil");
              }}
              className="w-full py-3 bg-slate-800 text-white rounded-2xl font-black hover:bg-slate-900 transition-all"
            >
              Zurück zum Profil
            </button>
            <button
              onClick={() => setShowSuccessModal(false)}
              className="w-full py-3 bg-slate-100 text-slate-600 rounded-2xl font-black hover:bg-slate-200 transition-all"
            >
              Weitere Nachweise erstellen
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

/* ─── Small helpers ─── */

function InfoField({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div>
      <p className="text-[10px] font-black uppercase text-slate-400">{label}</p>
      <p className={`text-sm font-bold ${warn ? "text-amber-500" : "text-slate-700"}`}>{value}</p>
    </div>
  );
}

function InfoRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-slate-400 font-bold">{label}</span>
      <span className={`text-sm ${bold ? "font-black text-emerald-600" : "font-bold text-slate-700"}`}>{value}</span>
    </div>
  );
}

export default BillingAssistant;
