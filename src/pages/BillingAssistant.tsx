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
import { Switch } from "@/components/ui/switch";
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
  Clock,
  Send,
  ShieldCheck,
  CalendarDays,
  Euro,
  TrendingUp,
  Archive,
  Heart,
  Settings,
  CheckCircle,
  Info,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import confetti from "canvas-confetti";
import { toast as sonnerToast } from "sonner";
import { decryptField, isEncrypted } from "@/lib/encryption";
import { Skeleton } from "@/components/ui/skeleton";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const DAYS_FULL = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const BUDGET_BASE = 1612;
const BUDGET_BOOST = 887;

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
  status: string;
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
  is_paid?: boolean;
}

/* ─── Sitter types ─── */
interface SitterEarningBooking {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  hourly_rate_at_booking: number | null;
  sitter_earnings: number | null;
  total_price: number | null;
  created_at: string;
  status: string;
  parent_name: string;
  includeInExport: boolean;
}

interface SitterProfileData {
  id: string;
  address: string;
  tax_id: string;
  hourly_rate: number | null;
  profile_id: string;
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

/* ─── Helpers ─── */
const calcHours = (start: string, end: string) => {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
};

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

const formatTime = (t: string) => t.slice(0, 5);

const sharePdf = async (blob: Blob, filename: string, title: string, text: string) => {
  const pdfFile = new File([blob], filename, { type: "application/pdf" });
  if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
    try {
      await navigator.share({ files: [pdfFile], title, text });
      return true;
    } catch (err: any) {
      if (err.name === "AbortError") return false;
    }
  }
  // Fallback: download
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
};

/* ═══════════════════════════════════════════════════════════
   SITTER VIEW
   ═══════════════════════════════════════════════════════════ */

