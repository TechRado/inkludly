import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Wand2, ShieldCheck, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CARE_NEEDS_CATALOG, type CareNeedType } from "@/components/CareNeedsSelector";

interface AiSkillSuggestionsProps {
  suggestions: CareNeedType[];
  onAccept: (skill: CareNeedType) => void;
  onAcceptAll: () => void;
}

const AiSkillSuggestions = ({ suggestions, onAccept, onAcceptAll }: AiSkillSuggestionsProps) => {
  if (suggestions.length === 0) return null;

  const getLabel = (type: CareNeedType) =>
    CARE_NEEDS_CATALOG.find((c) => c.need_type === type)?.label || type;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50/80 via-white to-indigo-50/50 p-4 space-y-3 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 flex items-center justify-center shadow-sm">
          <Wand2 className="w-4 h-4 text-white" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            Hokus Pokus! <Sparkles className="w-3.5 h-3.5 text-violet-500" />
          </h3>
          <p className="text-[11px] text-slate-500">
            {suggestions.length} Kompetenz{suggestions.length !== 1 ? "en" : ""} in deinem Dokument erkannt
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <AnimatePresence mode="popLayout">
          {suggestions.map((skill) => (
            <motion.button
              key={skill}
              layout
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.2 }}
              onClick={() => onAccept(skill)}
              className="group flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold
                bg-violet-100/80 text-violet-700 border border-violet-200/60
                hover:bg-violet-200 hover:border-violet-300 hover:shadow-sm
                transition-all cursor-pointer
                shadow-[0_0_8px_rgba(139,92,246,0.15)]"
            >
              <ShieldCheck className="w-3 h-3 text-violet-500" />
              {getLabel(skill)}
              <Check className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-violet-600" />
            </motion.button>
          ))}
        </AnimatePresence>
      </div>

      {suggestions.length > 1 && (
        <Button
          onClick={onAcceptAll}
          variant="outline"
          size="sm"
          className="w-full rounded-xl border-violet-200 text-violet-700 hover:bg-violet-50 text-xs font-bold"
        >
          <Wand2 className="w-3.5 h-3.5 mr-1.5" />
          Alle {suggestions.length} übernehmen
        </Button>
      )}
    </motion.div>
  );
};

export default AiSkillSuggestions;
