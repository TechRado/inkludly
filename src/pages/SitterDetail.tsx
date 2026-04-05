import { MapPin, Languages, CheckCircle2, PawPrint, CigaretteOff, ShieldCheck, Clock, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import TrustScore from "@/components/TrustScore";

const SitterDetail = () => {
  // Morgen ersetzen wir diese Dummys durch echte Supabase-Daten
  const sitter = {
    name: "Sarah Müller",
    city: "Solingen",
    rate: 22,
    bio: "Ich bin HEP-Studentin und habe jahrelange Erfahrung in der Begleitung von Kindern mit Autismus. Mir ist eine strukturierte und liebevolle Betreuung wichtig.",
    languages: ["Deutsch", "Englisch", "Gebärdensprache"],
    isVerified: true,
    isPetFriendly: true,
    isNonSmoker: true,
    experience: 4,
    trustScore: 85,
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header Bereich */}
      <div className="h-64 bg-slate-100 relative">
        <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 md:left-24 md:translate-x-0">
          <div className="w-32 h-32 rounded-[2.5rem] overflow-hidden border-4 border-white shadow-xl ring-1 ring-slate-100">
            <img src="/placeholder-avatar.png" className="w-full h-full object-cover" />
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 pt-20 pb-20 max-w-6xl">
        <div className="grid md:grid-cols-3 gap-12">
          {/* Linke Seite: Content */}
          <div className="md:col-span-2 space-y-10">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-4xl font-black text-slate-800 tracking-tight">{sitter.name}</h1>
                {sitter.isVerified && <ShieldCheck className="w-8 h-8 text-sky-500" />}
              </div>
              <p className="text-slate-400 font-bold flex items-center gap-2">
                <MapPin className="w-4 h-4 text-rose-400" /> {sitter.city} • Fachkraft in Ausbildung
              </p>
            </div>

            <div className="space-y-4">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Clock className="w-5 h-5 text-sky-500" /> Über mich
              </h2>
              <p className="text-slate-600 leading-relaxed text-lg italic">"{sitter.bio}"</p>
            </div>

            {/* Sprachen & Hard Facts */}
            <div className="grid sm:grid-cols-2 gap-6 p-8 bg-slate-50 rounded-[2rem] border border-slate-100">
              <div className="space-y-3">
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Sprachen</p>
                <div className="flex flex-wrap gap-2">
                  {sitter.languages.map((lang) => (
                    <Badge key={lang} className="bg-white text-slate-700 shadow-sm border-none rounded-lg">
                      {lang}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Besonderes</p>
                <div className="flex flex-wrap gap-2">
                  {sitter.isPetFriendly && (
                    <Badge className="bg-emerald-100 text-emerald-700 border-none rounded-lg">
                      <PawPrint className="w-3 h-3 mr-1" /> Tierlieb
                    </Badge>
                  )}
                  {sitter.isNonSmoker && (
                    <Badge className="bg-orange-100 text-orange-700 border-none rounded-lg">
                      <CigaretteOff className="w-3 h-3 mr-1" /> Nichtraucher
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {/* Kalender-Vorschau */}
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-500" /> Verfügbarkeit diese Woche
              </h2>
              <div className="p-10 border-2 border-dashed border-slate-100 rounded-[2rem] text-center">
                <p className="text-slate-400 font-medium">Hier erscheint morgen das Wochen-Grid...</p>
              </div>
            </div>
          </div>

          {/* Rechte Seite: Sticky Booking Box */}
          <div className="relative">
            <div className="sticky top-24 bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-[0_20px_50px_rgb(0,0,0,0.05)] space-y-6">
              <div className="flex items-center justify-between border-b border-slate-50 pb-6">
                <div>
                  <p className="text-3xl font-black text-slate-800">{sitter.rate}€</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">pro Stunde</p>
                </div>
                <TrustScore score={sitter.trustScore} size="md" />
              </div>

              <div className="space-y-4">
                <Button className="w-full py-8 text-lg rounded-2xl bg-slate-900 hover:bg-rose-500 text-white font-bold shadow-lg shadow-slate-200 transition-all">
                  Jetzt anfragen
                </Button>
                <p className="text-[11px] text-slate-400 text-center font-medium">
                  Anfrage ist für dich kostenlos & unverbindlich.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SitterDetail;