function SitterView() {
  const { user, profile, roles } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [decrypting, setDecrypting] = useState(false);
  const [sitterProfile, setSitterProfile] = useState<SitterProfileData | null>(null);
  const [bookings, setBookings] = useState<SitterEarningBooking[]>([]);
  const [expandedSection, setExpandedSection] = useState<string | null>("dashboard");

  useEffect(() => {
    fetchSitterData();
  }, [user]);

  const fetchSitterData = async () => {
    if (!user) return;
    setLoading(true);

    // Get sitter profile
    const { data: sp } = await supabase
      .from("sitter_profiles")
      .select("id, address, tax_id, hourly_rate, profile_id, profiles!sitter_profiles_profile_id_fkey(user_id)")
      .eq("profiles.user_id", user.id)
      .single();

    if (!sp) {
      const { data: prof } = await supabase.from("profiles").select("id").eq("user_id", user.id).single();

      if (prof) {
        const { data: sp2 } = await supabase
          .from("sitter_profiles")
          .select("id, address, tax_id, hourly_rate, profile_id")
          .eq("profile_id", prof.id)
          .single();

        if (sp2) {
          const rawAddress = (sp2 as any).address ?? "";
          const rawTaxId = (sp2 as any).tax_id ?? "";
          setDecrypting(isEncrypted(rawAddress) || isEncrypted(rawTaxId));
          const [decAddr, decTax] = await Promise.all([
            decryptField(rawAddress, user.id),
            decryptField(rawTaxId, user.id),
          ]);
          setSitterProfile({
            id: sp2.id,
            address: decAddr ?? "🔒 Verschlüsselt",
            tax_id: decTax ?? "🔒 Verschlüsselt",
            hourly_rate: sp2.hourly_rate,
            profile_id: sp2.profile_id,
          });
          setDecrypting(false);

          await fetchBookings(sp2.id);
        }
      }
    } else {
      const rawAddress = (sp as any).address ?? "";
      const rawTaxId = (sp as any).tax_id ?? "";
      setDecrypting(isEncrypted(rawAddress) || isEncrypted(rawTaxId));
      const [decAddr, decTax] = await Promise.all([
        decryptField(rawAddress, user.id),
        decryptField(rawTaxId, user.id),
      ]);
      setSitterProfile({
        id: sp.id,
        address: decAddr ?? "🔒 Verschlüsselt",
        tax_id: decTax ?? "🔒 Verschlüsselt",
        hourly_rate: sp.hourly_rate,
        profile_id: sp.profile_id,
      });
      setDecrypting(false);
      await fetchBookings(sp.id);
    }

    setLoading(false);
  };

  const fetchBookings = async (sitterProfileId: string) => {
    const { data: bk } = await supabase
      .from("bookings")
      .select(
        `
        id, day_of_week, start_time, end_time,
        hourly_rate_at_booking, sitter_earnings, total_price, created_at, status, parent_id
      `,
      )
      .eq("sitter_profile_id", sitterProfileId)
      .in("status", ["completed", "confirmed", "pending", "submitted"])
      .order("created_at", { ascending: false });

    if (!bk || bk.length === 0) {
      setBookings([]);
      return;
    }

    // Get parent names
    const parentIds = [...new Set(bk.map((b: any) => b.parent_id))];
    const { data: parentProfiles } = await supabase
      .from("profiles")
      .select("user_id, full_name")
      .in("user_id", parentIds);

    const nameMap = new Map((parentProfiles ?? []).map((p: any) => [p.user_id, p.full_name]));

    const mapped = bk.map((b: any) => ({
      id: b.id,
      day_of_week: b.day_of_week,
      start_time: b.start_time,
      end_time: b.end_time,
      hourly_rate_at_booking: b.hourly_rate_at_booking,
      sitter_earnings: b.sitter_earnings,
      total_price: b.total_price,
      created_at: b.created_at,
      status: b.status,
      parent_name: nameMap.get(b.parent_id) ?? "Familie",
      includeInExport: b.status === "completed",
    }));

    setBookings(mapped);

    // Push simulation: check for newly submitted bookings
    const submittedBookings = mapped.filter((b: any) => b.status === "submitted");
    if (submittedBookings.length > 0) {
      const latest = submittedBookings[0];
      const latestDate = formatDate(latest.created_at);
      sonnerToast.info(`Einsatz vom ${latestDate} wurde soeben offiziell eingereicht.`, {
        description: `Familie ${latest.parent_name} hat den Einsatz bei der Krankenkasse eingereicht.`,
        duration: 6000,
      });
    }
  };

  const toggleInclude = (id: string) => {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, includeInExport: !b.includeInExport } : b)));
  };

  // Active = completed only (not submitted)
  const activeBookings = useMemo(() => bookings.filter((b) => b.status === "completed"), [bookings]);
  const pendingBookings = useMemo(
    () => bookings.filter((b) => b.status === "confirmed" || b.status === "pending"),
    [bookings],
  );
  const submittedBookings = useMemo(() => bookings.filter((b) => b.status === "submitted"), [bookings]);
  const exportBookings = useMemo(
    () => bookings.filter((b) => b.includeInExport && b.status === "completed"),
    [bookings],
  );

  const getEarnings = (b: SitterEarningBooking) => {
    if (b.sitter_earnings != null) return b.sitter_earnings;
    return calcHours(b.start_time, b.end_time) * (b.hourly_rate_at_booking ?? sitterProfile?.hourly_rate ?? 0);
  };

  const confirmedTotal = useMemo(() => activeBookings.reduce((s, b) => s + getEarnings(b), 0), [activeBookings]);
  const pendingTotal = useMemo(() => pendingBookings.reduce((s, b) => s + getEarnings(b), 0), [pendingBookings]);
  const exportTotal = useMemo(() => exportBookings.reduce((s, b) => s + getEarnings(b), 0), [exportBookings]);

  const missingFields = useMemo(() => {
    const issues: string[] = [];
    if (!sitterProfile?.address) issues.push("Adresse");
    if (!sitterProfile?.tax_id) issues.push("Steuer-ID");
    return issues;
  }, [sitterProfile]);

  const canExport = missingFields.length === 0 && exportBookings.length > 0;

  const generateSitterPDF = async () => {
    if (!canExport || !sitterProfile || !profile) return;

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const ml = 20;
    const cw = pageW - ml * 2;

    // Title
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Einnahmenbeleg", ml, 22);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(profile.full_name ?? "", ml, 30);

    let y = 38;

    const stammdaten = [
      ["Name:", profile.full_name ?? "–"],
      ["Adresse:", sitterProfile.address || "–"],
      ["Steuer-ID:", sitterProfile.tax_id || "–"],
      [
        "Zeitraum:",
        exportBookings.length > 0
          ? (() => {
              const dates = exportBookings.map((b) => new Date(b.created_at));
              const min = new Date(Math.min(...dates.map((d) => d.getTime())));
              const max = new Date(Math.max(...dates.map((d) => d.getTime())));
              return `${min.toLocaleDateString("de-DE")} – ${max.toLocaleDateString("de-DE")}`;
            })()
          : "–",
      ],
    ];

    autoTable(doc, {
      startY: y,
      body: stammdaten,
      theme: "plain",
      styles: { fontSize: 9, cellPadding: { top: 1.5, bottom: 1.5, left: 2, right: 2 } },
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 35 },
        1: { cellWidth: cw - 35 },
      },
      margin: { left: ml, right: ml },
    });

    y = (doc as any).lastAutoTable?.finalY ?? y + 30;
    y += 8;

    const tableData = exportBookings.map((b) => [
      formatDate(b.created_at),
      b.parent_name,
      `${formatTime(b.start_time)} – ${formatTime(b.end_time)}`,
      `${calcHours(b.start_time, b.end_time).toFixed(1)}`,
      `${(b.hourly_rate_at_booking ?? sitterProfile.hourly_rate ?? 0).toFixed(2)} €`,
      `${getEarnings(b).toFixed(2)} €`,
    ]);

    autoTable(doc, {
      startY: y,
      head: [["Datum", "Familie", "Zeitraum", "Std.", "Satz/Std.", "Summe"]],
      body: tableData,
      foot: [["", "", "", "", "Gesamt:", `${exportTotal.toFixed(2)} €`]],
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [74, 127, 181], textColor: 255 },
      footStyles: { fillColor: [240, 240, 240], fontStyle: "bold" },
      theme: "grid",
      margin: { left: ml, right: ml },
    });

    let cy = (doc as any).lastAutoTable?.finalY ?? y + 60;
    cy += 12;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const taxHint =
      "Hinweis: Einnahmen aus Betreuungstätigkeit können unter die Übungsleiterpauschale (§ 3 Nr. 26 EStG) fallen. Bis zu 3.000 € pro Jahr sind steuerfrei, sofern die Voraussetzungen erfüllt sind. Bitte prüfen Sie dies mit Ihrem Steuerberater.";
    const lines = doc.splitTextToSize(taxHint, cw);
    doc.text(lines, ml, cy);

    doc.setFontSize(7);
    doc.setTextColor(150);
    doc.text("Erstellt mit SpezialSitter · www.spezialsitter.de", ml, 285);

    const filename = `Einnahmenbeleg_${(profile.full_name ?? "Sitter").replace(/\s/g, "_")}.pdf`;
    const pdfBlob = doc.output("blob");

    await sharePdf(pdfBlob, filename, "Einnahmenbeleg", `Einnahmenbeleg über ${exportTotal.toFixed(2)} €`);

    toast({
      title: "Einnahmenbeleg erstellt",
      description: `PDF über ${exportTotal.toFixed(2)} € wurde erstellt.`,
    });
  };

  const toggleSection = (id: string) => setExpandedSection(expandedSection === id ? null : id);

  if (loading) {
    return (
      <AppShell backTo="/sitter/profil" title="Einnahmen">
        <div className="flex items-center justify-center pt-32">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell backTo="/sitter/profil" title="Einnahmen">
      <div className="space-y-6 max-w-2xl mx-auto p-4 pb-6">
        {/* HEADER */}
        <div className="flex items-center gap-4 mb-2">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center shadow-sm">
            <Euro className="w-7 h-7 text-blue-600" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Einnahmen-Übersicht</h1>
            <p className="text-sm text-slate-400 font-medium">Deine Einsätze & Einnahmenbeleg</p>
          </div>
        </div>

        {/* VALIDATION HINT */}
        {missingFields.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-3 p-4 bg-amber-50 rounded-2xl border-2 border-amber-200"
          >
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-black text-amber-700">Profil unvollständig</p>
              <p className="text-xs text-amber-600 mt-0.5">
                Für den Export benötigst du: <strong>{missingFields.join(", ")}</strong>
              </p>
              <button
                onClick={() => navigate("/sitter/profil")}
                className="mt-2 text-xs font-black text-amber-700 underline"
              >
                Zum Profil →
              </button>
            </div>
          </motion.div>
        )}

        {/* DASHBOARD CARDS */}
        <Section
          label="Dashboard"
          icon={<TrendingUp className="w-5 h-5" />}
          iconColor="text-emerald-500"
          expanded={expandedSection === "dashboard"}
          onToggle={() => toggleSection("dashboard")}
        >
          <div className="p-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-5 bg-emerald-50 rounded-[2rem] border-2 border-emerald-100">
                <p className="text-[10px] font-black uppercase text-emerald-600 mb-1">Bestätigte Einnahmen</p>
                <p className="text-2xl font-black text-emerald-700">{confirmedTotal.toFixed(2).replace(".", ",")} €</p>
                <p className="text-[10px] font-bold text-emerald-500 mt-1">{activeBookings.length} Einsätze</p>
              </div>
              <div className="p-5 bg-amber-50 rounded-[2rem] border-2 border-amber-100">
                <p className="text-[10px] font-black uppercase text-amber-600 mb-1">Ausstehend</p>
                <p className="text-2xl font-black text-amber-700">{pendingTotal.toFixed(2).replace(".", ",")} €</p>
                <p className="text-[10px] font-bold text-amber-500 mt-1">{pendingBookings.length} Einsätze</p>
              </div>
            </div>
          </div>
        </Section>

        {/* ACTIVE EINSÄTZE (completed only, not submitted) */}
        <Section
          label={`Aktive Einsätze (${activeBookings.length})`}
          icon={<CalendarCheck className="w-5 h-5" />}
          iconColor="text-blue-500"
          expanded={expandedSection === "einsaetze"}
          onToggle={() => toggleSection("einsaetze")}
        >
          <div className="p-6 space-y-3">
            {activeBookings.length === 0 ? (
              <p className="text-sm text-slate-400 font-medium text-center py-8">Keine aktiven Einsätze vorhanden.</p>
            ) : (
              activeBookings.map((b) => (
                <motion.div
                  key={b.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 bg-slate-50 rounded-2xl"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-black text-slate-700">{b.parent_name}</p>
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                          Bestätigt
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 font-bold mt-0.5">
                        {formatDate(b.created_at)} · {DAYS[b.day_of_week]} · {formatTime(b.start_time)}–
                        {formatTime(b.end_time)}
                      </p>
                      <p className="text-xs font-bold text-slate-500 mt-0.5">
                        {calcHours(b.start_time, b.end_time).toFixed(1)} Std. ={" "}
                        <span className="text-emerald-600">{getEarnings(b).toFixed(2)} €</span>
                      </p>
                    </div>
                    <div className="ml-3 flex items-center gap-2">
                      <label className="text-[9px] font-bold text-slate-400 whitespace-nowrap">Im Beleg</label>
                      <Switch checked={b.includeInExport} onCheckedChange={() => toggleInclude(b.id)} />
                    </div>
                  </div>
                </motion.div>
              ))
            )}

            {/* Export bar */}
            {exportBookings.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-4 bg-slate-800 rounded-2xl flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-bold text-slate-400">{exportBookings.length} Einsätze für Beleg</p>
                  <p className="text-lg font-black text-white">{exportTotal.toFixed(2)} €</p>
                </div>
                <button
                  onClick={generateSitterPDF}
                  disabled={!canExport}
                  className="px-5 py-3 bg-blue-500 text-white rounded-2xl font-black text-sm hover:bg-blue-600 transition-all hover:scale-105 disabled:opacity-40 disabled:hover:scale-100 flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Einnahmen-Beleg
                </button>
              </motion.div>
            )}
          </div>
        </Section>

        {/* SITTER HISTORY — submitted by parents */}
        <Section
          label={`Eingereicht (${submittedBookings.length})`}
          icon={<History className="w-5 h-5" />}
          iconColor="text-slate-500"
          expanded={expandedSection === "history"}
          onToggle={() => toggleSection("history")}
        >
          <div className="p-6 space-y-3">
            {submittedBookings.length === 0 ? (
              <p className="text-sm text-slate-400 font-medium text-center py-8">
                Noch keine eingereichten Einsätze vorhanden.
              </p>
            ) : (
              submittedBookings.map((b) => (
                <div key={b.id} className="p-4 bg-slate-100/60 rounded-2xl opacity-70">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-500">{b.parent_name}</p>
                        <span className="text-[10px] font-bold text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <FileText className="w-3 h-3" /> Eingereicht
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 font-bold mt-0.5">
                        {formatDate(b.created_at)} · {DAYS[b.day_of_week]} · {formatTime(b.start_time)}–
                        {formatTime(b.end_time)}
                      </p>
                      <p className="text-xs font-bold text-slate-400 mt-0.5">
                        {calcHours(b.start_time, b.end_time).toFixed(1)} Std. = {getEarnings(b).toFixed(2)} €
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Section>

        {/* HINWEISE */}
        <div className="p-5 bg-slate-50 rounded-[2rem] border-2 border-slate-100">
          <p className="text-[10px] font-black uppercase text-slate-400 mb-2">Steuer-Hinweis</p>
          <ul className="text-xs text-slate-500 space-y-1.5 font-medium">
            <li>• Einnahmen aus Betreuungstätigkeit können unter die Übungsleiterpauschale fallen (§ 3 Nr. 26 EStG)</li>
            <li>• Bis zu 3.000 € pro Jahr steuerfrei bei Erfüllung der Voraussetzungen</li>
            <li>• Einsätze mit deaktiviertem Toggle werden nicht im Beleg berücksichtigt</li>
            <li>• Bei Fragen wende dich an deinen Steuerberater</li>
          </ul>
        </div>
      </div>
    </AppShell>
  );
}

/* ═══════════════════════════════════════════════════════════
   PARENT VIEW
   ═══════════════════════════════════════════════════════════ */

function ParentView() {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [step, setStep] = useState<"landing" | "billing">("landing");
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<CompletedBooking[]>([]);
  const [children, setChildren] = useState<ChildData[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [selectedBookingIds, setSelectedBookingIds] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const [kassenEmail, setKassenEmail] = useState("");
  const [selectedKasse, setSelectedKasse] = useState("");
  const [kasseSearch] = useState("");
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successAmount, setSuccessAmount] = useState(0);
  const [billingHistory, setBillingHistory] = useState<BillingRecord[]>([]);
  const [showBounce, setShowBounce] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>("einsaetze");
  const [showBudgetSettings, setShowBudgetSettings] = useState(false);
  const [budgetInputValue, setBudgetInputValue] = useState("");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [generatedPdfBlob, setGeneratedPdfBlob] = useState<Blob | null>(null);
  const [generatedPdfFilename, setGeneratedPdfFilename] = useState("");
  const [showInfoVHP, setShowInfoVHP] = useState(false);
  const [showInfoKZP, setShowInfoKZP] = useState(false);
  const [externalExpenses, setExternalExpenses] = useState(0);
  const [paidRecords, setPaidRecords] = useState<Set<string>>(new Set());
  const [decrypting, setDecrypting] = useState(false);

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
    if (!authLoading && user && profile) fetchData();
  }, [authLoading, user, profile]);

  const fetchData = async () => {
    if (!user || !profile) return;
    setLoading(true);

    const { data: kids } = await supabase
      .from("children")
      .select("id, first_name, health_insurance, insurance_number, care_level, birth_year, last_billing_generated_at")
      .eq("parent_id", user.id)
      .order("created_at");

    if (kids && kids.length > 0) {
      // Decrypt insurance_number fields
      setDecrypting(true);
      const decryptedKids = await Promise.all(
        kids.map(async (k: any) => {
          const rawInsNr = k.insurance_number ?? "";
          const decInsNr = rawInsNr ? await decryptField(rawInsNr, user.id) : "";
          return {
            id: k.id,
            first_name: k.first_name,
            health_insurance: k.health_insurance ?? "",
            insurance_number: decInsNr ?? "🔒 Verschlüsselt",
            care_level: k.care_level ?? null,
            birth_year: k.birth_year ?? null,
            last_billing_generated_at: k.last_billing_generated_at ?? null,
          };
        })
      );
      setChildren(decryptedKids);
      setSelectedChildId(kids[0].id);
      setDecrypting(false);
    }

    // Fetch completed AND submitted bookings
    const { data: bk } = await supabase
      .from("bookings")
      .select(
        `
        id, day_of_week, start_time, end_time,
        hourly_rate_at_booking, total_price, sitter_earnings, platform_fee, created_at,
        sitter_profile_id, status,
        sitter_profiles!bookings_sitter_profile_id_fkey (
          hourly_rate,
          profiles!sitter_profiles_profile_id_fkey ( full_name )
        )
      `,
      )
      .eq("parent_id", user.id)
      .in("status", ["completed", "submitted"])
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
          status: b.status,
        })),
      );
    }

    const { data: history } = await supabase
      .from("billing_history")
      .select(
        "id, child_id, health_insurance, total_amount, booking_count, period_start, period_end, created_at, pdf_file_path, is_paid",
      )
      .eq("parent_id", user.id)
      .order("created_at", { ascending: false });

    if (history) {
      setBillingHistory(history as BillingRecord[]);
      setPaidRecords(new Set(history.filter((h: any) => h.is_paid).map((h: any) => h.id)));
    }

    // Initialize external expenses from profile
    if (profile?.external_spent != null) {
      setExternalExpenses(Number(profile.external_spent));
    }

    setLoading(false);
  };

  const getEffectiveRate = (b: CompletedBooking) => b.hourly_rate_at_booking ?? b.sitter_hourly_rate ?? 0;

  const getSitterEarnings = (b: CompletedBooking) => {
    if (b.sitter_earnings != null) return b.sitter_earnings;
    return calcHours(b.start_time, b.end_time) * getEffectiveRate(b);
  };

  const currentYear = new Date().getFullYear();

  // Active bookings = completed only (not submitted)
  const activeBookings = useMemo(() => bookings.filter((b) => b.status === "completed"), [bookings]);

  const uniqueSitterNames = useMemo(
    () => [...new Set(activeBookings.map((b) => b.sitter_name))].sort(),
    [activeBookings],
  );

  const filteredBookings = useMemo(() => {
    const now = new Date();
    return activeBookings.filter((b) => {
      const d = new Date(b.created_at);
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
      if (sitterFilter && b.sitter_name !== sitterFilter) return false;
      return true;
    });
  }, [activeBookings, timeFilter, customDateFrom, customDateTo, sitterFilter]);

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

  const boostActive = profile?.budget_boost_active ?? false;
  const budgetMax = BUDGET_BASE + (boostActive ? BUDGET_BOOST : 0);
  const budgetUsed = allYearTotal + externalExpenses;
  const budgetPercent = Math.min((budgetUsed / budgetMax) * 100, 100);
  const budgetRemaining = Math.max(0, budgetMax - budgetUsed);

  const saveExternalExpenses = async (value: number) => {
    setExternalExpenses(value);
    if (user) {
      await supabase.from("profiles").update({ external_spent: value }).eq("user_id", user.id);
    }
  };

  const markAsPaid = async (recordId: string) => {
    setPaidRecords((prev) => new Set(prev).add(recordId));
    await supabase.from("billing_history").update({ is_paid: true } as any).eq("id", recordId);
    sonnerToast.success("Als bezahlt markiert ✓");
  };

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

  const markBookingsAsSubmitted = async (bookingIds: string[]) => {
    // Update each booking status to 'submitted'
    const { error } = await supabase
      .from("bookings")
      .update({ status: "submitted" } as any)
      .in("id", bookingIds);

    if (error) {
      console.error("Failed to mark bookings as submitted:", error);
      return false;
    }

    // Update local state
    setBookings((prev) => prev.map((b) => (bookingIds.includes(b.id) ? { ...b, status: "submitted" } : b)));
    // Clear selection
    setSelectedBookingIds(new Set());
    return true;
  };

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

    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    const titleLines = doc.splitTextToSize(
      "Leistungsnachweis über erbrachte stundenweise Ersatzpflege gemäß § 39 SGB XI",
      cw,
    );
    doc.text(titleLines, ml, 22);

    let y = 22 + titleLines.length * 6 + 6;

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

    // Budget-Boost: Insert reallocation legal text if active
    if ((profile as any)?.budget_boost_active) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8);
      const boostText =
        "Ich beantrage hiermit die Verrechnung der Aufwendungen im Rahmen des Kombinationsantrags gemäß § 39 Abs. 2 SGB XI unter Inanspruchnahme von bis zu 50 % der noch nicht genutzten Mittel der Kurzzeitpflege.";
      const boostLines = doc.splitTextToSize(boostText, cw);
      doc.text(boostLines, ml, y);
      y += boostLines.length * 3.5 + 6;
      doc.setFont("helvetica", "normal");
    }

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

    if (cy > 250) {
      doc.addPage();
      cy = 25;
    }

    const boxW = (cw - 10) / 2;
    const boxH = 30;

    doc.setDrawColor(180);
    doc.setLineWidth(0.3);
    doc.rect(ml, cy, boxW, boxH);
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text("Datum, Unterschrift Sitter", ml + 3, cy + boxH - 4);

    doc.rect(ml + boxW + 10, cy, boxW, boxH);
    doc.text("Datum, Unterschrift Sorgeberechtigte", ml + boxW + 13, cy + boxH - 4);

    cy += boxH + 10;

    doc.setFontSize(7);
    doc.setTextColor(150);
    doc.text("Erstellt mit SpezialSitter · www.spezialsitter.de", ml, 285);

    const filename = `Leistungsnachweis_${childName.replace(/\s/g, "_")}_${periodText.replace(/\s/g, "_") || "aktuell"}.pdf`;
    const pdfBlob = doc.output("blob");
    setGeneratedPdfBlob(pdfBlob);
    setGeneratedPdfFilename(filename);

    // Mark selected bookings as submitted
    const bookingIdsToSubmit = selectedBookings.map((b) => b.id);
    await markBookingsAsSubmitted(bookingIdsToSubmit);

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

  if (loading) {
    return (
      <AppShell backTo="/eltern/profil" title="Abrechnung">
        <div className="flex items-center justify-center pt-32">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  /* ─── STEP 1: LANDING ─── */
  if (step === "landing") {
    return (
      <AppShell>
        <div className="px-4 pt-6 pb-8 space-y-5 max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center shadow-sm">
              <Receipt className="w-7 h-7 text-emerald-600" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-800 tracking-tight">Abrechnungstool</h1>
              <p className="text-sm text-slate-400 font-medium">Verhinderungspflege einfach abrechnen</p>
            </div>
          </div>

          {/* Info Cards – compact */}
          <div className="grid grid-cols-2 gap-3">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
              className="relative p-4 bg-blue-50 border-[3px] border-blue-100 rounded-[2rem]"
            >
              <button
                onClick={() => setShowInfoVHP(true)}
                className="absolute top-3 right-3 w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center hover:bg-blue-200 transition-colors"
              >
                <Info className="w-3.5 h-3.5 text-blue-500" />
              </button>
              <Heart className="w-5 h-5 text-blue-500 mb-2" />
              <p className="text-xs font-bold text-blue-800 leading-tight">Verhinderungs­pflege</p>
              <p className="text-lg font-black text-blue-700 mt-1">1.612 €</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.15 }}
              className="relative p-4 bg-emerald-50 border-[3px] border-emerald-100 rounded-[2rem]"
            >
              <button
                onClick={() => setShowInfoKZP(true)}
                className="absolute top-3 right-3 w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center hover:bg-emerald-200 transition-colors"
              >
                <Info className="w-3.5 h-3.5 text-emerald-500" />
              </button>
              <TrendingUp className="w-5 h-5 text-emerald-500 mb-2" />
              <p className="text-xs font-bold text-emerald-800 leading-tight">Kurzzeitpflege</p>
              <p className="text-lg font-black text-emerald-700 mt-1">+806 €</p>
            </motion.div>
          </div>

          {/* Info Dialog: Verhinderungspflege */}
          <Dialog open={showInfoVHP} onOpenChange={setShowInfoVHP}>
            <DialogContent className="rounded-2xl max-w-sm">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-blue-700">
                  <Heart className="w-5 h-5" /> Verhinderungspflege
                </DialogTitle>
                <DialogDescription className="text-left space-y-3 pt-2">
                  <p className="font-semibold text-slate-700">Was ist das?</p>
                  <p>Wenn du als pflegende Person mal eine Pause brauchst – z.B. für einen Arztbesuch, Urlaub oder einfach zum Durchatmen – übernimmt die Pflegekasse die Kosten für eine Ersatzbetreuung.</p>
                  <p className="font-semibold text-slate-700">Wie viel?</p>
                  <p>Bis zu <span className="font-bold text-blue-700">1.612 € pro Jahr</span>.</p>
                  <p className="font-semibold text-slate-700">Voraussetzungen</p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Pflegegrad 2 oder höher</li>
                    <li>Die Pflege besteht seit mindestens 6 Monaten</li>
                  </ul>
                  <p className="text-[11px] text-slate-400">Gesetzliche Grundlage: § 39 SGB XI</p>
                </DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>

          {/* Info Dialog: Kurzzeitpflege */}
          <Dialog open={showInfoKZP} onOpenChange={setShowInfoKZP}>
            <DialogContent className="rounded-2xl max-w-sm">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-emerald-700">
                  <TrendingUp className="w-5 h-5" /> Kurzzeitpflege
                </DialogTitle>
                <DialogDescription className="text-left space-y-3 pt-2">
                  <p className="font-semibold text-slate-700">Was ist das?</p>
                  <p>Die Kurzzeitpflege ist eigentlich für stationäre Pflege gedacht. Wenn du sie nicht nutzt, kannst du bis zu 50 % davon für Verhinderungspflege verwenden – das sind zusätzliche <span className="font-bold text-emerald-700">806 €</span>.</p>
                  <p className="font-semibold text-slate-700">Gesamtbudget mit Umwidmung</p>
                  <p>1.612 € + 806 € = <span className="font-bold">2.418 € pro Jahr</span></p>
                  <p className="font-semibold text-slate-700">Gut zu wissen</p>
                  <p>Der Antragstext für die Umwidmung wird automatisch in dein PDF eingefügt – du musst nichts extra beantragen.</p>
                  <p className="text-[11px] text-slate-400">Gesetzliche Grundlage: § 42 SGB XI</p>
                </DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>

          {/* Budget Card */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2 }}
            className="p-5 bg-emerald-50 rounded-[2.5rem] border-[3px] border-emerald-100 relative"
          >
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] font-black uppercase text-emerald-600 tracking-wide">
                Jahresbudget {currentYear}
              </p>
              <button
                onClick={() => {
                  setBudgetInputValue(externalExpenses > 0 ? String(externalExpenses) : "");
                  setShowBudgetSettings(true);
                }}
                className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center hover:bg-emerald-200 transition-colors"
              >
                <Settings className="w-3.5 h-3.5 text-emerald-600" />
              </button>
            </div>
            <div className="flex items-end justify-between">
              <p className="text-2xl font-black text-emerald-700">
                {budgetRemaining.toFixed(2).replace(".", ",")} €
              </p>
              <span className="text-[11px] font-bold text-emerald-500 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                von {budgetMax.toFixed(2).replace(".", ",")} €
              </span>
            </div>
            <div className="mt-3 h-2.5 bg-emerald-100 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${budgetPercent}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="h-full bg-emerald-500 rounded-full"
              />
            </div>
            <p className="text-[10px] font-bold text-emerald-500 mt-1.5">
              {budgetUsed.toFixed(2).replace(".", ",")} € verbraucht
            </p>
            <p className="text-[10px] font-medium text-emerald-400 mt-0.5">
              App: {allYearTotal.toFixed(2).replace(".", ",")} € | Extern:{" "}
              {externalExpenses.toFixed(2).replace(".", ",")} €
            </p>
            {budgetUsed >= budgetMax && (
              <p className="text-[10px] font-bold text-red-500 mt-1">
                ⚠️ Budget aufgebraucht!
              </p>
            )}
          </motion.div>

          {/* CTA Button */}
          <motion.button
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.25 }}
            onClick={() => setStep("billing")}
            className="w-full flex items-center justify-between p-5 bg-emerald-600 text-white rounded-[2.5rem] font-black text-sm hover:bg-emerald-700 transition-all hover:scale-[1.01] active:scale-[0.99]"
          >
            <span>Abrechnung starten →</span>
            <ChevronDown className="w-5 h-5" />
          </motion.button>

          {/* Quick stats */}
          {!loading && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.3 }}
              className="grid grid-cols-2 gap-3"
            >
              <div className="p-4 bg-slate-50 border-[3px] border-slate-100 rounded-[2.5rem] text-center">
                <p className="text-[10px] font-black uppercase text-slate-400">Offene Buchungen</p>
                <p className="text-2xl font-black text-slate-700 mt-1">{activeBookings.length}</p>
              </div>
              <div className="p-4 bg-slate-50 border-[3px] border-slate-100 rounded-[2.5rem] text-center">
                <p className="text-[10px] font-black uppercase text-slate-400">Archiviert</p>
                <p className="text-2xl font-black text-slate-700 mt-1">{billingHistory.length}</p>
              </div>
            </motion.div>
          )}

          {/* Archive on landing */}
          {billingHistory.length > 0 && (
            <Section
              label="Archiv"
              icon={<Archive className="w-5 h-5" />}
              iconColor="text-slate-500"
              expanded={expandedSection === "historie"}
              onToggle={() => toggleSection("historie")}
            >
              <div className="p-6 space-y-3">
                {billingHistory.map((record) => {
                  const child = children.find((c) => c.id === record.child_id);
                  return (
                    <div key={record.id} className="p-4 bg-slate-50 rounded-[2.5rem] border-[3px] border-slate-100">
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
                                  toast({
                                    title: "Fehler",
                                    description: "PDF konnte nicht geladen werden.",
                                    variant: "destructive",
                                  });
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
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        {paidRecords.has(record.id) ? (
                          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-emerald-500 text-white text-xs font-black rounded-[2.5rem]">
                            <CheckCircle className="w-3.5 h-3.5" />
                            Bezahlt
                          </span>
                        ) : (
                          <button
                            onClick={() => markAsPaid(record.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-slate-100 text-slate-600 text-xs font-black rounded-[2.5rem] hover:bg-slate-200 transition-colors"
                          >
                            <Euro className="w-3.5 h-3.5" />
                            Geld erhalten?
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>
          )}
        </div>
      </AppShell>
    );
  }

  /* ─── STEP 2: BILLING DETAILS ─── */
  return (
    <>
      <AppShell title="Abrechnung">
        <div className="px-4 pt-2 pb-8 space-y-5 max-w-2xl mx-auto">
          {/* Back to landing */}
          <button
            onClick={() => setStep("landing")}
            className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors text-sm font-medium"
          >
            <ChevronUp className="w-4 h-4 rotate-[-90deg]" />
            Zurück
          </button>
          {/* Budget Card */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="p-5 bg-emerald-50 rounded-[2.5rem] border-[3px] border-emerald-100 relative"
          >
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] font-black uppercase text-emerald-600 tracking-wide">
                Jahresbudget {currentYear}
              </p>
              <button
                onClick={() => {
                  setBudgetInputValue(externalExpenses > 0 ? String(externalExpenses) : "");
                  setShowBudgetSettings(true);
                }}
                className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center hover:bg-emerald-200 transition-colors"
              >
                <Settings className="w-3.5 h-3.5 text-emerald-600" />
              </button>
            </div>

            <>
              <div className="flex items-end justify-between">
                <p className="text-2xl font-black text-emerald-700">
                  {budgetRemaining.toFixed(2).replace(".", ",")} €
                </p>
                <span className="text-[11px] font-bold text-emerald-500 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                  von {budgetMax.toFixed(2).replace(".", ",")} €
                </span>
              </div>
              <div className="mt-3 h-2.5 bg-emerald-100 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${budgetPercent}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="h-full bg-emerald-500 rounded-full"
                />
              </div>
              <p className="text-[10px] font-bold text-emerald-500 mt-1.5">
                {budgetUsed.toFixed(2).replace(".", ",")} € verbraucht
              </p>
              <p className="text-[10px] font-medium text-emerald-400 mt-0.5">
                App: {allYearTotal.toFixed(2).replace(".", ",")} € | Extern:{" "}
                {externalExpenses.toFixed(2).replace(".", ",")} €
              </p>
              {budgetUsed >= budgetMax && (
                <p className="text-[10px] font-bold text-red-500 mt-1">
                  ⚠️ Budget aufgebraucht!
                </p>
              )}
            </>
          </motion.div>

          {/* Compact child pill selector — only shown when multiple children */}
          {children.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase text-slate-400">Kind:</span>
              {children.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedChildId(c.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                    selectedChildId === c.id
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {c.first_name}
                </button>
              ))}
            </div>
          )}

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

          {/* Stammdaten section removed — data pulled automatically from child profile */}

          {/* SECTION: AKTIVE EINSÄTZE (completed only) */}
          <Section
            label={`Buchungen (${filteredBookings.length})`}
            icon={<CalendarCheck className="w-5 h-5" />}
            iconColor="text-emerald-500"
            expanded={expandedSection === "einsaetze"}
            onToggle={() => toggleSection("einsaetze")}
          >
            <div className="p-6 space-y-4">
              {/* FILTER BAR */}
              <div className="space-y-3">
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

                {/* Sitter filter */}
                {uniqueSitterNames.length > 1 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[10px] font-black uppercase text-slate-400">Fachkraft</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Chip label="Alle" active={!sitterFilter} onClick={() => setSitterFilter(null)} />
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

              {/* Select all / deselect */}
              {filteredBookings.length > 0 && (
                <div className="flex items-center justify-between">
                  <button
                    onClick={allSelected ? deselectAll : selectAll}
                    className="text-xs font-black text-slate-500 hover:text-slate-700"
                  >
                    {allSelected ? "Alle abwählen" : "Alle auswählen"}
                  </button>
                  <span className="text-[10px] font-bold text-slate-400">
                    {selectedBookingIds.size} / {filteredBookings.length} gewählt
                  </span>
                </div>
              )}

              {filteredBookings.length === 0 ? (
                <p className="text-sm text-slate-400 font-medium text-center py-8">
                  Keine Buchungen im gewählten Zeitraum.
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredBookings.map((b) => (
                    <motion.div
                      key={b.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      onClick={() => toggleBooking(b.id)}
                      className={`p-4 rounded-2xl cursor-pointer transition-all ${
                        selectedBookingIds.has(b.id)
                          ? "bg-emerald-50 border-2 border-emerald-200"
                          : "bg-slate-50 border-2 border-transparent hover:border-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-black text-slate-700">{b.sitter_name}</p>
                          </div>
                          <p className="text-xs text-slate-400 font-bold mt-0.5">
                            {formatDate(b.created_at)} · {DAYS[b.day_of_week]} · {formatTime(b.start_time)}–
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
                      const body = emailText;

                      if (generatedPdfBlob) {
                        const shared = await sharePdf(
                          generatedPdfBlob,
                          generatedPdfFilename || "Leistungsnachweis.pdf",
                          subject,
                          body,
                        );
                        if (shared) {
                          const to = encodeURIComponent(kassenEmail.trim());
                          const subjectEnc = encodeURIComponent(subject);
                          const bodyEnc = encodeURIComponent(body);
                          window.location.href = `mailto:${to}?subject=${subjectEnc}&body=${bodyEnc}`;

                          setSuccessAmount(selectedTotal);
                          setShowSuccessModal(true);
                          fireConfetti();
                        }
                      } else {
                        const to = encodeURIComponent(kassenEmail.trim());
                        const subjectEnc = encodeURIComponent(subject);
                        const bodyEnc = encodeURIComponent(body);
                        window.location.href = `mailto:${to}?subject=${subjectEnc}&body=${bodyEnc}`;
                      }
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
              label="Archiv"
              icon={<Archive className="w-5 h-5" />}
              iconColor="text-slate-500"
              expanded={expandedSection === "historie"}
              onToggle={() => toggleSection("historie")}
            >
              <div className="p-6 space-y-3">
                {billingHistory.map((record) => {
                  const child = children.find((c) => c.id === record.child_id);
                  return (
                    <div key={record.id} className="p-4 bg-slate-50 rounded-[2.5rem] border-[3px] border-slate-100">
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
                                  toast({
                                    title: "Fehler",
                                    description: "PDF konnte nicht geladen werden.",
                                    variant: "destructive",
                                  });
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
                      {/* Payment Tracker */}
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        {paidRecords.has(record.id) ? (
                          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-emerald-500 text-white text-xs font-black rounded-[2.5rem]">
                            <CheckCircle className="w-3.5 h-3.5" />
                            Bezahlt
                          </span>
                        ) : (
                          <button
                            onClick={() => markAsPaid(record.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-slate-100 text-slate-600 text-xs font-black rounded-[2.5rem] hover:bg-slate-200 transition-colors"
                          >
                            <Euro className="w-3.5 h-3.5" />
                            Geld erhalten?
                          </button>
                        )}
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
              <li>• Eingereichte Einsätze werden automatisch archiviert</li>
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
              Bitte überprüfe die Daten vor der PDF-Erstellung. Die ausgewählten Einsätze werden als „eingereicht"
              markiert.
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
              erstellt. Die Einsätze wurden als eingereicht markiert.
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

      {/* BUDGET SETTINGS DIALOG */}
      <Dialog open={showBudgetSettings} onOpenChange={setShowBudgetSettings}>
        <DialogContent className="rounded-[2rem] border-[3px] border-slate-200 max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-black text-slate-800">Budget-Einstellungen</DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Trage hier den Betrag ein, den du bereits extern (z.B. über andere Pflegedienste) abgerechnet hast.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <label className="text-[10px] font-bold text-slate-500 block">
              Bisher extern abgerechnet (€)
            </label>
            <input
              type="number"
              min={0}
              step={0.01}
              value={budgetInputValue}
              onChange={(e) => setBudgetInputValue(e.target.value)}
              placeholder="0,00"
              className="w-full h-11 rounded-xl border-[3px] border-slate-200 px-3 text-sm font-bold text-slate-700 focus:border-emerald-400 focus:outline-none transition-colors"
            />
            <p className="text-[10px] text-slate-400">
              Dieser Betrag wird vom verfügbaren Budget abgezogen.
            </p>
            <button
              onClick={() => {
                const value = Number(budgetInputValue) || 0;
                saveExternalExpenses(value);
                setShowBudgetSettings(false);
              }}
              className="w-full h-11 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition-colors"
            >
              Speichern
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT — Role Switch
   ═══════════════════════════════════════════════════════════ */

const BillingAssistant = () => {
  const { user, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!roles.includes("eltern") && !roles.includes("fachkraft")) {
      navigate("/");
    }
  }, [user, roles, authLoading]);

  if (authLoading) {
    return (
      <AppShell title="Abrechnung">
        <div className="flex items-center justify-center pt-32">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  if (roles.includes("fachkraft")) {
    return <SitterView />;
  }

  return <ParentView />;
};

/* ─── Small helpers ─── */

function InfoField({ label, value, warn, encrypted }: { label: string; value: string; warn?: boolean; encrypted?: boolean }) {
  return (
    <div>
      <p className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1">
        {label}
        {encrypted && <ShieldCheck className="w-3 h-3 text-emerald-400" />}
      </p>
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
