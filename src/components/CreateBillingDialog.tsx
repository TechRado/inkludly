import { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { decryptField } from "@/lib/encryption";
import { loadProfilePrivate, SITTER_QUALIFICATION_LABEL, type SitterQualificationCategory } from "@/lib/privateProfile";
import { findInsuranceContact } from "@/lib/insuranceContacts";
import { generateSitterBillingPdf, type SitterBillingEntry } from "@/lib/generateSitterBillingPdf";
import SignatureLegalHint from "@/components/SignatureLegalHint";
import { validateBillingReadiness, type BillingMissingField } from "@/lib/billingValidation";
import { composeStreetLine, composePlzCity, composeAddressOneLine } from "@/lib/addressFormat";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { logAccess, sha256Hex } from "@/lib/auditLog";
import {
  VP_MAX_YEARLY,
  ENTLASTUNGSBETRAG_MONTHLY,
} from "@/lib/careBudgets2026";
import { isFeatureEnabled } from "@/lib/featureFlags";
import SubmitConfirmationModal, { type ConfirmationLog } from "@/components/SubmitConfirmationModal";
import { toast } from "sonner";
import { Loader2, ArrowRight, ArrowLeft, FileSignature, AlertTriangle, CheckCircle, User as UserIcon, Baby, ListChecks, Shield, Eye, Download, X } from "lucide-react";

interface ChildLite {
  id: string;
  first_name: string;
  health_insurance: string;
  insurance_number: string;
  birth_year: number | null;
  care_level: number | null;
}

interface SitterLite {
  sitter_profile_id: string;
  user_id: string | null;
  name: string;
  last_name: string;
  hourly_rate: number;
  signature_data: string | null;
  /** Legacy single-line address — fallback */
  address: string;
  street: string;
  house_number: string;
  postal_code: string;
  city_priv: string;
  email: string;
  qualification_category: string;
  qualification_label: string;
  qualification_description: string;
  plz: string;
  city: string;
  tax_id: string;
  birth_date: string | null;
  phone: string;
  open_count: number;
}

interface OpenEntry {
  source_type: "booking" | "manual_tracking";
  source_id: string;
  sitter_profile_id: string;
  date: string;       // YYYY-MM-DD
  start_time: string; // HH:MM
  end_time: string;   // HH:MM
  ends_next_day?: boolean;
  hours: number;
  amount: number;
  parent_confirmed_at: string | null;
  sitter_confirmed_at: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmitted: () => void;
  initialChildId?: string;
}

const KRANKENKASSEN_FALLBACK = "Alexander Radowski ";

const toHHMM = (t: string) => (t?.length >= 5 ? t.slice(0, 5) : t);

const diffHours = (start: string, end: string, endsNextDay = false): number => {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const m = (eh * 60 + em + (endsNextDay ? 1440 : 0)) - (sh * 60 + sm);
  return Math.max(0, m / 60);
};

export default function CreateBillingDialog({ open, onOpenChange, onSubmitted, initialChildId }: Props) {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Confirmation gate (Step 5)
  const [confirmTimes, setConfirmTimes] = useState(false);
  const [confirmNoLegalAdvice, setConfirmNoLegalAdvice] = useState(false);
  const [confirmFraudAware, setConfirmFraudAware] = useState(false);
  const allConfirmed = confirmTimes && confirmNoLegalAdvice && confirmFraudAware;

  // Final legal confirmation modal (writes confirmation_logs)
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [children, setChildren] = useState<ChildLite[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>(initialChildId ?? "");

  const [sitters, setSitters] = useState<SitterLite[]>([]);
  const [selectedSitterId, setSelectedSitterId] = useState<string>("");

  const [entries, setEntries] = useState<OpenEntry[]>([]);
  const [selectedEntryKeys, setSelectedEntryKeys] = useState<Set<string>>(new Set());
  const [parentIban, setParentIban] = useState<string>("");
  const [parentSignature, setParentSignature] = useState<string | null>(null);

  // Verwandtschaftsverhältnis Sitter ↔ Kind — Pflichtangabe für Pflegekasse
  const [sitterIsRelated, setSitterIsRelated] = useState<"no" | "yes" | null>(null);
  const [sitterRelationLabel, setSitterRelationLabel] = useState<string>("");
  const [sitterSameHousehold, setSitterSameHousehold] = useState<"no" | "yes">("no");

  // Eltern-Adressdaten für PDF (aus profiles_private)
  const [parentStreet, setParentStreet] = useState<string>("");
  const [parentHouseNumber, setParentHouseNumber] = useState<string>("");

  // Pre-Flight-Validation für TK-Anforderungen
  const [readinessOpen, setReadinessOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    loadProfilePrivate(user.id).then((p) => {
      setParentIban(p.iban ?? "");
      setParentSignature(p.signature_data);
      setParentStreet(p.street ?? "");
      setParentHouseNumber(p.house_number ?? "");
    });
  }, [user]);

  // Dynamic budget warning (Modul 5)
  const [yearlySubmittedTotal, setYearlySubmittedTotal] = useState<number>(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missingSitterCount, setMissingSitterCount] = useState<number>(0);

  const selectedChild = useMemo(
    () => children.find((c) => c.id === selectedChildId) ?? null,
    [children, selectedChildId],
  );
  const selectedSitter = useMemo(
    () => sitters.find((s) => s.sitter_profile_id === selectedSitterId) ?? null,
    [sitters, selectedSitterId],
  );
  const selectedEntries = useMemo(
    () => entries.filter((e) => selectedEntryKeys.has(`${e.source_type}:${e.source_id}`)),
    [entries, selectedEntryKeys],
  );
  const totalHours = selectedEntries.reduce((s, e) => s + e.hours, 0);
  const totalAmount = selectedEntries.reduce((s, e) => s + e.amount, 0);

  // Doppelte-Bestätigung-Gate: jeder Einsatz im PDF muss von beiden Parteien
  // bestätigt sein (parent_confirmed_at + sitter_confirmed_at). Ohne diese
  // beiden Zeitstempel fehlt die rechtliche Basis für die digitale Signatur.
  const isEntryFullyConfirmed = (e: OpenEntry) =>
    !!e.parent_confirmed_at && !!e.sitter_confirmed_at;
  const unconfirmedSelectedEntries = useMemo(
    () => selectedEntries.filter((e) => !isEntryFullyConfirmed(e)),
    [selectedEntries],
  );
  const hasUnconfirmedSelected = unconfirmedSelectedEntries.length > 0;

  // Pre-Flight: prüft, ob alle für die Pflegekasse erforderlichen Stammdaten vorhanden sind.
  const billingReadiness = useMemo(() => {
    if (!selectedChild || !selectedSitter) return { ok: true, missing: [] as BillingMissingField[] };
    return validateBillingReadiness({
      parent: {
        street: parentStreet,
        houseNumber: parentHouseNumber,
        postalCode: profile?.postal_code,
        city: profile?.city,
      },
      child: {
        id: selectedChild.id,
        healthInsurance: selectedChild.health_insurance,
        insuranceNumber: selectedChild.insurance_number,
        careLevel: selectedChild.care_level,
      },
      sitter: {
        name: selectedSitter.name,
        lastName: selectedSitter.last_name,
        street: selectedSitter.street,
        houseNumber: selectedSitter.house_number,
        postalCode: selectedSitter.postal_code || selectedSitter.plz,
        city: selectedSitter.city_priv || selectedSitter.city,
        phone: selectedSitter.phone,
        qualificationCategory: selectedSitter.qualification_category,
        qualificationDescription: selectedSitter.qualification_description,
      },
    });
  }, [selectedChild, selectedSitter, parentStreet, parentHouseNumber, profile?.postal_code, profile?.city]);

  /* ─── Reset when opened ─── */
  useEffect(() => {
    if (open) {
      setStep(initialChildId ? 2 : 1);
      setSelectedSitterId("");
      setEntries([]);
      setSelectedEntryKeys(new Set());
      setConfirmTimes(false);
      setConfirmNoLegalAdvice(false);
      setConfirmFraudAware(false);
      setSitterIsRelated(null);
      setSitterRelationLabel("");
      setSitterSameHousehold("no");
    }
  }, [open, initialChildId]);

  /* ─── Load children ─── */
  useEffect(() => {
    if (!open || !user) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("children")
        .select("id, first_name, health_insurance, insurance_number, birth_year, care_level")
        .eq("parent_id", user.id)
        .order("first_name");
      const decrypted = await Promise.all(
        (data ?? []).map(async (k) => ({
          id: k.id,
          first_name: k.first_name,
          birth_year: k.birth_year,
          care_level: k.care_level,
          health_insurance: k.health_insurance ? (await decryptField(k.health_insurance, user.id)) ?? "" : "",
          insurance_number: k.insurance_number ? (await decryptField(k.insurance_number, user.id)) ?? "" : "",
        })),
      );
      setChildren(decrypted);
      if (!selectedChildId && decrypted.length > 0) {
        setSelectedChildId(decrypted[0].id);
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user]);

  /* ─── Load sitters with open entries ─── */
  const loadSitters = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    setMissingSitterCount(0);

    // 1. Already-submitted source IDs
    const { data: subs, error: subsErr } = await supabase
      .from("billing_submissions" as never)
      .select("source_type, source_id");
    if (subsErr) {
      setLoadError("Bereits eingereichte Einsätze konnten nicht geladen werden. Bitte versuche es erneut.");
      setLoading(false);
      return;
    }
    const submittedKeys = new Set(
      (subs ?? []).map((s: { source_type: string; source_id: string }) => `${s.source_type}:${s.source_id}`),
    );

    // 2. Completed bookings
    const { data: bookingsData, error: bookingsErr } = await supabase
      .from("bookings")
      .select("id, sitter_profile_id, hourly_rate_at_booking, sitter_earnings, total_price, actual_start, actual_end, day_of_week, start_time, end_time, ends_next_day, created_at, status, parent_confirmed_at, sitter_confirmed_at")
      .eq("parent_id", user.id)
      .in("status", ["completed", "submitted"]);

    // 3. Confirmed manual trackings
    const { data: trackingsData, error: trackingsErr } = await supabase
      .from("manual_trackings")
      .select("id, sitter_profile_id, date, start_time, end_time, ends_next_day, status, parent_confirmed_at, sitter_confirmed_at")
      .eq("parent_id", user.id)
      .eq("status", "confirmed");

    if (bookingsErr || trackingsErr) {
      setLoadError("Deine Einsätze konnten nicht geladen werden. Bitte lade die Seite neu.");
      setLoading(false);
      return;
    }

    // 4. Sitter profiles for these
    const sitterIds = new Set<string>();
    (bookingsData ?? []).forEach((b) => sitterIds.add(b.sitter_profile_id));
    (trackingsData ?? []).forEach((t) => sitterIds.add(t.sitter_profile_id));

    const sitterMap = new Map<string, { name: string; last_name: string; hourly_rate: number; signature_data: string | null; address: string; street: string; house_number: string; postal_code: string; city_priv: string; email: string; qualification_category: string; qualification_label: string; qualification_description: string; plz: string; city: string; user_id: string | null; tax_id: string; birth_date: string | null; phone: string }>();
    if (sitterIds.size > 0) {
      const { data: sitterRows, error: sitterErr } = await supabase
        .from("sitter_profiles")
        .select("id, hourly_rate, profile_id, profiles!inner(full_name, last_name, postal_code, city, user_id)")
        .in("id", [...sitterIds]);

      if (sitterErr) {
        setLoadError("Die Sitter-Stammdaten konnten nicht geladen werden (Zugriff verweigert). Bitte versuche es später erneut oder kontaktiere den Support.");
        setLoading(false);
        return;
      }

      if (!sitterRows || sitterRows.length === 0) {
        setLoadError(
          `Für deine ${sitterIds.size} offene${sitterIds.size === 1 ? "n Einsatz" : "n Einsätze"} konnten keine Sitter-Daten geladen werden. ` +
          `Das passiert meist, wenn der Sitter sein Profil noch nicht freigegeben hat. Bitte bitte den/die Sitter:in, das Profil zu vervollständigen.`,
        );
        setLoading(false);
        return;
      }

      // Adressen + Steuer-/Stammdaten + Qualifikation (nur abrechnungsrelevante Felder via SECURITY DEFINER)
      const sitterPrivateMap = new Map<string, { address: string; tax_id: string; birth_date: string | null; phone: string; street: string; house_number: string; postal_code: string; city: string; email: string; qualification_category: string; qualification_description: string }>();
      const { data: sitterPrivRows, error: sitterPrivErr } = await supabase
        .rpc("get_sitter_billing_info", { _sitter_profile_ids: [...sitterIds] });
      if (sitterPrivErr) {
        setLoadError("Die Abrechnungs-Stammdaten der Sitter:innen konnten nicht geladen werden. Bitte versuche es später erneut.");
        setLoading(false);
        return;
      }
      (sitterPrivRows ?? []).forEach((r: any) => sitterPrivateMap.set(r.sitter_profile_id, {
        address: r.address ?? "",
        tax_id: r.tax_id ?? "",
        birth_date: null,
        phone: "",
        street: r.street ?? "",
        house_number: r.house_number ?? "",
        postal_code: r.postal_code ?? "",
        city: r.city ?? "",
        email: "",
        qualification_category: r.qualification_category ?? "",
        qualification_description: r.qualification_description ?? "",
      }));

      // Signaturen der Sitter aus profiles_private (RLS: nur eigene sichtbar – ggf. leer)
      const sitterUserIds = (sitterRows ?? [])
        .map((s: any) => (Array.isArray(s.profiles) ? s.profiles[0]?.user_id : s.profiles?.user_id))
        .filter(Boolean);
      const sigMap = new Map<string, string | null>();
      if (sitterUserIds.length > 0) {
        const { data: sigRows } = await supabase
          .from("profiles_private")
          .select("user_id, signature_data")
          .in("user_id", sitterUserIds);
        (sigRows ?? []).forEach((r: any) => sigMap.set(r.user_id, r.signature_data ?? null));
      }


      (sitterRows ?? []).forEach((s: any) => {
        const p = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles;
        const priv = sitterPrivateMap.get(s.id);
        const firstName = (p?.full_name ?? "").trim();
        const lastName = (p?.last_name ?? "").trim();
        const fullName = [firstName, lastName].filter(Boolean).join(" ") || "Sitter";
        const qualKey = (priv?.qualification_category ?? "") as SitterQualificationCategory;
        sitterMap.set(s.id, {
          name: fullName,
          last_name: lastName,
          hourly_rate: Number(s.hourly_rate ?? 0),
          signature_data: p?.user_id ? (sigMap.get(p.user_id) ?? null) : null,
          address: priv?.address ?? "",
          street: priv?.street ?? "",
          house_number: priv?.house_number ?? "",
          postal_code: priv?.postal_code ?? "",
          city_priv: priv?.city ?? "",
          email: priv?.email ?? "",
          qualification_category: qualKey,
          qualification_label: qualKey ? SITTER_QUALIFICATION_LABEL[qualKey as Exclude<SitterQualificationCategory, "">] : "",
          qualification_description: priv?.qualification_description ?? "",
          plz: p?.postal_code ?? "",
          city: p?.city ?? "",
          user_id: p?.user_id ?? null,
          tax_id: priv?.tax_id ?? "",
          birth_date: priv?.birth_date ?? null,
          phone: priv?.phone ?? "",
        });
      });
    }

    // 5. Build entries (filtered against submitted)
    const built: OpenEntry[] = [];
    const missingForSitterIds = new Set<string>();

    (bookingsData ?? []).forEach((b) => {
      const key = `booking:${b.id}`;
      if (submittedKeys.has(key)) return;
      const sitterInfo = sitterMap.get(b.sitter_profile_id);
      if (!sitterInfo) {
        missingForSitterIds.add(b.sitter_profile_id);
        return;
      }
      // Determine date/start/end
      let dateISO: string;
      let startStr: string;
      let endStr: string;
      let hours: number;
      if (b.actual_start && b.actual_end) {
        const s = new Date(b.actual_start);
        const e = new Date(b.actual_end);
        dateISO = s.toISOString().slice(0, 10);
        startStr = `${String(s.getHours()).padStart(2, "0")}:${String(s.getMinutes()).padStart(2, "0")}`;
        endStr = `${String(e.getHours()).padStart(2, "0")}:${String(e.getMinutes()).padStart(2, "0")}`;
        hours = Math.max(0, (e.getTime() - s.getTime()) / 3600000);
      } else {
        const s = new Date(b.created_at);
        dateISO = s.toISOString().slice(0, 10);
        startStr = toHHMM(b.start_time);
        endStr = toHHMM(b.end_time);
        hours = diffHours(startStr, endStr, (b as { ends_next_day?: boolean }).ends_next_day === true);
      }
      const rate = Number(b.hourly_rate_at_booking ?? sitterInfo.hourly_rate ?? 0);
      const amount = Number(b.sitter_earnings ?? hours * rate);
      built.push({
        source_type: "booking",
        source_id: b.id,
        sitter_profile_id: b.sitter_profile_id,
        date: dateISO,
        start_time: startStr,
        end_time: endStr,
        ends_next_day: (b as { ends_next_day?: boolean }).ends_next_day === true,
        hours,
        amount,
        parent_confirmed_at: (b as any).parent_confirmed_at ?? null,
        sitter_confirmed_at: (b as any).sitter_confirmed_at ?? null,
      });
    });

    (trackingsData ?? []).forEach((t) => {
      const key = `manual_tracking:${t.id}`;
      if (submittedKeys.has(key)) return;
      const sitterInfo = sitterMap.get(t.sitter_profile_id);
      if (!sitterInfo) {
        missingForSitterIds.add(t.sitter_profile_id);
        return;
      }
      const startStr = toHHMM(t.start_time);
      const endStr = toHHMM(t.end_time);
      const endsNext = (t as { ends_next_day?: boolean }).ends_next_day === true;
      const hours = diffHours(startStr, endStr, endsNext);
      const amount = hours * sitterInfo.hourly_rate;
      built.push({
        source_type: "manual_tracking",
        source_id: t.id,
        sitter_profile_id: t.sitter_profile_id,
        date: t.date,
        start_time: startStr,
        end_time: endStr,
        ends_next_day: endsNext,
        hours,
        amount,
        parent_confirmed_at: (t as any).parent_confirmed_at ?? null,
        sitter_confirmed_at: (t as any).sitter_confirmed_at ?? null,
      });
    });

    setEntries(built);
    setMissingSitterCount(missingForSitterIds.size);


    // 6. Build sitters list with counts
    const counts = new Map<string, number>();
    built.forEach((e) => counts.set(e.sitter_profile_id, (counts.get(e.sitter_profile_id) ?? 0) + 1));
    const sitterList: SitterLite[] = [...sitterMap.entries()]
      .filter(([id]) => (counts.get(id) ?? 0) > 0)
      .map(([id, info]) => ({
        sitter_profile_id: id,
        user_id: info.user_id,
        name: info.name,
        last_name: info.last_name,
        hourly_rate: info.hourly_rate,
        signature_data: info.signature_data,
        address: info.address,
        street: info.street,
        house_number: info.house_number,
        postal_code: info.postal_code,
        city_priv: info.city_priv,
        email: info.email,
        qualification_category: info.qualification_category,
        qualification_label: info.qualification_label,
        qualification_description: info.qualification_description,
        plz: info.plz,
        city: info.city,
        tax_id: info.tax_id,
        birth_date: info.birth_date,
        phone: info.phone,
        open_count: counts.get(id) ?? 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    setSitters(sitterList);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (open && step === 2) loadSitters();
  }, [open, step, loadSitters]);

  /* ─── Load yearly submitted total for budget warning (Step 4) ─── */
  useEffect(() => {
    if (!open || step !== 4 || !user || !selectedChild) return;
    (async () => {
      const yearStart = `${new Date().getFullYear()}-01-01`;
      const { data } = await supabase
        .from("billing_history")
        .select("total_amount, period_start")
        .eq("parent_id", user.id)
        .eq("child_id", selectedChild.id)
        .gte("period_start", yearStart);
      const sum = (data ?? []).reduce(
        (s: number, r: { total_amount: number | null }) => s + Number(r.total_amount ?? 0),
        0,
      );
      setYearlySubmittedTotal(sum);
    })();
  }, [open, step, user, selectedChild]);

  /* ─── Filter entries by selected sitter for step 3 ─── */
  const sitterEntries = useMemo(
    () => entries
      .filter((e) => e.sitter_profile_id === selectedSitterId)
      .sort((a, b) => a.date.localeCompare(b.date)),
    [entries, selectedSitterId],
  );

  const toggleEntry = (key: string) => {
    setSelectedEntryKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };
  const toggleAll = () => {
    const eligible = sitterEntries.filter(isEntryFullyConfirmed);
    const allKeys = eligible.map((e) => `${e.source_type}:${e.source_id}`);
    const allSelected = allKeys.length > 0 && allKeys.every((k) => selectedEntryKeys.has(k));
    setSelectedEntryKeys((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        allKeys.forEach((k) => next.delete(k));
      } else {
        allKeys.forEach((k) => next.add(k));
      }
      return next;
    });
  };

  /* ─── PDF-Vorschau (kein Submit, kein Log) ─── */
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewFilename, setPreviewFilename] = useState<string>("vorschau.pdf");

  // Cleanup blob URL when closed/unmounted
  useEffect(() => {
    return () => {
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    };
  }, [previewBlobUrl]);

  const closePreview = () => {
    if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    setPreviewBlobUrl(null);
    setPreviewDataUrl(null);
  };

  const blobToDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });

  const handlePreview = async () => {
    if (!selectedChild || !selectedSitter || selectedEntries.length === 0) return;
    if (!billingReadiness.ok) {
      toast.error("Bitte ergänze zuerst die fehlenden Pflichtangaben für die Pflegekasse.");
      return;
    }
    if (hasUnconfirmedSelected) {
      toast.error(
        `${unconfirmedSelectedEntries.length} Einsatz/Einsätze sind noch nicht von beiden Seiten bestätigt — bitte zuerst freigeben lassen.`,
      );
      return;
    }
    setPreviewLoading(true);
    try {
      const sortedDates = [...selectedEntries].map((e) => e.date).sort();
      const periodStart = sortedDates[0];
      const periodEnd = sortedDates[sortedDates.length - 1];
      const healthInsurance = selectedChild.health_insurance || KRANKENKASSEN_FALLBACK;

      const pdfEntries: SitterBillingEntry[] = selectedEntries.map((e) => ({
        date: e.date,
        startTime: e.start_time,
        endTime: e.end_time,
        endsNextDay: e.ends_next_day,
        hours: e.hours,
        amount: e.amount,
        source: e.source_type,
      }));

      const { blob, filename } = generateSitterBillingPdf({
        child: {
          name: selectedChild.first_name,
          birthYear: selectedChild.birth_year,
          careLevel: selectedChild.care_level,
          insuranceNumber: selectedChild.insurance_number,
        },
        parent: {
          name: profile?.full_name ?? "",
          address: "",
          street: parentStreet || undefined,
          houseNumber: parentHouseNumber || undefined,
          plz: profile?.postal_code ?? "",
          city: profile?.city ?? "",
          iban: parentIban,
        },
        sitter: {
          name: selectedSitter.name,
          address: selectedSitter.address,
          street: selectedSitter.street || undefined,
          houseNumber: selectedSitter.house_number || undefined,
          plz: selectedSitter.postal_code || selectedSitter.plz,
          city: selectedSitter.city_priv || selectedSitter.city,
          hourlyRate: selectedSitter.hourly_rate,
          taxId: selectedSitter.tax_id || undefined,
          birthDate: selectedSitter.birth_date,
          phone: selectedSitter.phone || undefined,
          email: selectedSitter.email || undefined,
          qualificationLabel: selectedSitter.qualification_label || undefined,
          qualificationDescription: selectedSitter.qualification_description || undefined,
        },
        healthInsurance,
        healthInsuranceAddress: findInsuranceContact(healthInsurance)?.address,
        healthInsuranceEmail: findInsuranceContact(healthInsurance)?.email,
        sitterRelationship: {
          isRelated: sitterIsRelated === "yes",
          relationLabel: sitterRelationLabel || undefined,
          livesInSameHousehold: sitterSameHousehold === "yes",
        },
        periodStart,
        periodEnd,
        entries: pdfEntries,
        confirmation: {
          fullName: profile?.full_name ?? "Vorschau",
          confirmedAt: new Date(),
          logId: "VORSCHAU – noch nicht eingereicht",
        },
        watermark: true,
      });

      // Provide BOTH a data-URL (for iframe — bypasses adblockers that block blob:)
      // and a blob-URL (for the Download link — better memory/perf for large files).
      const dataUrl = await blobToDataUrl(blob);
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
      const blobUrl = URL.createObjectURL(blob);
      setPreviewDataUrl(dataUrl);
      setPreviewBlobUrl(blobUrl);
      setPreviewFilename(filename);
    } catch (err) {
      console.error("[CreateBillingDialog] preview failed", err);
      toast.error("Vorschau konnte nicht erstellt werden.");
    } finally {
      setPreviewLoading(false);
    }
  };

  /* ─── Open final confirmation modal (writes confirmation_logs) ─── */
  const handleSubmitClick = () => {
    if (!user || !selectedChild || !selectedSitter || selectedEntries.length === 0) return;
    if (!allConfirmed) return;
    if (!billingReadiness.ok) {
      toast.error("Bitte ergänze zuerst die fehlenden Pflichtangaben für die Pflegekasse.");
      return;
    }
    if (hasUnconfirmedSelected) {
      toast.error(
        `${unconfirmedSelectedEntries.length} Einsatz/Einsätze sind noch nicht von beiden Seiten bestätigt — bitte zuerst freigeben lassen.`,
      );
      return;
    }
    setConfirmOpen(true);
  };

  /* ─── Submit (PDF + storage + DB) — runs only after confirmation_logs row exists ─── */
  const handleSubmit = async (log: ConfirmationLog) => {
    if (!user || !selectedChild || !selectedSitter || selectedEntries.length === 0) return;
    setSubmitting(true);
    try {
      const sortedDates = [...selectedEntries].map((e) => e.date).sort();
      const periodStart = sortedDates[0];
      const periodEnd = sortedDates[sortedDates.length - 1];
      const healthInsurance = selectedChild.health_insurance || KRANKENKASSEN_FALLBACK;

      const pdfEntries: SitterBillingEntry[] = selectedEntries.map((e) => ({
        date: e.date,
        startTime: e.start_time,
        endTime: e.end_time,
        endsNextDay: e.ends_next_day,
        hours: e.hours,
        amount: e.amount,
        source: e.source_type,
      }));

      const { blob, filename } = generateSitterBillingPdf({
        child: {
          name: selectedChild.first_name,
          birthYear: selectedChild.birth_year,
          careLevel: selectedChild.care_level,
          insuranceNumber: selectedChild.insurance_number,
        },
        parent: {
          name: profile?.full_name ?? "",
          address: "",
          plz: profile?.postal_code ?? "",
          city: profile?.city ?? "",
          iban: parentIban,
        },
        sitter: {
          name: selectedSitter.name,
          address: selectedSitter.address,
          street: selectedSitter.street || undefined,
          houseNumber: selectedSitter.house_number || undefined,
          plz: selectedSitter.postal_code || selectedSitter.plz,
          city: selectedSitter.city_priv || selectedSitter.city,
          hourlyRate: selectedSitter.hourly_rate,
          taxId: selectedSitter.tax_id || undefined,
          birthDate: selectedSitter.birth_date,
          phone: selectedSitter.phone || undefined,
          email: selectedSitter.email || undefined,
          qualificationLabel: selectedSitter.qualification_label || undefined,
          qualificationDescription: selectedSitter.qualification_description || undefined,
        },
        healthInsurance,
        healthInsuranceAddress: findInsuranceContact(healthInsurance)?.address,
        healthInsuranceEmail: findInsuranceContact(healthInsurance)?.email,
        sitterRelationship: {
          isRelated: sitterIsRelated === "yes",
          relationLabel: sitterRelationLabel || undefined,
          livesInSameHousehold: sitterSameHousehold === "yes",
        },
        periodStart,
        periodEnd,
        entries: pdfEntries,
        confirmation: {
          fullName: log.fullName,
          confirmedAt: new Date(log.confirmedAt),
          logId: log.id,
        },
        parentSignaturePng: parentSignature ?? null,
        sitterSignaturePng: selectedSitter.signature_data ?? null,
      });

      // Insert billing_history first
      const { data: billingRow, error: billingErr } = await supabase
        .from("billing_history")
        .insert({
          parent_id: user.id,
          child_id: selectedChild.id,
          health_insurance: healthInsurance,
          total_amount: totalAmount,
          booking_count: selectedEntries.length,
          period_start: periodStart,
          period_end: periodEnd,
          pdf_file_path: null,
        })
        .select("id")
        .single();

      if (billingErr || !billingRow) throw billingErr ?? new Error("billing_history insert failed");

      // Upload PDF
      const path = `${user.id}/${billingRow.id}.pdf`;
      const { error: upErr } = await supabase.storage
        .from("billing-pdfs")
        .upload(path, blob, { contentType: "application/pdf", upsert: true });
      if (upErr) throw upErr;

      // Update billing_history with pdf path
      await supabase
        .from("billing_history")
        .update({ pdf_file_path: path })
        .eq("id", billingRow.id);

      // DSGVO Art. 5 Abs. 2 — PDF-Generierung mit Gesundheitsdaten protokollieren
      const pdfHash = await sha256Hex(blob);
      logAccess("generate_billing_pdf", "billing", billingRow.id, {
        child_id: selectedChild.id,
        sitter_profile_id: selectedSitter.sitter_profile_id,
        entries_count: selectedEntries.length,
        period_start: periodStart,
        period_end: periodEnd,
        documentType: "sitter_billing",
        filename,
        pdfBytes: blob.size,
        pdfHash,
        signatureMode: parentSignature && selectedSitter.signature_data
          ? "digital_audit_trail+embedded_signatures"
          : "digital_audit_trail",
      });

      // Insert billing_submissions
      const submissionRows = selectedEntries.map((e) => ({
        billing_history_id: billingRow.id,
        source_type: e.source_type,
        source_id: e.source_id,
        sitter_profile_id: e.sitter_profile_id,
        hours: e.hours,
        amount: e.amount,
      }));
      const { error: subErr } = await supabase
        .from("billing_submissions" as never)
        .insert(submissionRows as never);
      if (subErr) throw subErr;

      // Clear any prior cancellations for these entries so the sitter's
      // "Wieder offen — Storno durch Eltern" badge disappears automatically.
      const cancellationDeletes = selectedEntries.map((e) =>
        supabase
          .from("billing_cancellations" as never)
          .delete()
          .eq("source_type", e.source_type)
          .eq("source_id", e.source_id)
      );
      const cancellationResults = await Promise.all(cancellationDeletes);
      cancellationResults.forEach((r, i) => {
        if (r.error) {
          console.error(
            "[CreateBillingDialog] cancellation cleanup failed",
            selectedEntries[i],
            r.error
          );
        }
      });

      // Trigger download for the user
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast.success("✅ Antrag bereit für Versand");
      onOpenChange(false);
      onSubmitted();
    } catch (err) {
      console.error("[CreateBillingDialog] submit failed", err);
      toast.error("Konnte Antrag nicht erstellen.");
    } finally {
      setSubmitting(false);
    }
  };

  const parentSigOk = !!parentSignature;
  const sitterSigOk = !!selectedSitter?.signature_data;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-card max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <FileSignature className="w-5 h-5 text-emerald-600" />
            Neue Abrechnung erstellen
          </DialogTitle>
          <DialogDescription>
            Schritt {step} von 5 · {step === 1 ? "Kind wählen" : step === 2 ? "Sitter wählen" : step === 3 ? "Einsätze auswählen" : step === 4 ? "Zusammenfassung" : "Rechtliche Bestätigung"}
          </DialogDescription>
        </DialogHeader>

        {/* Step indicator */}
        <div className="flex gap-1.5 my-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-emerald-500" : "bg-slate-200"}`}
            />
          ))}
        </div>

        {/* STEP 1: Child */}
        {step === 1 && (
          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
              <Baby className="w-3.5 h-3.5" /> Für welches Kind?
            </p>
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-slate-500 py-6 justify-center">
                <Loader2 className="w-4 h-4 animate-spin" /> Lade…
              </div>
            ) : children.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">Keine Kinder gefunden.</p>
            ) : (
              <div className="space-y-2">
                {children.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedChildId(c.id)}
                    className={`w-full text-left p-4 rounded-2xl border-2 transition-all ${
                      selectedChildId === c.id
                        ? "border-emerald-500 bg-emerald-50"
                        : "border-slate-100 hover:border-slate-200"
                    }`}
                  >
                    <p className="text-sm font-bold text-slate-700">{c.first_name}</p>
                    <p className="text-xs text-slate-500">
                      {c.health_insurance || "Krankenkasse fehlt"} · {c.insurance_number || "Vers.-Nr. fehlt"}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Sitter */}
        {step === 2 && (
          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
              <UserIcon className="w-3.5 h-3.5" /> Welche:r Sitter:in?
            </p>
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-slate-500 py-6 justify-center">
                <Loader2 className="w-4 h-4 animate-spin" /> Lade Einsätze…
              </div>
            ) : loadError ? (
              <div className="p-5 bg-red-50 rounded-2xl border-2 border-red-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-bold text-red-900">Sitter-Daten konnten nicht geladen werden</p>
                    <p className="text-xs text-red-800 mt-1 leading-relaxed">{loadError}</p>
                    <button
                      onClick={loadSitters}
                      className="mt-3 text-xs font-bold text-red-700 underline hover:text-red-900"
                    >
                      Erneut versuchen
                    </button>
                  </div>
                </div>
              </div>
            ) : sitters.length === 0 ? (
              <div className="p-5 bg-amber-50 rounded-2xl border-2 border-amber-100 text-center">
                <p className="text-sm font-bold text-amber-900">Keine offenen Einsätze</p>
                <p className="text-xs text-amber-700 mt-1">
                  Es gibt aktuell keine abrechenbaren Einsätze. Erfasse zuerst Einsätze über das Stunden-Log.
                </p>
              </div>
            ) : (
              <>
                {missingSitterCount > 0 && (
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-900 leading-relaxed">
                      Für <strong>{missingSitterCount}</strong> {missingSitterCount === 1 ? "Sitter:in" : "Sitter:innen"} konnten keine Stammdaten geladen werden – die zugehörigen Einsätze werden hier nicht angezeigt. Bitte den/die Sitter:in, das Profil zu vervollständigen.
                    </p>
                  </div>
                )}
              </>
            )}
            {!loading && !loadError && sitters.length > 0 && (
              <div className="space-y-2">
                {sitters.map((s) => (
                  <button
                    key={s.sitter_profile_id}
                    onClick={() => setSelectedSitterId(s.sitter_profile_id)}
                    className={`w-full flex items-center gap-3 text-left p-4 rounded-2xl border-2 transition-all ${
                      selectedSitterId === s.sitter_profile_id
                        ? "border-emerald-500 bg-emerald-50"
                        : "border-slate-100 hover:border-slate-200"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-700 truncate">{s.name}</p>
                      <p className="text-xs text-slate-500">
                        {s.open_count} offene Einsätze · {s.hourly_rate.toFixed(2).replace(".", ",")} €/h
                      </p>
                    </div>
                    {!s.signature_data && (
                      <span title="Sitter-Unterschrift fehlt noch">
                        <AlertTriangle className="w-4 h-4 text-amber-500" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Entries */}
        {step === 3 && selectedSitter && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
                <ListChecks className="w-3.5 h-3.5" /> Einsätze von {selectedSitter.name}
              </p>
              <button
                onClick={toggleAll}
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700"
              >
                {sitterEntries.every((e) => selectedEntryKeys.has(`${e.source_type}:${e.source_id}`))
                  ? "Alle abwählen"
                  : "Alle auswählen"}
              </button>
            </div>
            {sitterEntries.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">Keine offenen Einsätze für diese:n Sitter:in.</p>
            ) : (
              <div className="space-y-1.5 max-h-[40vh] overflow-y-auto">
                {sitterEntries.map((e) => {
                  const key = `${e.source_type}:${e.source_id}`;
                  const checked = selectedEntryKeys.has(key);
                  const fullyConfirmed = isEntryFullyConfirmed(e);
                  const missingParent = !e.parent_confirmed_at;
                  const missingSitter = !e.sitter_confirmed_at;
                  return (
                    <label
                      key={key}
                      className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-colors ${
                        !fullyConfirmed
                          ? "border-rose-200 bg-rose-50/40 cursor-not-allowed opacity-80"
                          : checked
                          ? "border-emerald-300 bg-emerald-50/50 cursor-pointer"
                          : "border-slate-100 hover:border-slate-200 cursor-pointer"
                      }`}
                    >
                      <Checkbox
                        checked={checked}
                        disabled={!fullyConfirmed}
                        onCheckedChange={() => fullyConfirmed && toggleEntry(key)}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-700">
                          {new Date(e.date).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" })}
                        </p>
                        <p className="text-xs text-slate-500">
                          {e.start_time} – {e.end_time}{e.ends_next_day && " (+1 Tag)"} · {e.hours.toFixed(2).replace(".", ",")} h
                          {e.source_type === "manual_tracking" && " · Manuell"}
                        </p>
                        {!fullyConfirmed && (
                          <p className="mt-1 text-xs font-bold text-rose-700 flex items-center gap-1.5">
                            <AlertTriangle className="w-3 h-3" />
                            {missingParent && missingSitter
                              ? "Noch keine Bestätigung — weder du noch der/die Sitter:in haben den Einsatz freigegeben."
                              : missingSitter
                              ? `${selectedSitter.name} muss den Einsatz noch bestätigen.`
                              : "Du musst den Einsatz noch bestätigen (Termine → Offene Einsätze)."}
                          </p>
                        )}
                      </div>
                      <p className={`text-sm font-bold shrink-0 ${fullyConfirmed ? "text-emerald-600" : "text-rose-400"}`}>
                        {e.amount.toFixed(2).replace(".", ",")} €
                      </p>
                    </label>
                  );
                })}
              </div>
            )}
            {selectedEntries.length > 0 && (
              <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">
                  {selectedEntries.length} ausgewählt · {totalHours.toFixed(2).replace(".", ",")} h
                </span>
                <span className="text-sm font-bold text-emerald-600">
                  {totalAmount.toFixed(2).replace(".", ",")} €
                </span>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: Confirm */}
        {step === 4 && selectedChild && selectedSitter && (
          <div className="space-y-4">
            {/* Doppelte-Bestätigung-Gate: blockierender Fehler bei fehlender Freigabe */}
            {hasUnconfirmedSelected && (
              <div className="p-4 bg-rose-50 rounded-2xl border-2 border-rose-300 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-bold text-rose-900">
                      PDF kann noch nicht generiert werden
                    </p>
                    <p className="text-xs text-rose-800 mt-1 leading-relaxed">
                      {unconfirmedSelectedEntries.length} ausgewählte:r Einsatz/Einsätze sind noch nicht von beiden Seiten bestätigt.
                      Eltern <strong>und</strong> Sitter:in müssen jeden Einsatz freigeben — erst dann darf die digitale
                      Signatur ins PDF gesetzt werden (§ 39 SGB XI).
                    </p>
                    <button
                      onClick={() => setStep(3)}
                      className="text-xs font-bold text-rose-700 underline hover:text-rose-900 mt-2"
                    >
                      Zurück zu den Einsätzen →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Pre-Flight: blockierende Warnung bei fehlenden Stammdaten */}
            {!billingReadiness.ok && (
              <div className="p-4 bg-rose-50 rounded-2xl border-2 border-rose-200 space-y-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-bold text-rose-900">
                      Antrag noch nicht vollständig
                    </p>
                    <p className="text-xs text-rose-800 mt-1 leading-relaxed">
                      Diese Pflichtangaben werden von der Pflegekasse für § 39 SGB XI verlangt.
                      Ohne sie wird der Antrag mit hoher Wahrscheinlichkeit abgelehnt.
                    </p>
                  </div>
                </div>
                {(["parent", "child", "sitter"] as const).map((scope) => {
                  const items = billingReadiness.missing.filter((m) => m.scope === scope);
                  if (items.length === 0) return null;
                  const scopeLabel =
                    scope === "parent" ? "Antragsteller:in (du)"
                    : scope === "child" ? "Pflegebedürftiges Kind"
                    : `Ersatzpflegeperson (${selectedSitter.name})`;
                  const link = items[0].link;
                  return (
                    <div key={scope} className="bg-white/70 rounded-xl p-3 space-y-2">
                      <p className="text-xs font-bold text-rose-700 uppercase tracking-widest">
                        {scopeLabel}
                      </p>
                      <ul className="space-y-1">
                        {items.map((m) => (
                          <li key={m.field} className="text-xs text-rose-900 flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            {m.label}
                          </li>
                        ))}
                      </ul>
                      {scope === "sitter" ? (
                        <p className="text-xs text-rose-700 italic pt-1">
                          {selectedSitter.name} muss diese Daten im eigenen Profil ergänzen.
                          Bitte kurz Bescheid geben.
                        </p>
                      ) : (
                        <button
                          onClick={() => navigate(link)}
                          className="text-xs font-bold text-rose-700 underline hover:text-rose-900"
                        >
                          Jetzt ergänzen →
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="p-4 bg-emerald-50 rounded-2xl border-2 border-emerald-100">
              <p className="text-sm font-bold text-emerald-900 leading-relaxed">
                <strong>Kein Drucker nötig!</strong>{" "}
                {parentSigOk || sitterSigOk
                  ? <>Hinterlegte Unterschriften werden automatisch eingefügt. </>
                  : <>Die Bestätigung erfolgt digital per Audit-Trail (Zeitstempel + Hash). </>}
                Dein fertiger Antrag ist bereit für den E-Mail-Versand an die Kasse.
              </p>
            </div>

            <SignatureLegalHint variant="compact" />

            {/* Signature status — non-blocking, both paths are legally valid */}
            {(!parentSigOk || !sitterSigOk) && (
              <div className="p-3 bg-sky-50 rounded-xl border-2 border-sky-100 flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1">
                  <p className="text-xs font-bold text-sky-900">
                    Unterschrift{(!parentSigOk && !sitterSigOk) ? "en" : ""} nicht hinterlegt — Versand trotzdem möglich
                  </p>
                  <p className="text-xs text-sky-800 leading-relaxed">
                    {!parentSigOk && !sitterSigOk && (
                      <>Weder deine noch die Unterschrift von <strong>{selectedSitter.name}</strong> ist gespeichert. </>
                    )}
                    {parentSigOk && !sitterSigOk && (
                      <>Die Unterschrift von <strong>{selectedSitter.name}</strong> ist nicht gespeichert. </>
                    )}
                    {!parentSigOk && sitterSigOk && <>Deine Unterschrift ist nicht gespeichert. </>}
                    Der Antrag wird mit digitalem Bestätigungs-Vermerk (Zeitstempel + Audit-Trail) erzeugt. Das ist nach § 39 SGB XI rechtsgültig und wird von den Pflegekassen akzeptiert.
                  </p>
                  {!parentSigOk && (
                    <button
                      onClick={() => navigate("/eltern/profil")}
                      className="text-xs font-bold text-sky-700 underline hover:text-sky-900"
                    >
                      Optional: eigene Unterschrift im Profil hinterlegen →
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Dynamic Budget Warning (Modul 5) — non-blocking */}
            {(() => {
              if (!isFeatureEnabled("calculatorRules2027Approved")) return null;
              // Annual budget for VP (§ 39) — uses VP_MAX if combination unknown
              const yearlyBudget = VP_MAX_YEARLY + ENTLASTUNGSBETRAG_MONTHLY * 12;
              const projected = yearlySubmittedTotal + totalAmount;
              const remaining = yearlyBudget - yearlySubmittedTotal;
              if (projected <= yearlyBudget) return null;
              const overshoot = projected - yearlyBudget;
              return (
                <div className="p-4 bg-amber-50 rounded-2xl border-2 border-amber-200 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-1">
                    <p className="text-xs font-bold text-amber-900">
                      Achtung: Simuliertes Jahresbudget überschritten
                    </p>
                    <p className="text-xs text-amber-800 leading-relaxed">
                      Bereits eingereicht in {new Date().getFullYear()}: <strong>{yearlySubmittedTotal.toFixed(2).replace(".", ",")} €</strong>
                      <br />
                      Restbudget (§ 39 + § 45a kombiniert): <strong>{Math.max(0, remaining).toFixed(2).replace(".", ",")} €</strong>
                      <br />
                      Diese Abrechnung würde das Budget um <strong>{overshoot.toFixed(2).replace(".", ",")} €</strong> übersteigen.
                    </p>
                    <p className="text-xs text-amber-700 italic">
                      Es besteht das Risiko, dass die Pflegekasse diesen Betrag teilweise oder ganz nicht erstattet. Dies ist nur eine Simulation — die finale Entscheidung trifft deine Kasse.
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* Live-Vorschau: Sitter-Adresse exakt wie sie im PDF erscheint */}
            {(() => {
              const sStreet = composeStreetLine(
                selectedSitter.street,
                selectedSitter.house_number,
                selectedSitter.address,
              );
              const sPlzCity = composePlzCity(
                selectedSitter.postal_code || selectedSitter.plz,
                selectedSitter.city_priv || selectedSitter.city,
              );
              const oneLine = composeAddressOneLine(sStreet, sPlzCity);
              const hasAny = Boolean(sStreet || sPlzCity);
              const incomplete = !sStreet || !sPlzCity;
              return (
                <div
                  className={`p-4 rounded-2xl border-2 ${
                    incomplete
                      ? "bg-amber-50 border-amber-200"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-600 flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" /> Adresse von {selectedSitter.name} im PDF
                    </p>
                    {!incomplete && hasAny && (
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                        ✓ vollständig
                      </span>
                    )}
                  </div>
                  {hasAny ? (
                    <div className="bg-white rounded-xl p-3 font-mono text-xs text-slate-800 leading-relaxed border border-slate-200">
                      <div>{selectedSitter.name || <span className="text-slate-500">— Name —</span>}</div>
                      <div>{sStreet || <span className="text-amber-600">— Straße + Nr. fehlt —</span>}</div>
                      <div>{sPlzCity || <span className="text-amber-600">— PLZ + Ort fehlt —</span>}</div>
                    </div>
                  ) : (
                    <p className="text-xs text-amber-800">Keine Adresse hinterlegt – kann nicht ins PDF übernommen werden.</p>
                  )}
                  {oneLine && (
                    <p className="text-xs text-slate-500 mt-2">
                      Einzeilig im Anschrift-Feld: <span className="font-mono text-slate-700">„{oneLine}"</span>
                    </p>
                  )}
                  <p className="text-xs text-slate-500 mt-2 italic">
                    Bitte kurz prüfen – Tippfehler werden 1:1 ans Pflegekassen-PDF übernommen.
                  </p>
                </div>
              );
            })()}


            <div className="p-4 bg-slate-50 rounded-2xl space-y-2">
              <Row label="Kind" value={selectedChild.first_name} />
              <Row label="Sitter:in" value={selectedSitter.name} />
              <Row label="Krankenkasse" value={selectedChild.health_insurance || "—"} />
              <Row label="Einsätze" value={`${selectedEntries.length}`} />
              <Row label="Stunden gesamt" value={`${totalHours.toFixed(2).replace(".", ",")} h`} />
              <div className="pt-2 border-t border-slate-200">
                <Row label="Gesamtbetrag" value={`${totalAmount.toFixed(2).replace(".", ",")} €`} bold />
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={handlePreview}
              disabled={previewLoading || selectedEntries.length === 0 || !billingReadiness.ok || hasUnconfirmedSelected}
              className="w-full border-2 border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 rounded-2xl"
            >
              {previewLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Eye className="w-4 h-4 mr-2" />}
              PDF-Vorschau ansehen
            </Button>
            <p className="text-xs text-slate-500 text-center -mt-2">
              Zeigt den Antrag direkt hier an — noch ohne rechtsverbindliche Bestätigung.
            </p>

            {/* Verwandtschaftsverhältnis — Pflichtangabe für die Pflegekasse */}
            <div className="p-4 bg-white rounded-2xl border-2 border-slate-200 space-y-3">
              <div>
                <p className="text-sm font-bold text-slate-800">Verhältnis zur pflegebedürftigen Person</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pflichtangabe der Pflegekasse — entscheidet über die Erstattungshöhe (§ 39 SGB XI).
                </p>
              </div>
              <RadioGroup
                value={sitterIsRelated ?? ""}
                onValueChange={(v) => setSitterIsRelated(v as "no" | "yes")}
                className="space-y-2"
              >
                <div className="flex items-start gap-2 p-2 rounded-xl hover:bg-slate-50">
                  <RadioGroupItem value="no" id="rel-no" className="mt-0.5" />
                  <Label htmlFor="rel-no" className="text-sm cursor-pointer leading-snug">
                    <span className="font-bold">Nicht verwandt</span> und nicht im selben Haushalt lebend
                    <span className="block text-xs text-slate-500 font-normal">Standard für über inkludly vermittelte Sitter:innen.</span>
                  </Label>
                </div>
                <div className="flex items-start gap-2 p-2 rounded-xl hover:bg-slate-50">
                  <RadioGroupItem value="yes" id="rel-yes" className="mt-0.5" />
                  <Label htmlFor="rel-yes" className="text-sm cursor-pointer leading-snug">
                    <span className="font-bold">Verwandt</span> oder im selben Haushalt lebend
                  </Label>
                </div>
              </RadioGroup>

              {sitterIsRelated === "yes" && (
                <div className="space-y-2 pl-2 border-l-2 border-amber-200 ml-1">
                  <div>
                    <Label className="text-xs font-bold text-slate-600">Beziehung (z. B. Tante, Großmutter)</Label>
                    <Input
                      value={sitterRelationLabel}
                      onChange={(e) => setSitterRelationLabel(e.target.value)}
                      placeholder="z. B. Tante"
                      className="mt-1 rounded-xl"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-bold text-slate-600">Im selben Haushalt lebend?</Label>
                    <RadioGroup
                      value={sitterSameHousehold}
                      onValueChange={(v) => setSitterSameHousehold(v as "no" | "yes")}
                      className="flex gap-4 mt-1"
                    >
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="no" id="hh-no" />
                        <Label htmlFor="hh-no" className="text-sm cursor-pointer">Nein</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="yes" id="hh-yes" />
                        <Label htmlFor="hh-yes" className="text-sm cursor-pointer">Ja</Label>
                      </div>
                    </RadioGroup>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 5: Confirmation Gate */}
        {step === 5 && selectedChild && selectedSitter && (
          <div className="space-y-4">
            <div className="p-4 bg-amber-50 rounded-2xl border-2 border-amber-200">
              <p className="text-sm font-bold text-amber-900 mb-1 flex items-center gap-2">
                <Shield className="w-4 h-4" /> Rechtliche Bestätigung
              </p>
              <p className="text-xs text-amber-800 leading-relaxed">
                Bitte bestätige die folgenden Punkte. Erst dann kann der Antrag rechtssicher generiert werden.
              </p>
            </div>

            <div className="space-y-2">
              <label className="flex items-start gap-3 p-3 rounded-xl border-2 border-slate-100 hover:border-slate-200 cursor-pointer transition-colors">
                <Checkbox
                  checked={confirmTimes}
                  onCheckedChange={(v) => setConfirmTimes(v === true)}
                  className="mt-0.5"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  Ich bestätige, dass die <strong>geloggten Zeiten korrekt</strong> sind und die Leistungen tatsächlich erbracht wurden.
                </span>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl border-2 border-slate-100 hover:border-slate-200 cursor-pointer transition-colors">
                <Checkbox
                  checked={confirmNoLegalAdvice}
                  onCheckedChange={(v) => setConfirmNoLegalAdvice(v === true)}
                  className="mt-0.5"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  Ich verstehe, dass <strong>inkludly nur ein technisches Hilfsmittel</strong> ist und <strong>keine Rechts- oder Versicherungsberatung</strong> ersetzt.
                </span>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl border-2 border-slate-100 hover:border-slate-200 cursor-pointer transition-colors">
                <Checkbox
                  checked={confirmFraudAware}
                  onCheckedChange={(v) => setConfirmFraudAware(v === true)}
                  className="mt-0.5"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  Mir ist bewusst, dass <strong>vorsätzlich falsche Angaben</strong> den <strong>Tatbestand des Betrugs</strong> (§ 263 StGB) erfüllen können.
                </span>
              </label>
            </div>

            {!allConfirmed && (
              <p className="text-xs text-slate-500 text-center">
                Bitte alle drei Punkte bestätigen, um fortzufahren.
              </p>
            )}
          </div>
        )}

        {/* Footer buttons */}
        <div className="flex items-center justify-between pt-2 gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              if (step === 1) onOpenChange(false);
              else setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5);
            }}
            disabled={submitting}
          >
            <ArrowLeft className="w-4 h-4" />
            {step === 1 ? "Abbrechen" : "Zurück"}
          </Button>

          {step < 5 ? (
            <Button
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5)}
              disabled={
                loading ||
                (step === 1 && !selectedChildId) ||
                (step === 2 && !selectedSitterId) ||
                (step === 3 && (selectedEntries.length === 0 || hasUnconfirmedSelected)) ||
                (step === 4 && (!billingReadiness.ok || hasUnconfirmedSelected || sitterIsRelated === null || (sitterIsRelated === "yes" && !sitterRelationLabel.trim())))
              }
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Weiter
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmitClick}
              disabled={submitting || selectedEntries.length === 0 || !allConfirmed || !billingReadiness.ok || hasUnconfirmedSelected}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              PDF generieren & einreichen
            </Button>
          )}
        </div>
      </DialogContent>

      <SubmitConfirmationModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        documentType="Pflegekassen-Abrechnung"
        previewItems={
          selectedChild && selectedSitter
            ? (() => {
                const sortedDates = [...selectedEntries].map((e) => e.date).sort();
                const periodStart = sortedDates[0];
                const periodEnd = sortedDates[sortedDates.length - 1];
                const fmt = (d?: string) =>
                  d ? new Date(d).toLocaleDateString("de-DE") : "—";
                return [
                  {
                    label: "Empfänger",
                    value: selectedChild.health_insurance || KRANKENKASSEN_FALLBACK,
                  },
                  { label: "Kind", value: selectedChild.first_name },
                  { label: "Sitter:in", value: selectedSitter.name },
                  {
                    label: "Zeitraum",
                    value:
                      periodStart && periodEnd
                        ? periodStart === periodEnd
                          ? fmt(periodStart)
                          : `${fmt(periodStart)} – ${fmt(periodEnd)}`
                        : "—",
                  },
                  {
                    label: "Einsätze",
                    value: `${selectedEntries.length} · ${totalHours
                      .toFixed(2)
                      .replace(".", ",")} h`,
                  },
                  {
                    label: "Gesamtbetrag",
                    value: `${totalAmount.toFixed(2).replace(".", ",")} €`,
                    highlight: true,
                  },
                ];
              })()
            : undefined
        }
        onConfirmed={handleSubmit}
      />

      {/* PDF-Vorschau Dialog (inline iframe — adblocker/popup safe) */}
      <Dialog open={!!previewDataUrl} onOpenChange={(o) => { if (!o) closePreview(); }}>
        <DialogContent className="max-w-4xl w-[95vw] h-[90vh] p-0 gap-0 flex flex-col rounded-3xl overflow-hidden">
          <DialogHeader className="px-5 py-3 border-b-2 border-slate-100 flex-row items-center justify-between space-y-0">
            <div className="min-w-0">
              <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Eye className="w-4 h-4 text-emerald-600" /> PDF-Vorschau
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 font-bold truncate">
                Mit Wasserzeichen — nicht zur Einreichung
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={previewBlobUrl ?? previewDataUrl ?? "#"}
                download={previewFilename}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Download
              </a>
              <button
                type="button"
                onClick={closePreview}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
                aria-label="Schließen"
              >
                <X className="w-4 h-4 text-slate-600" />
              </button>
            </div>
          </DialogHeader>
          <div className="flex-1 bg-slate-100 min-h-0">
            {previewDataUrl && (
              <iframe
                src={previewDataUrl}
                title="PDF-Vorschau"
                className="w-full h-full border-0"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-xs text-slate-500 font-bold shrink-0">{label}</span>
      <span className={`text-sm text-right break-words min-w-0 ${bold ? "font-bold text-emerald-600" : "font-bold text-slate-700"}`}>
        {value}
      </span>
    </div>
  );
}
