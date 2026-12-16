import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { loadProfilePrivate, saveProfilePrivate, loadSitterPrivate } from "@/lib/privateProfile";
import AppShell from "@/components/AppShell";
import IconContainer, { type IconContainerColor } from "@/components/layout/IconContainer";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  Loader2,
  FileText,
  Check,
  Download,
  Receipt,
  AlertTriangle,
  CalendarCheck,
  History,
  ChevronDown,
  ChevronUp,
  Euro,
  TrendingUp,
  Archive,
  Heart,
  Settings,
  Sparkles,
  Pen,
  XCircle,
  Info,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { toast as sonnerToast } from "sonner";
import { decryptField } from "@/lib/encryption";
import SignaturePad from "@/components/SignaturePad";
import CompletedBookingsList from "@/components/CompletedBookingsList";
import ManualTrackingDialog from "@/components/ManualTrackingDialog";
import ManualTrackingsList from "@/components/ManualTrackingsList";
import CreateBillingDialog from "@/components/CreateBillingDialog";
import SubmittedBillingsList from "@/components/SubmittedBillingsList";
import InsuranceContactCard from "@/components/InsuranceContactCard";
import BillingStepper, { type BillingStepKey } from "@/components/billing/BillingStepper";

import ReferralCard from "@/components/ReferralCard";
import { ClipboardEdit, FileSignature, FileBadge } from "lucide-react";
import { calculateBudget } from "@/lib/careBudgets2026";
import { isFeatureEnabled } from "@/lib/featureFlags";
import { BudgetRulesPendingNotice } from "@/components/BudgetRulesPendingNotice";
import { LEISTUNGSBETRAEGE_2027_HINWEIS } from "@/content/entlastung45b";
import { composeStreetLine, composePlzCity, composeAddressOneLine } from "@/lib/addressFormat";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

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
  ends_next_day?: boolean;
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

interface SitterEarningBooking {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  ends_next_day?: boolean;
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
  street: string;
  house_number: string;
  postal_code: string;
  city: string;
  formattedAddress: string;
  tax_id: string;
  hourly_rate: number | null;
  profile_id: string;
}

const calcHours = (start: string, end: string, endsNextDay = false) => {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return Math.max(0, (eh * 60 + em + (endsNextDay ? 1440 : 0) - (sh * 60 + sm)) / 60);
};

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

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

// ── Section accordion ──────────────────────────────────────────────────────

const SECTION_ICON_COLOR: Record<IconContainerColor, string> = {
  emerald: "text-emerald-500",
  sky: "text-sky-500",
  slate: "text-slate-500",
  violet: "text-violet-500",
  amber: "text-amber-500",
};

