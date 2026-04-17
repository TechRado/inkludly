import { Heart, Share2 } from "lucide-react";
import { toast } from "sonner";

const SHARE_TEXT =
  "Ich habe gerade mein Sitter-Budget mit inkludly optimiert und den Rentenantrag in 2 Min. fertig gemacht. Schau dir das mal an!";

export default function ReferralCard() {
  const onShare = async () => {
    const url = window.location.origin;
    try {
      if (navigator.share) {
        await navigator.share({ title: "inkludly", text: SHARE_TEXT, url });
        return;
      }
    } catch (err) {
      // User dismissed share dialog → silent
      if ((err as Error)?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(`${SHARE_TEXT} ${url}`);
      toast.success("Link kopiert! Jetzt einfügen & teilen 💛");
    } catch {
      toast.error("Teilen fehlgeschlagen.");
    }
  };

  return (
    <div className="p-5 bg-gradient-to-br from-rose-50 via-pink-50 to-amber-50 rounded-[2rem] border-2 border-rose-100">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center shadow-sm shrink-0">
          <Heart className="w-5 h-5 text-rose-500 fill-rose-200" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-black text-slate-800">💛 Teile inkludly</p>
          <p className="text-[11px] text-slate-600 font-medium mt-0.5 leading-relaxed">
            Hilf anderen Pflegeeltern, ihr Budget & ihre Anträge im Griff zu haben.
          </p>
          <button
            onClick={onShare}
            className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold rounded-full transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            ✨ Jetzt teilen
          </button>
        </div>
      </div>
    </div>
  );
}
