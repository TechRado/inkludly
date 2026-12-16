import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Wand2, ShieldCheck, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CARE_NEEDS_CATALOG, type CareNeedType } from "@/components/CareNeedsSelector";

export interface AiSkillSuggestionItem {
  id: string;
  care_need_type: CareNeedType;
}

interface AiSkillSuggestionsProps {
  suggestions: AiSkillSuggestionItem[];
  onAccept: (suggestionId: string) => void;
  onAcceptAll: () => void;
}

const AiSkillSuggestions = ({ suggestions, onAccept, onAcceptAll }: AiSkillSuggestionsProps) => {
  if (suggestions.length === 0) return null;

  const getLabel = (type: CareNeedType) =>
    CARE_NEEDS_CATALOG.find((c) => c.need_type === type)?.label || type;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.97 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50/90 via-white to-indigo-50/60 p-5 space-y-4 shadow-[0_0_20px_rgba(139,92,246,0.12)]"
    >
      <div className="flex items-center gap-3">
        <motion.div
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
          className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 flex items-center justify-center shadow-md shadow-violet-300/40"
        >
          <Wand2 className="w-5 h-5 text-white" />
        </motion.div>
        <div>
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            Hokus Pokus!{" "}
            <motion.span
              animate={{ rotate: [0, 15, -15, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            >
              <Sparkles className="w-4 h-4 text-violet-500" />
            </motion.span>
          </h3>
          <p className="text-xs text-slate-500">
            {suggestions.length} Kompetenz{suggestions.length !== 1 ? "en" : ""} in deinem Dokument erkannt
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <AnimatePresence mode="popLayout">
          {suggestions.map((skill, index) => (
            <motion.button
              key={skill.id}
              layout
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.25, delay: index * 0.08 }}
              onClick={() => onAccept(skill.id)}
              className="group flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-semibold
                bg-violet-100/90 text-violet-700 border border-violet-200/70
                hover:bg-violet-200 hover:border-violet-300 hover:scale-105
                transition-all duration-200 cursor-pointer
                shadow-[0_0_12px_rgba(139,92,246,0.25)]"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-violet-500" />
              {getLabel(skill.care_need_type)}
              <Check className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-violet-600" />
            </motion.button>
          ))}
        </AnimatePresence>
      </div>

      {suggestions.length > 1 && (
        <Button
          onClick={onAcceptAll}
          size="sm"
          className="w-full rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 hover:from-violet-600 hover:to-indigo-600 text-white text-xs font-bold shadow-md shadow-violet-300/30 border-0"
        >
          <Wand2 className="w-3.5 h-3.5 mr-1.5" />
          Alle {suggestions.length} übernehmen
        </Button>
      )}
    </motion.div>
  );
};

export default AiSkillSuggestions;