function Section({
  label,
  icon,
  color,
  expanded,
  onToggle,
  children: ch,
}: {
  label: string;
  icon: React.ReactNode;
  color: IconContainerColor;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-card border-[3px] overflow-hidden transition-all ${
        expanded ? "border-emerald-200 bg-white shadow-md" : "border-slate-100 bg-slate-50/50"
      }`}
    >
      <button onClick={onToggle} className="w-full flex items-center justify-between p-5 transition-colors">
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center bg-white shadow-sm ${SECTION_ICON_COLOR[color]}`}>
            {icon}
          </div>
          <span className="font-bold text-slate-700 text-lg">{label}</span>
        </div>
        {expanded ? (
          <ChevronUp className="text-slate-500 shrink-0" />
        ) : (
          <ChevronDown className="text-slate-500 shrink-0" />
        )}
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            {ch}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Lookup für Antrag-Archiv (Parent-View)
const ANTRAG_META: Record<string, { label: string; route: string | null; Icon: any }> = {
  Verhinderungspflege: {
    label: "Antrag Verhinderungspflege",
    route: "/antrag-verhinderungspflege",
    Icon: FileSignature,
  },
  V0060: {
    label: "Antrag Rentenversicherung",
    route: "/antrag-rentenversicherung",
    Icon: FileBadge,
  },
  "Pflegekassen-Abrechnung": {
    label: "Pflegekassen-Abrechnung",
    route: null,
    Icon: Receipt,
  },
};

/* ═══════════════════════════════════════════════════════
   SITTER VIEW
   ═══════════════════════════════════════════════════════ */

function SitterView() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [sitterProfile, setSitterProfile] = useState<SitterProfileData | null>(null);
  const [bookings, setBookings] = useState<SitterEarningBooking[]>([]);
  const [expandedSection, setExpandedSection] = useState<string | null>("dashboard");

  useEffect(() => {
    fetchSitterData();
  }, [user]);

  const [signatureData, setSignatureData] = useState<string | null>(null);

  const fetchSitterData = async () => {
    if (!user) return;
    setLoading(true);
    const { data: prof } = await supabase.from("profiles").select("id").eq("user_id", user.id).single();

    if (prof) {
      const { data: sp } = await supabase
        .from("sitter_profiles")
        .select("id, hourly_rate, profile_id")
        .eq("profile_id", prof.id)
        .single();

      if (sp) {
        const priv = await loadSitterPrivate(user.id);
        const street = priv.street || "";
        const house_number = priv.house_number || "";
        const postal_code = priv.postal_code || "";
        const city = priv.city || "";
        const address = priv.address || "";
        const formattedAddress = composeAddressOneLine(
          composeStreetLine(street, house_number, address),
          composePlzCity(postal_code, city),
        );
        setSitterProfile({
          id: sp.id,
          address,
          street,
          house_number,
          postal_code,
          city,
          formattedAddress,
          tax_id: priv.tax_id || "",
          hourly_rate: sp.hourly_rate,
          profile_id: sp.profile_id,
        });
        await fetchBookings(sp.id);
      }
      const pp = await loadProfilePrivate(user.id);
      setSignatureData(pp.signature_data);
    }
    setLoading(false);
  };

  const fetchBookings = async (sitterProfileId: string) => {
    const { data: bk } = await supabase
      .from("bookings")
      .select(
        `id, day_of_week, start_time, end_time, ends_next_day,
        hourly_rate_at_booking, sitter_earnings, total_price,
        created_at, status, parent_id`,
      )
      .eq("sitter_profile_id", sitterProfileId)
      .in("status", ["completed", "confirmed", "pending", "submitted"])
      .order("created_at", { ascending: false });

    if (!bk || bk.length === 0) {
      setBookings([]);
      return;
    }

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
      ends_next_day: b.ends_next_day ?? false,
      hourly_rate_at_booking: b.hourly_rate_at_booking,
      sitter_earnings: b.sitter_earnings,
      total_price: b.total_price,
      created_at: b.created_at,
      status: b.status,
      parent_name: nameMap.get(b.parent_id) ?? "Familie",
      includeInExport: b.status === "completed",
    }));

    setBookings(mapped);

    const submitted = mapped.filter((b: any) => b.status === "submitted");
    if (submitted.length > 0) {
      sonnerToast.info(`Einsatz vom ${formatDate(submitted[0].created_at)} wurde eingereicht.`, {
        description: `Familie ${submitted[0].parent_name} hat eingereicht.`,
        duration: 6000,
      });
    }
  };

  const toggleInclude = (id: string) =>
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, includeInExport: !b.includeInExport } : b)));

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

  const getEarnings = (b: SitterEarningBooking) =>
    b.sitter_earnings != null
      ? b.sitter_earnings
      : calcHours(b.start_time, b.end_time, b.ends_next_day) * (b.hourly_rate_at_booking ?? sitterProfile?.hourly_rate ?? 0);

  const confirmedTotal = useMemo(() => activeBookings.reduce((s, b) => s + getEarnings(b), 0), [activeBookings]);
  const pendingTotal = useMemo(() => pendingBookings.reduce((s, b) => s + getEarnings(b), 0), [pendingBookings]);
  const exportTotal = useMemo(() => exportBookings.reduce((s, b) => s + getEarnings(b), 0), [exportBookings]);

  const missingFields = useMemo(() => {
    const issues: string[] = [];
    if (!sitterProfile?.formattedAddress) issues.push("Adresse");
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

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Einnahmenbeleg", ml, 22);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(profile.full_name ?? "", ml, 30);

    let y = 38;
    const stammdaten = [
      ["Name:", profile.full_name ?? "–"],
      ["Adresse:", sitterProfile.formattedAddress || "–"],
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

    autoTable(doc, {
      startY: y,
      head: [["Datum", "Familie", "Zeitraum", "Std.", "Satz/Std.", "Summe"]],
      body: exportBookings.map((b) => [
        formatDate(b.created_at),
        b.parent_name,
        `${formatTime(b.start_time)} – ${formatTime(b.end_time)}${b.ends_next_day ? " (+1 Tag)" : ""}`,
        `${calcHours(b.start_time, b.end_time, b.ends_next_day).toFixed(1)}`,
        `${(b.hourly_rate_at_booking ?? sitterProfile.hourly_rate ?? 0).toFixed(2)} €`,
        `${getEarnings(b).toFixed(2)} €`,
      ]),
      foot: [["", "", "", "", "Gesamt:", `${exportTotal.toFixed(2)} €`]],
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [14, 165, 233], textColor: 255 },
      footStyles: { fillColor: [240, 240, 240], fontStyle: "bold" },
      theme: "grid",
      margin: { left: ml, right: ml },
    });

    let cy = (doc as any).lastAutoTable?.finalY ?? y + 60;
    cy += 12;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(
      doc.splitTextToSize(
        "Hinweis: Einnahmen aus Betreuungstätigkeit können unter die Übungsleiterpauschale (§ 3 Nr. 26 EStG) fallen. Bis zu 3.000 € pro Jahr steuerfrei. Bitte prüfen Sie dies mit Ihrem Steuerberater.",
        cw,
      ),
      ml,
      cy,
    );
    doc.setFontSize(7);
    doc.setTextColor(150);
    doc.text("Erstellt mit inkludly · www.inkludly.de", ml, 285);

    const filename = `Einnahmenbeleg_${(profile.full_name ?? "Sitter").replace(/\s/g, "_")}.pdf`;
    await sharePdf(doc.output("blob"), filename, "Einnahmenbeleg", `${exportTotal.toFixed(2)} €`);
    sonnerToast.success("Einnahmenbeleg erstellt", {
      description: `${exportTotal.toFixed(2)} € wurden exportiert.`,
    });
  };

  const toggleSection = (id: string) => setExpandedSection(expandedSection === id ? null : id);

  if (loading) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]" backTo="/sitter/profil" title="Einnahmen">
        <div className="flex items-center justify-center pt-32">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell bgClassName="bg-[#FBF9F3]" backTo="/sitter/profil" title="Einnahmen">
      <div className="space-y-4 max-w-2xl mx-auto p-4 pb-8">
        {/* Header */}
        <div className="flex items-center gap-4 pt-2">
          <IconContainer size="xl" color="sky" className="shadow-sm">
            <Euro className="w-7 h-7 text-sky-600" />
          </IconContainer>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Einnahmen-Übersicht</h1>
            <p className="text-sm text-slate-500 font-bold">Deine Einsätze & Einnahmenbeleg</p>
          </div>
        </div>

        {/* Profil-Warnung */}
        {missingFields.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-3 p-4 bg-amber-50 rounded-card border-2 border-amber-200"
          >
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-700">Profil unvollständig</p>
              <p className="text-xs text-amber-600 mt-0.5">
                Für den Export benötigst du: <strong>{missingFields.join(", ")}</strong>
              </p>
              <button
                onClick={() => navigate("/sitter/profil")}
                className="mt-2 text-xs font-bold text-amber-700 underline"
              >
                Zum Profil →
              </button>
            </div>
          </motion.div>
        )}

        {/* Dashboard */}
        <Section
          label="Dashboard"
          icon={<TrendingUp className="w-5 h-5" />}
          color="emerald"
          expanded={expandedSection === "dashboard"}
          onToggle={() => toggleSection("dashboard")}
        >
          <div className="px-6 pb-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-5 bg-emerald-50 rounded-item border-2 border-emerald-100">
                <p className="text-xs font-bold uppercase text-emerald-600 mb-1">Bestätigt</p>
                <p className="text-2xl font-bold text-emerald-700">{confirmedTotal.toFixed(2).replace(".", ",")} €</p>
                <p className="text-xs font-bold text-emerald-500 mt-1">{activeBookings.length} Einsätze</p>
              </div>
              <div className="p-5 bg-amber-50 rounded-item border-2 border-amber-100">
                <p className="text-xs font-bold uppercase text-amber-600 mb-1">Ausstehend</p>
                <p className="text-2xl font-bold text-amber-700">{pendingTotal.toFixed(2).replace(".", ",")} €</p>
                <p className="text-xs font-bold text-amber-500 mt-1">{pendingBookings.length} Einsätze</p>
              </div>
            </div>
          </div>
        </Section>

        {/* Aktive Einsätze */}
        <Section
          label={`Aktive Einsätze (${activeBookings.length})`}
          icon={<CalendarCheck className="w-5 h-5" />}
          color="sky"
          expanded={expandedSection === "einsaetze"}
          onToggle={() => toggleSection("einsaetze")}
        >
          <div className="px-6 pb-6 space-y-3">
            {activeBookings.length === 0 ? (
              <div className="text-center py-8">
                <CalendarCheck className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                <p className="text-sm text-slate-500 font-medium">Keine aktiven Einsätze vorhanden.</p>
              </div>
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
                        <p className="text-sm font-bold text-slate-700">{b.parent_name}</p>
                        <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                          Bestätigt
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-bold mt-0.5">
                        {formatDate(b.created_at)} · {DAYS[b.day_of_week]} · {formatTime(b.start_time)}–
                        {formatTime(b.end_time)}{b.ends_next_day && " (+1 Tag)"}
                      </p>
                      <p className="text-xs font-bold text-slate-500 mt-0.5">
                        {calcHours(b.start_time, b.end_time, b.ends_next_day).toFixed(1)} Std. ={" "}
                        <span className="text-emerald-600">{getEarnings(b).toFixed(2)} €</span>
                      </p>
                    </div>
                    <div className="ml-3 flex flex-col items-center gap-1">
                      <Switch checked={b.includeInExport} onCheckedChange={() => toggleInclude(b.id)} />
                      <span className="text-xs font-bold text-slate-500">Im Beleg</span>
                    </div>
                  </div>
                </motion.div>
              ))
            )}

            {exportBookings.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-4 bg-slate-800 rounded-2xl flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-bold text-slate-500">{exportBookings.length} Einsätze im Beleg</p>
                  <p className="text-lg font-bold text-white">{exportTotal.toFixed(2)} €</p>
                </div>
                <button
                  onClick={generateSitterPDF}
                  disabled={!canExport}
                  className="px-5 py-3 bg-sky-500 text-white rounded-2xl
                  font-bold text-sm hover:bg-sky-600 transition-all
                  hover:scale-105 disabled:opacity-40
                  disabled:hover:scale-100 flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  PDF erstellen
                </button>
              </motion.div>
            )}
          </div>
        </Section>

        {/* Eingereicht */}
        <Section
          label={`Eingereicht (${submittedBookings.length})`}
          icon={<History className="w-5 h-5" />}
          color="slate"
          expanded={expandedSection === "history"}
          onToggle={() => toggleSection("history")}
        >
          <div className="px-6 pb-6 space-y-3">
            {submittedBookings.length === 0 ? (
              <div className="text-center py-8">
                <History className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                <p className="text-sm text-slate-500 font-medium">Noch keine eingereichten Einsätze.</p>
              </div>
            ) : (
              submittedBookings.map((b) => (
                <div key={b.id} className="p-4 bg-slate-100/60 rounded-2xl opacity-70">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-500">{b.parent_name}</p>
                        <span className="text-xs font-bold text-sky-500 bg-sky-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <FileText className="w-3 h-3" /> Eingereicht
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-bold mt-0.5">
                        {formatDate(b.created_at)} · {DAYS[b.day_of_week]} · {formatTime(b.start_time)}–
                        {formatTime(b.end_time)}{b.ends_next_day && " (+1 Tag)"}
                      </p>
                      <p className="text-xs font-bold text-slate-500 mt-0.5">
                        {calcHours(b.start_time, b.end_time, b.ends_next_day).toFixed(1)} Std. = {getEarnings(b).toFixed(2)} €
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Section>

        {/* Unterschrift */}
        <Section
          label="Unterschrift (optional)"
          icon={<Pen className="w-5 h-5" />}
          color="violet"
          expanded={expandedSection === "unterschrift"}
          onToggle={() => toggleSection("unterschrift")}
        >
          <div className="px-6 pb-6">
            <div className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5 mb-4">
              <Info className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
              <p>Für Abrechnungen wird die elektronische Bestätigung verwendet — keine Unterschrift nötig.</p>
            </div>
            {signatureData ? (
              <div className="space-y-3">
                <div className="bg-white border-2 border-slate-100 rounded-2xl p-4 inline-block">
                  <img src={signatureData} alt="Unterschrift" className="max-h-[80px]" />
                </div>
                <button
                  onClick={async () => {
                    if (!user || !profile) return;
                    await saveProfilePrivate(user.id, profile.id, { signature_data: null });
                    setSignatureData(null);
                    sonnerToast.success("Unterschrift gelöscht");
                  }}
                  className="block text-xs font-bold text-rose-500 hover:text-rose-600 transition-colors"
                >
                  Unterschrift löschen & neu zeichnen
                </button>
              </div>
            ) : (
              <SignaturePad
                onSave={async (base64) => {
                  if (!user || !profile) return;
                  const { error } = await saveProfilePrivate(user.id, profile.id, { signature_data: base64 });
                  if (error) sonnerToast.error("Fehler");
                  else {
                    setSignatureData(base64);
                    sonnerToast.success("Unterschrift gespeichert");
                  }
                }}
              />
            )}
          </div>
        </Section>

        {/* Archiv */}
        <Section
          label="Einsatz-Archiv"
          icon={<Archive className="w-5 h-5" />}
          color="slate"
          expanded={expandedSection === "archiv"}
          onToggle={() => toggleSection("archiv")}
        >
          <div className="px-6 pb-6">
            <CompletedBookingsList role="sitter" id={sitterProfile?.id || ""} />
          </div>
        </Section>

        {/* Steuer-Hinweis */}
        <div className="p-5 bg-slate-50 rounded-card border-2 border-slate-100">
          <p className="text-xs font-bold uppercase text-slate-500 mb-2">Steuer-Hinweis</p>
          <p className="text-xs text-slate-500 leading-relaxed">
            Einnahmen aus Betreuungstätigkeit können unter die <strong>Übungsleiterpauschale (§ 3 Nr. 26 EStG)</strong>{" "}
            fallen — bis zu 3.000 € pro Jahr steuerfrei. Bitte wende dich an deinen Steuerberater.
          </p>
        </div>
      </div>
    </AppShell>
  );
}

/* ═══════════════════════════════════════════════════════
   PARENT VIEW
   ═══════════════════════════════════════════════════════ */

function ParentView() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<CompletedBooking[]>([]);
  const [children, setChildren] = useState<ChildData[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [showBudgetSettings, setShowBudgetSettings] = useState(false);
  const [budgetInputValue, setBudgetInputValue] = useState("");
  const [externalExpenses, setExternalExpenses] = useState(0);
  const [showTrackingDialog, setShowTrackingDialog] = useState(false);
  const [trackingsReloadKey, setTrackingsReloadKey] = useState(0);
  const [showCreateBilling, setShowCreateBilling] = useState(false);
  const [submittedReloadKey, setSubmittedReloadKey] = useState(0);
  const [activeStep, setActiveStep] = useState<BillingStepKey>("track");
  const [antragArchive, setAntragArchive] = useState<
    Array<{
      id: string;
      document_type: string;
      confirmed_at: string;
      pdf_file_path: string | null;
    }>
  >([]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("confirmation_logs")
      .select("id, document_type, confirmed_at, pdf_file_path")
      .eq("user_id", user.id)
      .order("confirmed_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (data) setAntragArchive(data as any);
      });
  }, [user, submittedReloadKey]);

  const downloadArchivePdf = async (path: string) => {
    try {
      const { data, error } = await supabase.storage.from("billing-pdfs").createSignedUrl(path, 60);
      if (error || !data?.signedUrl) throw error ?? new Error("no url");
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch {
      sonnerToast.error("PDF konnte nicht geladen werden.");
    }
  };

  const selectedChild = useMemo(
    () => children.find((c) => c.id === selectedChildId) ?? null,
    [children, selectedChildId],
  );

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
      const decryptedKids = await Promise.all(
        kids.map(async (k: any) => ({
          id: k.id,
          first_name: k.first_name,
          health_insurance: k.health_insurance ? ((await decryptField(k.health_insurance, user.id)) ?? "") : "",
          insurance_number: k.insurance_number ? ((await decryptField(k.insurance_number, user.id)) ?? "") : "",
          care_level: k.care_level ?? null,
          birth_year: k.birth_year ?? null,
          last_billing_generated_at: k.last_billing_generated_at ?? null,
        })),
      );
      setChildren(decryptedKids);
      setSelectedChildId(kids[0].id);
    }

    const { data: bk } = await supabase
      .from("bookings")
      .select(
        `id, day_of_week, start_time, end_time, ends_next_day,
        hourly_rate_at_booking, total_price, sitter_earnings,
        platform_fee, created_at, sitter_profile_id, status,
        sitter_confirmed_at, billing_type,
        sitter_profiles!bookings_sitter_profile_id_fkey (
          hourly_rate,
          profiles!sitter_profiles_profile_id_fkey ( full_name )
        )`,
      )
      .eq("parent_id", user.id)
      .in("status", ["completed", "submitted"])
      .not("sitter_confirmed_at", "is", null)
      .not("parent_confirmed_at", "is", null)
      .order("created_at", { ascending: false });

    if (bk) {
      const mappedBookings = bk.map((b: any) => ({
        id: b.id,
        day_of_week: b.day_of_week,
        start_time: b.start_time,
        end_time: b.end_time,
        ends_next_day: b.ends_next_day ?? false,
        hourly_rate_at_booking: b.hourly_rate_at_booking,
        total_price: b.total_price,
        sitter_earnings: b.sitter_earnings,
        platform_fee: b.platform_fee,
        created_at: b.created_at,
        sitter_profile_id: b.sitter_profile_id,
        sitter_name: b.sitter_profiles?.profiles?.full_name ?? "Unbekannt",
        sitter_hourly_rate: b.sitter_profiles?.hourly_rate ?? null,
        status: b.status,
      }));

      const { data: manualData } = await supabase
        .from("manual_trackings")
        .select("*")
        .eq("parent_id", user.id)
        .eq("status", "confirmed")
        .order("date", { ascending: false });

      if (manualData && manualData.length > 0) {
        const sitterIds = [...new Set(manualData.map((m) => m.sitter_profile_id))];
        const { data: sitters } = await supabase
          .from("sitter_profiles")
          .select("id, hourly_rate, profiles!sitter_profiles_profile_id_fkey(full_name)")
          .in("id", sitterIds);
        const sitterMap = new Map(
          (sitters ?? []).map((s: any) => [s.id, { name: s.profiles?.full_name ?? "Fachkraft", rate: s.hourly_rate }]),
        );
        const manualMapped = manualData.map((m: any) => {
          const sitter = sitterMap.get(m.sitter_profile_id) ?? {
            name: "Fachkraft",
            rate: 0,
          };
          return {
            id: `manual_${m.id}`,
            day_of_week: new Date(m.date).getDay(),
            start_time: m.start_time,
            end_time: m.end_time,
            ends_next_day: m.ends_next_day ?? false,
            hourly_rate_at_booking: sitter.rate,
            total_price: null,
            sitter_earnings: null,
            platform_fee: null,
            created_at: m.date,
            sitter_profile_id: m.sitter_profile_id,
            sitter_name: `${sitter.name} (manuell)`,
            sitter_hourly_rate: sitter.rate,
            status: "completed" as string,
          };
        });
        setBookings([...mappedBookings, ...manualMapped]);
      } else {
        setBookings(mappedBookings);
      }
    }

    if (profile?.external_spent != null) {
      setExternalExpenses(Number(profile.external_spent));
    }
    setLoading(false);
  };

  const getSitterEarnings = (b: CompletedBooking) => {
    if (b.sitter_earnings != null) return b.sitter_earnings;
    return calcHours(b.start_time, b.end_time, b.ends_next_day) * (b.hourly_rate_at_booking ?? b.sitter_hourly_rate ?? 0);
  };

  const currentYear = new Date().getFullYear();

  const allYearTotal = useMemo(
    () =>
      bookings
        .filter((b) => new Date(b.created_at).getFullYear() === currentYear)
        .reduce((sum, b) => sum + getSitterEarnings(b), 0),
    [bookings, currentYear],
  );

  const breakdown = calculateBudget((profile ?? {}) as any);
  const rulesApproved = isFeatureEnabled("calculatorRules2027Approved");
  const budgetMax = breakdown.vp;
  const budgetUsed = allYearTotal + externalExpenses;
  const budgetRemaining = Math.max(0, budgetMax - budgetUsed);
  const budgetPercent = Math.min((budgetUsed / budgetMax) * 100, 100);

  const budgetColor =
    budgetPercent >= 90
      ? {
          bar: "bg-rose-500",
          text: "text-rose-600",
          border: "border-rose-100",
          bg: "bg-rose-50",
        }
      : budgetPercent >= 70
        ? {
            bar: "bg-amber-500",
            text: "text-amber-600",
            border: "border-amber-100",
            bg: "bg-amber-50",
          }
        : {
            bar: "bg-emerald-500",
            text: "text-emerald-600",
            border: "border-emerald-100",
            bg: "bg-emerald-50",
          };

  const saveExternalExpenses = async (value: number) => {
    setExternalExpenses(value);
    if (user) {
      await supabase.from("profiles").update({ external_spent: value }).eq("user_id", user.id);
    }
  };

  if (loading) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]" title="Abrechnung">
        <div className="flex items-center justify-center pt-32">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
        </div>
      </AppShell>
    );
  }

  return (
    <>
      <AppShell bgClassName="bg-[#FBF9F3]" title="Abrechnung">
        <div className="px-4 pt-2 pb-8 space-y-4 max-w-2xl mx-auto">
          {/* ── HEADER ── */}
          <div className="flex items-center gap-4 pt-2">
            <IconContainer size="xl" color="emerald" className="shadow-sm">
              <Receipt className="w-7 h-7 text-emerald-600" />
            </IconContainer>
            <div>
              <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Abrechnung</h1>
              <p className="text-sm text-slate-500 font-bold">Budget · Einsätze · Einreichen</p>
            </div>
          </div>

          {/* ── ZONE 1: BUDGET ── */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-6 rounded-card border-[3px] ${budgetColor.bg} ${budgetColor.border}`}
          >
            {rulesApproved ? (
              <>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className={`text-xs font-bold uppercase tracking-widest ${budgetColor.text}`}>
                      Sitter-Budget {currentYear}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">§ 42a SGB XI</p>
                  </div>
                  <button
                    onClick={() => {
                      setBudgetInputValue(externalExpenses > 0 ? String(externalExpenses) : "");
                      setShowBudgetSettings(true);
                    }}
                    className="w-8 h-8 rounded-full bg-white/60 hover:bg-white/80 flex items-center justify-center transition-colors"
                  >
                    <Settings className={`w-3.5 h-3.5 ${budgetColor.text}`} />
                  </button>
                </div>

                <div className="flex items-end justify-between">
                  <div>
                    <p className={`text-5xl font-bold leading-none ${budgetColor.text}`}>
                      {budgetRemaining.toFixed(0).replace(".", ",")}
                      <span className="text-2xl ml-0.5">€</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-1">verfügbar</p>
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <p className="font-bold">{budgetUsed.toFixed(0)} € verbraucht</p>
                    <p className="text-slate-500">von {budgetMax.toFixed(0)} € gesamt</p>
                  </div>
                </div>

                <div className="mt-4 h-2.5 bg-white/50 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${budgetPercent}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className={`h-full rounded-full ${budgetColor.bar}`}
                  />
                </div>

                {budgetPercent >= 100 && (
                  <p className="text-xs font-bold text-rose-600 mt-2 flex items-center gap-1">
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    Budget aufgebraucht
                  </p>
                )}
                {budgetPercent >= 90 && budgetPercent < 100 && (
                  <p className="text-xs font-bold text-rose-600 mt-2 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Nur noch {budgetRemaining.toFixed(0)} € übrig
                  </p>
                )}
              </>
            ) : (
              <BudgetRulesPendingNotice />
            )}

            {children.length > 1 && (
              <div className="flex gap-2 mt-4 flex-wrap">
                {children.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedChildId(c.id)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                      selectedChildId === c.id ? "bg-emerald-600 text-white" : "bg-white/70 text-slate-500"
                    }`}
                  >
                    {c.first_name}
                  </button>
                ))}
              </div>
            )}
          </motion.div>

          {/* ── STEPPER ── */}
          {(() => {
            const completed = new Set<BillingStepKey>();
            if (bookings.length > 0) completed.add("track");
            if (submittedReloadKey > 0 || (antragArchive?.length ?? 0) > 0) completed.add("submit");
            return (
              <BillingStepper
                active={activeStep}
                completed={completed}
                onChange={setActiveStep}
              />
            );
          })()}

          <AnimatePresence mode="wait">
            {/* ── STEP 1: EINSÄTZE ERFASSEN ── */}
            {activeStep === "track" && (
              <motion.div
                key="step-track"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <div className="px-1">
                  <p className="text-sm font-bold text-slate-700">Schritt 1 · Einsätze erfassen</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Bestätigte Einsätze deiner Fachkräfte oder eigene Stunden eintragen.
                  </p>
                </div>

                <button
                  onClick={() => setShowTrackingDialog(true)}
                  className="w-full flex items-center gap-4 p-4 bg-white border-2 border-slate-100 hover:border-emerald-200 hover:shadow-sm rounded-item transition-all text-left"
                >
                  <IconContainer size="md" color="emerald">
                    <ClipboardEdit className="w-5 h-5 text-emerald-600" />
                  </IconContainer>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-slate-700">Einsatz nachträglich erfassen</p>
                    <p className="text-xs text-slate-500">Stunden manuell eintragen</p>
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-600 -rotate-90 shrink-0" />
                </button>

                <ManualTrackingsList
                  reloadKey={trackingsReloadKey}
                  onUpdate={() => setTrackingsReloadKey((k) => k + 1)}
                />

                <button
                  onClick={() => setActiveStep("submit")}
                  className="w-full mt-2 flex items-center justify-center gap-2 p-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-item font-bold text-sm transition-all"
                >
                  Weiter zu Schritt 2
                  <ChevronDown className="w-4 h-4 -rotate-90" />
                </button>
              </motion.div>
            )}

            {/* ── STEP 2: ABRECHNUNG EINREICHEN ── */}
            {activeStep === "submit" && (
              <motion.div
                key="step-submit"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <div className="px-1">
                  <p className="text-sm font-bold text-slate-700">Schritt 2 · Abrechnung einreichen</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    PDF erzeugen und bei deiner Pflegekasse einreichen.
                  </p>
                </div>

                {(() => {
                  const budgetExhausted = budgetRemaining <= 0;
                  return (
                    <motion.button
                      whileHover={budgetExhausted ? undefined : { scale: 1.01 }}
                      whileTap={budgetExhausted ? undefined : { scale: 0.99 }}
                      onClick={() => {
                        if (budgetExhausted) {
                          sonnerToast.error("Budget aufgebraucht", {
                            description: rulesApproved
                              ? `Du hast 0,00 € von ${budgetMax.toFixed(0)} € übrig. Neue Abrechnungen sind erst im nächsten Jahr oder nach Korrektur möglich.`
                              : LEISTUNGSBETRAEGE_2027_HINWEIS,
                            duration: 6000,
                          });
                          return;
                        }
                        setShowCreateBilling(true);
                      }}
                      aria-disabled={budgetExhausted}
                      className={`relative w-full flex items-center gap-4 p-5 rounded-item overflow-hidden group transition-all ${
                        budgetExhausted
                          ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                          : "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-400/30"
                      }`}
                    >
                      {!budgetExhausted && (
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                      )}
                      <div
                        className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                          budgetExhausted ? "bg-slate-300/60" : "bg-white/20"
                        }`}
                      >
                        {budgetExhausted ? <AlertTriangle className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
                      </div>
                      <div className="text-left flex-1">
                        <p className="font-bold text-base leading-tight">
                          {budgetExhausted ? "Budget aufgebraucht" : "Abrechnung erstellen"}
                        </p>
                        <p className={`text-xs mt-0.5 ${budgetExhausted ? "text-slate-500" : "opacity-80"}`}>
                          {budgetExhausted
                            ? rulesApproved
                              ? `0,00 € von ${budgetMax.toFixed(0)} € übrig`
                              : "Frag deine Pflegekasse."
                            : "Einsätze auswählen · PDF generieren · Einreichen"}
                        </p>
                      </div>
                      {!budgetExhausted && <ChevronDown className="w-5 h-5 -rotate-90 shrink-0 opacity-80" />}
                    </motion.button>
                  );
                })()}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => navigate("/antrag-verhinderungspflege")}
                    className="flex items-center gap-2 p-4 bg-white border-2 border-slate-100 hover:border-emerald-200 rounded-item transition-all text-left"
                  >
                    <IconContainer size="sm" color="emerald">
                      <FileSignature className="w-4 h-4 text-emerald-600" />
                    </IconContainer>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-700 leading-tight">Verhinderungs&shy;pflege</p>
                      <p className="text-xs text-slate-500">Antrag stellen</p>
                    </div>
                  </button>
                  <button
                    onClick={() => navigate("/antrag-rentenversicherung")}
                    className="flex items-center gap-2 p-4 bg-white border-2 border-slate-100 hover:border-violet-200 rounded-item transition-all text-left"
                  >
                    <IconContainer size="sm" color="violet">
                      <FileBadge className="w-4 h-4 text-violet-600" />
                    </IconContainer>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-700 leading-tight">Renten&shy;versicherung</p>
                      <p className="text-xs text-slate-500">V0060 Antrag</p>
                    </div>
                  </button>
                </div>

                <InsuranceContactCard
                  defaultInsuranceName={selectedChild?.health_insurance ?? null}
                  childName={selectedChild?.first_name ?? null}
                />

                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => setActiveStep("track")}
                    className="flex-1 p-3 bg-white border-2 border-slate-100 hover:border-slate-200 rounded-2xl font-bold text-xs text-slate-500 transition-all"
                  >
                    ← Zurück
                  </button>
                  <button
                    onClick={() => setActiveStep("history")}
                    className="flex-1 p-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-bold text-xs transition-all"
                  >
                    Weiter zu Verlauf →
                  </button>
                </div>
              </motion.div>
            )}

            {/* ── STEP 3: VERLAUF ── */}
            {activeStep === "history" && (
              <motion.div
                key="step-history"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <div className="px-1">
                  <p className="text-sm font-bold text-slate-700">Schritt 3 · Verlauf & Archiv</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Eingereichte Abrechnungen und gespeicherte Anträge.
                  </p>
                </div>

                <SubmittedBillingsList reloadKey={submittedReloadKey} />

                {antragArchive.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-bold uppercase text-slate-500 tracking-widest px-1">
                      Antrag-Archiv
                    </p>
                    {antragArchive.map((entry) => {
                      const meta = ANTRAG_META[entry.document_type] ?? {
                        label: entry.document_type,
                        route: null,
                        Icon: FileText,
                      };
                      const Icon = meta.Icon;
                      const date = new Date(entry.confirmed_at);
                      const dateStr =
                        date.toLocaleDateString("de-DE", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        }) +
                        " · " +
                        date.toLocaleTimeString("de-DE", {
                          hour: "2-digit",
                          minute: "2-digit",
                        });
                      return (
                        <div
                          key={entry.id}
                          className="flex items-center gap-2 p-3.5 bg-white border-2 border-slate-100 rounded-item hover:border-emerald-200 transition-all"
                        >
                          <IconContainer size="sm" color="emerald">
                            <Icon className="w-4 h-4 text-emerald-600" />
                          </IconContainer>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-slate-700 truncate">{meta.label}</p>
                            <p className="text-xs text-slate-500">{dateStr}</p>
                          </div>
                          {entry.pdf_file_path && (
                            <button
                              onClick={() => downloadArchivePdf(entry.pdf_file_path!)}
                              className="w-8 h-8 rounded-xl bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center shrink-0 transition-colors"
                            >
                              <Download className="w-3.5 h-3.5 text-white" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  onClick={() => setActiveStep("submit")}
                  className="w-full p-3 bg-white border-2 border-slate-100 hover:border-slate-200 rounded-2xl font-bold text-xs text-slate-500 transition-all"
                >
                  ← Zurück zu Schritt 2
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── EXTRAS (immer sichtbar, ruhig unten) ── */}
          <div className="pt-4 space-y-3 border-t border-slate-100">
            <ReferralCard />
          </div>
        </div>
      </AppShell>


      {/* Dialogs */}
      <ManualTrackingDialog
        open={showTrackingDialog}
        onOpenChange={setShowTrackingDialog}
        onCreated={() => {
          fetchData();
          setTrackingsReloadKey((k) => k + 1);
        }}
      />

      <CreateBillingDialog
        open={showCreateBilling}
        onOpenChange={setShowCreateBilling}
        initialChildId={selectedChildId}
        onSubmitted={() => {
          setSubmittedReloadKey((k) => k + 1);
          fetchData();
        }}
      />

      <Dialog open={showBudgetSettings} onOpenChange={setShowBudgetSettings}>
        <DialogContent className="rounded-item border-[3px] border-slate-200 max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800">Budget-Einstellungen</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Extern abgerechnete Beträge werden vom Budget abgezogen.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <label className="text-xs font-bold text-slate-500 block">Bisher extern abgerechnet (€)</label>
            <input
              type="number"
              min={0}
              step={0.01}
              value={budgetInputValue}
              onChange={(e) => setBudgetInputValue(e.target.value)}
              placeholder="0,00"
              className="w-full h-11 rounded-xl border-[3px] border-slate-200 px-3 text-sm font-bold text-slate-700 focus:border-emerald-400 focus:outline-none transition-colors"
            />
            <button
              onClick={() => {
                saveExternalExpenses(Number(budgetInputValue) || 0);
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

/* ═══════════════════════════════════════════════════════
   MAIN
   ═══════════════════════════════════════════════════════ */

const BillingAssistant = () => {
  const { user, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!roles.includes("eltern") && !roles.includes("fachkraft")) navigate("/");
  }, [user, roles, authLoading]);

  if (authLoading) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]" title="Abrechnung">
        <div className="flex items-center justify-center pt-32">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
        </div>
      </AppShell>
    );
  }

  return roles.includes("fachkraft") ? <SitterView /> : <ParentView />;
};

export default BillingAssistant;
