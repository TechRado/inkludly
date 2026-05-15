import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { motion } from "framer-motion";
import { ArrowLeft, FileText, Info, CheckCircle2, Loader2, Heart, AlertTriangle, RefreshCw, Coffee, PartyPopper, Download, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { composeStreetLine } from "@/lib/addressFormat";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import AppShell from "@/components/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { generatePflegekasseLetter, downloadPDF } from "@/lib/generatePensionApplication";
import { fillV0060 } from "@/lib/fillV0060";
import DrvPortalGuide from "@/components/pension/DrvPortalGuide";
import { decryptField } from "@/lib/encryption";
import SubmitConfirmationModal, { type ConfirmationLog } from "@/components/SubmitConfirmationModal";
import { loadProfilePrivate, saveProfilePrivate } from "@/lib/privateProfile";
import { logAccess, sha256Hex } from "@/lib/auditLog";
import SignatureLegalHint from "@/components/SignatureLegalHint";

const schema = z.object({
  rvNumber: z
    .string()
    .trim()
    .regex(
      /^[0-9]{2}\s?[0-9]{6}\s?[A-Z]\s?[0-9]{3}$|^[0-9]{12}$/i,
      "RV-Nr. muss 12-stellig sein (z.B. 12 345678 A 901)",
    ),
  childId: z.string().uuid("Bitte ein Kind auswählen"),
  careStartDate: z.string().min(1, "Startdatum erforderlich"),
  worksUnder30h: z.literal(true, {
    errorMap: () => ({ message: "Bestätigung erforderlich" }),
  }),
});

interface Child {
  id: string;
  first_name: string;
  insurance_number: string | null;
  health_insurance: string | null;
  care_level: number | null;
}

const RENTEN_TABLE = [
  { pg: 2, gehalt: "748 €", beitrag: "139 €", rente: "7 €" },
  { pg: 3, gehalt: "1.495 €", beitrag: "278 €", rente: "14 €" },
  { pg: 4, gehalt: "2.615 €", beitrag: "487 €", rente: "24 €" },
  { pg: 5, gehalt: "3.955 €", beitrag: "736 €", rente: "37 €" },
];

const PensionApplicationView = () => {
  const navigate = useNavigate();
  const { user, profile, loading } = useAuth();
  const [children, setChildren] = useState<Child[]>([]);
  const [childId, setChildId] = useState("");
  const [rvNumber, setRvNumber] = useState("");
  const [careStartDate, setCareStartDate] = useState("");
  const [worksUnder30h, setWorksUnder30h] = useState(false);
  const [street, setStreet] = useState("");
  const [houseNumber, setHouseNumber] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [city, setCity] = useState("");
  const [generating, setGenerating] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [exportError, setExportError] = useState<{ stage: string; message: string } | null>(null);
  const [lastConfirmation, setLastConfirmation] = useState<ConfirmationLog | null>(null);
  type ProgressStage = "loading-data" | "filling-v0060" | "writing-letter" | "uploading" | null;
  const [progressStage, setProgressStage] = useState<ProgressStage>(null);
  const [successData, setSuccessData] = useState<{
    childName: string;
    pg: number | null;
    rentePerYear: string | null;
    v0060Blob: Blob;
    letterBlob: Blob;
    archiveFolder: string | null;
  } | null>(null);
  const [archiveLoading, setArchiveLoading] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate("/auth");
  }, [loading, user, navigate]);

  useEffect(() => {
    if (profile) {
      setWorksUnder30h(profile.works_under_30h ?? false);
      setPostalCode(profile.postal_code ?? "");
      setCity(profile.city ?? "");
    }
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    loadProfilePrivate(user.id)
      .then((priv) => {
        setRvNumber(priv.rv_number ?? "");
        setCareStartDate(priv.care_start_date ?? "");
        setStreet(priv.street ?? "");
        setHouseNumber(priv.house_number ?? "");
      })
      .catch((err) => {
        console.error("[PensionApplication] loadProfilePrivate failed", err);
        toast.error("Deine gespeicherten Daten konnten nicht geladen werden.", {
          description: err?.message ?? "Bitte Felder manuell ausfüllen oder Seite neu laden.",
        });
      });
  }, [user]);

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

    setLastConfirmation(log);
    setExportError(null);
    setGenerating(true);
    setProgressStage("loading-data");
    setSuccessData(null);
    try {
      const { error: upErr } = await supabase
        .from("profiles")
        .update({
          works_under_30h: worksUnder30h,
          postal_code: postalCode.trim(),
          city: city.trim(),
        })
        .eq("user_id", user.id);

      if (upErr) {
        console.error("[PensionApplication] profiles update failed", upErr);
        setExportError({
          stage: "Profil aktualisieren",
          message: upErr.message ?? "Bitte später erneut versuchen.",
        });
        return;
      }

      try {
        await saveProfilePrivate(user.id, profile.id, {
          rv_number: rvNumber.trim(),
          street: street.trim(),
          house_number: houseNumber.trim(),
          care_start_date: careStartDate,
          pension_application_generated_at: new Date().toISOString(),
        });
      } catch (privErr: any) {
        console.error("[PensionApplication] saveProfilePrivate failed", privErr);
        setExportError({
          stage: "Private Profildaten speichern",
          message: privErr?.message ?? "RV-Nummer & Adresse wurden nicht gesichert.",
        });
        return;
      }

      const [decInsNr, decHealthIns] = await Promise.all([
        child.insurance_number ? decryptField(child.insurance_number, user.id) : Promise.resolve(""),
        child.health_insurance ? decryptField(child.health_insurance, user.id) : Promise.resolve(""),
      ]);

      const composedStreet = composeStreetLine(street, houseNumber);
      const confirmation = {
        fullName: log.fullName,
        confirmedAt: new Date(log.confirmedAt),
        logId: log.id,
      };

      // 1) Offizielles V0060 (vorausgefüllt)
      setProgressStage("filling-v0060");
      let v0060Blob: Blob;
      try {
        v0060Blob = await fillV0060({
          parentFullName: profile.full_name || "",
          street,
          houseNumber,
          postalCode: postalCode.trim(),
          city: city.trim(),
          rvNumber: rvNumber.trim(),
          careStartDate,
          confirmation,
        });
      } catch (fillErr: any) {
        console.error("[PensionApplication] fillV0060 failed", fillErr);
        setExportError({
          stage: "Offizielles V0060 vorbereiten",
          message: fillErr?.message ?? "Das DRV-Formular konnte nicht geladen werden.",
        });
        return;
      }

      // 2) Anschreiben Pflegekasse
      setProgressStage("writing-letter");
      let letterBlob: Blob;
      try {
        letterBlob = await generatePflegekasseLetter({
          parentName: profile.full_name || "—",
          parentAddress: composedStreet,
          parentCity: city.trim(),
          parentPostalCode: postalCode.trim(),
          childName: child.first_name,
          childInsuranceNumber: decInsNr || "",
          careStartDate,
          healthInsurance: decHealthIns || "",
          confirmation,
        });
      } catch (letterErr: any) {
        console.error("[PensionApplication] letter failed", letterErr);
        setExportError({
          stage: "Anschreiben erzeugen",
          message: letterErr?.message ?? "Das Anschreiben konnte nicht erstellt werden.",
        });
        return;
      }

      // 3) Beide PDFs ins Archiv (best-effort)
      setProgressStage("uploading");
      const folder = `${user.id}/confirmations/${log.id}`;
      const uploads = await Promise.all([
        supabase.storage
          .from("billing-pdfs")
          .upload(`${folder}/V0060.pdf`, v0060Blob, {
            contentType: "application/pdf",
            upsert: true,
          }),
        supabase.storage
          .from("billing-pdfs")
          .upload(`${folder}/Anschreiben-Pflegekasse.pdf`, letterBlob, {
            contentType: "application/pdf",
            upsert: true,
          }),
      ]);
      const allUploaded = uploads.every((u) => !u.error);
      if (allUploaded) {
        await supabase
          .from("confirmation_logs")
          .update({ pdf_file_path: folder } as any)
          .eq("id", log.id);
      } else {
        uploads.forEach((u, i) => {
          if (u.error)
            console.warn(
              `[PensionApplication] Upload ${i === 0 ? "V0060" : "Anschreiben"} fehlgeschlagen`,
              u.error,
            );
        });
      }

      // DSGVO Art. 5 Abs. 2 — kryptographischer Fingerabdruck beider PDFs
      const [v0060Hash, letterHash] = await Promise.all([
        sha256Hex(v0060Blob),
        sha256Hex(letterBlob),
      ]);
      logAccess("export", "billing_pdf", log.id, {
        documentType: "drv_v0060_pension_application",
        v0060: { bytes: v0060Blob.size, pdfHash: v0060Hash },
        letter: { bytes: letterBlob.size, pdfHash: letterHash },
        archiveFolder: allUploaded ? folder : null,
        signatureMode: "requires_handwritten_or_drv_portal",
      });

      // 4) Lokaler Download — V0060 zuerst, kurz warten, dann Anschreiben
      downloadPDF(v0060Blob, `V0060-DRV-${child.first_name}.pdf`);
      setTimeout(
        () => downloadPDF(letterBlob, `Anschreiben-Pflegekasse-${child.first_name}.pdf`),
        400,
      );

      const pgRow = child.care_level
        ? RENTEN_TABLE.find((r) => r.pg === child.care_level)
        : undefined;

      setExportError(null);
      setLastConfirmation(null);
      setProgressStage(null);
      setSuccessData({
        childName: child.first_name,
        pg: child.care_level ?? null,
        rentePerYear: pgRow?.rente ?? null,
        v0060Blob,
        letterBlob,
        archiveFolder: allUploaded ? folder : null,
      });
    } catch (e: any) {
      console.error("[PensionApplication] PDF-Erstellung fehlgeschlagen", e);
      setExportError({
        stage: "PDF erstellen",
        message: e?.message ?? "Unbekannter Fehler beim Erzeugen des PDFs.",
      });
    } finally {
      setGenerating(false);
      setProgressStage(null);
    }
  };

  const handleRetryExport = () => {
    if (!lastConfirmation) {
      // Fall back to re-opening the confirmation modal
      setExportError(null);
      setConfirmOpen(true);
      return;
    }
    handleConfirmed(lastConfirmation);
  };

  const openArchivePdf = async (path: string) => {
    setArchiveLoading(path);
    try {
      const { data, error } = await supabase.storage
        .from("billing-pdfs")
        .createSignedUrl(path, 60);
      if (error || !data?.signedUrl) throw error ?? new Error("no signed url");
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (e) {
      console.error("[PensionApplication] archive download failed", e);
      toast.error("Archiv-PDF konnte nicht geladen werden.", {
        description: "Bitte versuche es kurz später erneut.",
      });
    } finally {
      setArchiveLoading(null);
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

  // Pflegegrad des ausgewählten Kindes für Tabellen-Highlight
  const selectedChild = children.find((c) => c.id === childId);
  const selectedPg = selectedChild?.care_level ?? null;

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

          {/* ── HEADER ── */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-6 rounded-[2rem] bg-gradient-to-br from-emerald-100 
            via-sky-50 to-emerald-50 border-2 border-emerald-200 mb-5"
          >
            <div className="flex items-center gap-2 mb-2">
              <Heart className="w-5 h-5 text-rose-500" />
              <p className="text-[10px] font-black uppercase text-emerald-700 tracking-widest">
                Rentenantrag · § 44 SGB XI
              </p>
            </div>

            <h1 className="text-2xl font-black text-slate-800 leading-tight">
              Pflegen ist Arbeit. Der Staat zahlt dafür <span className="text-emerald-600">deine Rente</span> mit.
            </h1>

            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              Weil du pflegst, behandelt dich der Staat wie eine Berufstätige — und zahlt <strong>Rentenbeiträge</strong> für
              dich ein. Kostenlos. Lebenslang wirksam. Du musst es nur einmal beantragen — und ja, dafür braucht es
              ein Formular. Behörde halt.
            </p>

            {/* Renten-Tabelle */}
            <div className="mt-4 space-y-2">
              <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">
                So viel mehr Rente — pro Jahr Pflege
              </p>
              {RENTEN_TABLE.map((row) => {
                const isSelected = selectedPg === row.pg;
                return (
                  <div
                    key={row.pg}
                    className={`flex items-center justify-between px-4 py-2.5 
                    rounded-xl border transition-all ${
                      isSelected ? "bg-emerald-50 border-emerald-400 shadow-sm" : "bg-white/70 border-emerald-100"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />}
                      <span className={`text-xs font-black ${isSelected ? "text-emerald-700" : "text-slate-500"}`}>
                        Pflegegrad {row.pg}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400">Als-ob-Gehalt: {row.gehalt} / Monat</p>
                      <p className={`text-xs font-black ${isSelected ? "text-emerald-700" : "text-slate-600"}`}>
                        +{row.rente} Rente · pro Pflegejahr
                      </p>
                    </div>
                  </div>
                );
              })}
              <p className="text-[10px] text-slate-400 leading-snug pt-1">
                Beispiel: PG 3 × 10 Jahre Pflege = lebenslang <strong className="text-slate-600">+140 €/Monat</strong> Rente.
                Quelle: BMG 2026 · Finale Berechnung durch die DRV.
              </p>
            </div>

            {/* Einreichungs-Hinweis (kompakt) */}
            <div className="mt-4 flex items-start gap-2">
              <span className="text-base shrink-0">📬</span>
              <p className="text-[11px] text-slate-500 leading-snug">
                inkludly füllt das amtliche <strong>DRV-Formular V0060</strong> mit deinen Daten vor — du musst nur
                unterschreiben und einreichen. Online über das DRV-Portal oder per Post. (E-Mail geht leider nicht
                — Behörde halt.) Schritt-für-Schritt-Leitfaden findest du unten ↓
              </p>
            </div>

            {alreadyGenerated && (
              <div
                className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 
              bg-white rounded-full text-xs font-black text-emerald-700"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Bereits erstellt — du kannst neu generieren
              </div>
            )}
          </motion.div>

          {/* ── PROGRESS-OVERLAY (Bürokratie-Überwindung) ── */}
          {generating && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 p-5 rounded-[2rem] bg-sky-50 border-2 border-sky-200"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center shrink-0">
                  <Loader2 className="w-5 h-5 text-sky-600 animate-spin" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-black text-sky-900 leading-tight">
                    ⚙️ Bürokratie-Überwindung läuft…
                  </p>
                  <p className="text-[11px] text-sky-700 mt-0.5">
                    Das spart dir ~30 Min Tipperei.
                  </p>
                </div>
              </div>

              <ul className="space-y-1.5 bg-white/70 rounded-2xl p-3">
                {[
                  { key: "loading-data", label: "Daten laden & prüfen" },
                  { key: "filling-v0060", label: "V0060 vorausfüllen" },
                  { key: "writing-letter", label: "Anschreiben Pflegekasse erstellen" },
                  { key: "uploading", label: "Sicher im Archiv ablegen" },
                ].map((step, idx, arr) => {
                  const stages = arr.map((s) => s.key);
                  const currentIdx = progressStage ? stages.indexOf(progressStage) : -1;
                  const isDone = currentIdx > idx;
                  const isCurrent = currentIdx === idx;
                  return (
                    <li key={step.key} className="flex items-center gap-2 text-xs">
                      {isDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : isCurrent ? (
                        <Loader2 className="w-3.5 h-3.5 text-sky-600 animate-spin shrink-0" />
                      ) : (
                        <span className="w-3.5 h-3.5 rounded-full border-2 border-slate-200 shrink-0" />
                      )}
                      <span
                        className={
                          isDone
                            ? "text-slate-400 line-through"
                            : isCurrent
                              ? "text-sky-800 font-black"
                              : "text-slate-400"
                        }
                      >
                        {step.label}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <p className="text-[11px] text-sky-700 mt-3 flex items-center gap-1.5">
                <Coffee className="w-3.5 h-3.5" /> Hol dir kurz einen Kaffee — gleich fertig.
              </p>
            </motion.div>
          )}

          {/* ── SUCCESS-OVERLAY ── */}
          {successData && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mb-5 p-6 rounded-[2rem] bg-gradient-to-br from-emerald-100
                via-amber-50 to-emerald-50 border-2 border-emerald-300 shadow-lg shadow-emerald-100"
              role="status"
              aria-live="polite"
            >
              <motion.div
                initial={{ scale: 0.5, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 200, damping: 12 }}
                className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center mb-3"
              >
                <PartyPopper className="w-7 h-7 text-emerald-600" />
              </motion.div>

              <h2 className="text-xl font-black text-emerald-900 leading-tight">
                Geschafft! Deine Formulare sind bereit. 🎉
              </h2>
              <p className="text-sm text-emerald-800 mt-2 leading-snug">
                V0060 für die DRV + Anschreiben für deine Pflegekasse — beide automatisch heruntergeladen
                und im Archiv gespeichert.
              </p>

              {successData.pg && successData.rentePerYear && (
                <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 bg-white/80 rounded-full">
                  <span className="text-base">💰</span>
                  <p className="text-xs font-black text-emerald-800">
                    PG {successData.pg} · 1 Pflegejahr = +{successData.rentePerYear}/Monat lebenslange Rente
                  </p>
                </div>
              )}

              {/* Archiv-Übersicht */}
              <div className="mt-5 rounded-2xl bg-white border-2 border-emerald-100 p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[10px] font-black uppercase text-emerald-700 tracking-widest">
                    📁 Im Archiv gespeichert
                  </p>
                  {successData.archiveFolder ? (
                    <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                      ✓ Synchronisiert
                    </span>
                  ) : (
                    <span className="text-[10px] font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                      Nur lokaler Download
                    </span>
                  )}
                </div>

                <ul className="space-y-2">
                  {[
                    {
                      key: "v0060",
                      label: "V0060 (DRV-Formular, vorausgefüllt)",
                      filename: "V0060.pdf",
                      blob: successData.v0060Blob,
                      localName: `V0060-DRV-${successData.childName}.pdf`,
                    },
                    {
                      key: "letter",
                      label: "Anschreiben Pflegekasse",
                      filename: "Anschreiben-Pflegekasse.pdf",
                      blob: successData.letterBlob,
                      localName: `Anschreiben-Pflegekasse-${successData.childName}.pdf`,
                    },
                  ].map((item) => {
                    const archivePath = successData.archiveFolder
                      ? `${successData.archiveFolder}/${item.filename}`
                      : null;
                    const isLoading = archivePath !== null && archiveLoading === archivePath;
                    return (
                      <li
                        key={item.key}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-emerald-50/40 border border-emerald-100"
                      >
                        <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-black text-slate-800 truncate">
                            {item.label}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">{item.filename}</p>
                        </div>
                        {archivePath ? (
                          <button
                            type="button"
                            onClick={() => openArchivePdf(archivePath)}
                            disabled={isLoading}
                            aria-label={`${item.label} aus Archiv öffnen`}
                            className="w-9 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 flex items-center justify-center shrink-0 transition-colors"
                          >
                            {isLoading ? (
                              <Loader2 className="w-4 h-4 text-white animate-spin" />
                            ) : (
                              <Download className="w-4 h-4 text-white" />
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => downloadPDF(item.blob, item.localName)}
                            aria-label={`${item.label} lokal speichern`}
                            className="w-9 h-9 rounded-xl bg-amber-500 hover:bg-amber-600 flex items-center justify-center shrink-0 transition-colors"
                          >
                            <Download className="w-4 h-4 text-white" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>

                <p className="text-[10px] text-slate-500 leading-snug mt-3">
                  {successData.archiveFolder ? (
                    <>
                      Beide PDFs liegen sicher in deinem inkludly-Archiv. Du kannst sie hier oder
                      jederzeit aus dem Abrechnungs-Verlauf erneut öffnen.
                    </>
                  ) : (
                    <>
                      Upload ins Archiv ist fehlgeschlagen — die Dokumente wurden trotzdem lokal
                      heruntergeladen. Bitte sichere sie selbst, oder generiere sie später erneut.
                    </>
                  )}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    document
                      .getElementById("drv-portal-guide")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className="h-11 rounded-xl font-black text-xs bg-white"
                >
                  Online einreichen ↓
                </Button>
                <Button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  className="h-11 rounded-xl font-black text-xs bg-emerald-600 hover:bg-emerald-700"
                >
                  Zum Dashboard
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </div>

              <div className="mt-3">
                <SignatureLegalHint variant="full" />
              </div>

              <p className="text-[11px] text-emerald-700/80 mt-4 leading-snug">
                💡 Ja, der Papierkram ist nervig. Aber das hier ist <strong>echte zusätzliche Rente</strong> —
                jeden Monat, lebenslang. Genau dafür war's das wert.
              </p>
            </motion.div>
          )}

          {/* ── FORMULAR ── */}
          <div className="bg-white rounded-[2rem] border-2 border-slate-100 p-5 space-y-5">
            {/* Kind */}
            <div>
              <Label htmlFor="child" className="text-sm font-black text-slate-700">
                Für welches Kind?
              </Label>
              {children.length === 0 ? (
                <div
                  className="mt-2 p-4 rounded-xl bg-amber-50 border 
                border-amber-200 text-xs text-amber-800"
                >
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
                        {c.first_name}
                        {c.care_level ? ` · PG ${c.care_level}` : ""}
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
                    12-stellig, findest du auf deinem Sozialversicherungsausweis oder Renten-Bescheid (z.B. 12 345678 A
                    901).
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

            {/* Adresse */}
            <div className="space-y-3">
              <div>
                <Label className="text-sm font-black text-slate-700">
                  Deine Postanschrift
                </Label>
                <p className="text-[11px] text-slate-500 mb-2">
                  Wird im Anschreiben an die Pflegekasse als Absender genutzt.
                </p>
              </div>
              <div className="grid grid-cols-[1fr_100px] gap-2">
                <Input
                  placeholder="Straße"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  className="rounded-2xl h-12"
                />
                <Input
                  placeholder="Nr."
                  value={houseNumber}
                  onChange={(e) => setHouseNumber(e.target.value)}
                  className="rounded-2xl h-12"
                />
              </div>
              <div className="grid grid-cols-[100px_1fr] gap-2">
                <Input
                  placeholder="PLZ"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  inputMode="numeric"
                  maxLength={5}
                  className="rounded-2xl h-12"
                />
                <Input
                  placeholder="Ort"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="rounded-2xl h-12"
                />
              </div>
            </div>

            {/* Startdatum */}
            <div>
              <Label htmlFor="start" className="text-sm font-black text-slate-700">
                Seit wann pflegst du?
              </Label>
              <p className="text-[11px] text-slate-500 mb-2">
                Meist das Datum der Pflegegrad-Zuerkennung — steht im Bescheid.
              </p>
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
            <div
              className="flex items-start gap-3 p-4 rounded-2xl 
            bg-emerald-50/50 border border-emerald-100"
            >
              <Checkbox
                id="under30"
                checked={worksUnder30h}
                onCheckedChange={(c) => setWorksUnder30h(c === true)}
                className="mt-0.5"
              />
              <Label htmlFor="under30" className="text-sm text-slate-700 leading-relaxed cursor-pointer">
                Ich arbeite <strong>weniger als 30 Stunden pro Woche</strong> und pflege mindestens 10 Stunden pro
                Woche.
              </Label>
            </div>
            {errors.worksUnder30h && <p className="text-xs text-red-600 -mt-3">{errors.worksUnder30h}</p>}

            {/* Inline-Fehler mit Retry */}
            {exportError && (
              <div
                role="alert"
                className="rounded-2xl border-2 border-red-200 bg-red-50 p-4 space-y-3"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-black text-red-800">
                      Hmm, das Formular hat sich gewehrt.
                    </p>
                    <p className="text-xs text-red-700">
                      <span className="font-bold">Schritt:</span> {exportError.stage}
                    </p>
                    <p className="text-xs text-red-700 break-words">
                      <span className="font-bold">Grund:</span> {exportError.message}
                    </p>
                    <p className="text-[11px] text-red-600/80 pt-1">
                      Bürokratie hat diese Runde gewonnen — aber nur diese. Deine Eingaben sind nicht verloren, probier's nochmal:
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={handleRetryExport}
                    disabled={generating}
                    className="flex-1 h-11 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Versuche erneut…
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Erneut versuchen
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setExportError(null)}
                    disabled={generating}
                    className="h-11 rounded-xl"
                  >
                    Schließen
                  </Button>
                </div>
              </div>
            )}

            <Button
              onClick={handleClickGenerate}
              disabled={generating || children.length === 0}
              className="w-full h-14 rounded-2xl font-black text-base 
              bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-200"
            >
              {generating ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Bürokratie-Überwindung läuft…
                </>
              ) : (
                <>
                  <FileText className="w-5 h-5 mr-2" />
                  Formulare jetzt vorausfüllen
                </>
              )}
            </Button>

            <p className="text-[11px] text-center text-slate-400">
              Du bekommst zwei PDFs: <strong>V0060</strong> für die DRV und ein <strong>Anschreiben</strong> für deine Pflegekasse.
              Beide bleiben editierbar — kurz prüfen, fertig.
            </p>
          </div>

          {/* DRV-Online-Portal Leitfaden */}
          <div id="drv-portal-guide">
            <DrvPortalGuide defaultOpen={alreadyGenerated || !!successData} highlight={alreadyGenerated || !!successData} />
          </div>
        </div>
      </TooltipProvider>

      <SubmitConfirmationModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        documentType="V0060"
        previewItems={(() => {
          const child = children.find((c) => c.id === childId);
          const pgRow = child?.care_level
            ? RENTEN_TABLE.find((r) => r.pg === child.care_level)
            : undefined;
          return [
            { label: "Empfänger", value: "Deutsche Rentenversicherung" },
            { label: "Antragsteller:in", value: profile?.full_name?.trim() || "—" },
            { label: "RV-Nummer", value: rvNumber.trim() || "—" },
            { label: "Kind", value: child?.first_name || "—" },
            {
              label: "Pflegegrad",
              value: child?.care_level ? `PG ${child.care_level}` : "—",
            },
            {
              label: "Pflege seit",
              value: careStartDate
                ? new Date(careStartDate).toLocaleDateString("de-DE")
                : "—",
            },
            ...(pgRow
              ? [{ label: "Rente / Jahr", value: `+${pgRow.rente}`, highlight: true }]
              : []),
          ];
        })()}
        onConfirmed={handleConfirmed}
      />
    </AppShell>
  );
};

export default PensionApplicationView;
