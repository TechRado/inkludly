import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Bell,
  CalendarCheck,
  Clock,
  Euro,
  CheckCircle2,
  XCircle,
  Sparkles,
  Upload,
  ArrowRight,
  User as UserIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import TrustScore from "@/components/TrustScore";
import Navbar from "@/components/Navbar";

interface SitterDashboardViewProps {
  fullName: string;
}

const DUMMY_NOTIFICATIONS = [
  { id: 1, text: "Neue Anfrage von Familie Müller", time: "vor 2 Std.", unread: true },
  { id: 2, text: "Bewertung erhalten: ⭐⭐⭐⭐⭐", time: "vor 1 Tag", unread: true },
  { id: 3, text: "Dein Dokument wurde geprüft", time: "vor 3 Tagen", unread: false },
];

const DUMMY_REQUESTS = [
  { id: "1", family: "Familie Schneider", child: "Lina (6)", date: "Mo, 14.04.", time: "14:00 – 17:00", status: "pending" as const },
  { id: "2", family: "Familie Weber", child: "Tom (4)", date: "Mi, 16.04.", time: "09:00 – 12:00", status: "pending" as const },
];

const SitterDashboardView = ({ fullName }: SitterDashboardViewProps) => {
  const firstName = fullName?.split(" ")[0] || "dort";
  const unreadCount = DUMMY_NOTIFICATIONS.filter((n) => n.unread).length;
  const [requests, setRequests] = useState(DUMMY_REQUESTS);

  const handleAction = (id: string, action: "accept" | "reject") => {
    setRequests((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div className="min-h-screen bg-slate-50/30">
      <Navbar />
      <div className="container mx-auto px-4 pt-24 pb-20 max-w-3xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-10"
        >
          <div>
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-slate-800">
              Hallo {firstName}! 👋
            </h1>
            <p className="text-slate-500 text-[15px] mt-1">Schön, dass du da bist.</p>
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <button className="relative p-3 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md transition-all active:scale-95">
                <Bell className="w-6 h-6 text-slate-600" strokeWidth={1.5} />
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2 w-3 h-3 bg-rose-500 rounded-full animate-pulse ring-2 ring-white" />
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-80 rounded-2xl shadow-xl border-slate-100 p-0" align="end">
              <div className="p-4 border-b border-slate-50">
                <h3 className="font-bold text-slate-800">Benachrichtigungen</h3>
              </div>
              <div className="max-h-[300px] overflow-y-auto">
                {DUMMY_NOTIFICATIONS.map((n) => (
                  <div
                    key={n.id}
                    className={`px-4 py-3 border-b border-slate-50 last:border-0 ${n.unread ? "bg-sky-50/40" : ""}`}
                  >
                    <p className="text-[14px] font-semibold text-slate-700">{n.text}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{n.time}</p>
                  </div>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </motion.div>

        {/* Grid */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Nächster Einsatz */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.05 }}
            className="md:col-span-2"
          >
            <div className="rounded-[2rem] bg-gradient-to-br from-rose-500 to-amber-400 p-7 text-white shadow-lg relative overflow-hidden">
              <div className="absolute -top-16 -right-16 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-3 text-white/80 text-[12px] font-bold uppercase tracking-widest">
                  <CalendarCheck className="w-4 h-4" /> Nächster Einsatz
                </div>
                <h2 className="text-2xl font-extrabold mb-1">Montag, 14. April</h2>
                <p className="text-white/80 text-[15px]">14:00 – 17:00 Uhr · Familie Schneider · Lina (6)</p>
                <Link to="/termine">
                  <Button
                    variant="secondary"
                    className="mt-5 rounded-2xl font-bold bg-white/20 hover:bg-white/30 text-white border-0 backdrop-blur-sm"
                  >
                    Alle Termine <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </div>
            </div>
          </motion.div>

          {/* Action Center */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="rounded-[2rem] bg-white border border-slate-100 shadow-sm p-6 h-full">
              <div className="flex items-center gap-2 mb-5 text-slate-400 text-[12px] font-bold uppercase tracking-widest">
                <Sparkles className="w-4 h-4" /> Offene Anfragen
              </div>
              {requests.length === 0 ? (
                <p className="text-slate-400 text-[14px] text-center py-6">Keine offenen Anfragen 🎉</p>
              ) : (
                <div className="space-y-4">
                  {requests.map((req) => (
                    <div key={req.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="font-bold text-slate-800 text-[15px]">{req.family}</p>
                      <p className="text-[13px] text-slate-500">
                        {req.child} · {req.date} · {req.time}
                      </p>
                      <div className="flex gap-2 mt-3">
                        <Button
                          size="sm"
                          className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold flex-1"
                          onClick={() => handleAction(req.id, "accept")}
                        >
                          <CheckCircle2 className="w-4 h-4 mr-1" /> Zusagen
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-xl font-bold flex-1 border-slate-200"
                          onClick={() => handleAction(req.id, "reject")}
                        >
                          <XCircle className="w-4 h-4 mr-1" /> Ablehnen
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <div className="rounded-[2rem] bg-white border border-slate-100 shadow-sm p-6 h-full">
              <div className="flex items-center gap-2 mb-5 text-slate-400 text-[12px] font-bold uppercase tracking-widest">
                <Euro className="w-4 h-4" /> Diesen Monat
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-emerald-50 rounded-2xl p-4 text-center">
                  <p className="text-3xl font-extrabold text-emerald-600">240€</p>
                  <p className="text-[12px] font-bold text-emerald-500 mt-1">Verdienst</p>
                </div>
                <div className="bg-sky-50 rounded-2xl p-4 text-center">
                  <p className="text-3xl font-extrabold text-sky-600">18h</p>
                  <p className="text-[12px] font-bold text-sky-500 mt-1">Stunden</p>
                </div>
              </div>
              <div className="mt-4 p-3 bg-slate-50 rounded-xl flex items-center gap-2 text-[13px] text-slate-500">
                <Clock className="w-4 h-4 text-slate-400" />
                <span>Nächste Auszahlung: <span className="font-bold text-slate-700">01.05.</span></span>
              </div>
            </div>
          </motion.div>

          {/* Trust-Score Widget */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="md:col-span-2"
          >
            <div className="rounded-[2rem] bg-white border border-slate-100 shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <TrustScore score={65} size="md" />
                  <div>
                    <h3 className="font-extrabold text-slate-800 text-lg">Trust-Score</h3>
                    <p className="text-[13px] text-slate-500">
                      Lade Dokumente hoch, um deinen Score zu verbessern.
                    </p>
                  </div>
                </div>
                <Link to="/sitter/profil">
                  <Button
                    variant="outline"
                    className="rounded-2xl font-bold border-slate-200 text-slate-600"
                  >
                    <Upload className="w-4 h-4 mr-1.5" /> Hochladen
                  </Button>
                </Link>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Profile link */}
        <div className="text-center mt-10">
          <Link
            to="/sitter/profil"
            className="text-xs font-bold text-slate-400 hover:text-slate-600 flex items-center justify-center gap-1 transition-colors"
          >
            Profil bearbeiten <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default SitterDashboardView;
