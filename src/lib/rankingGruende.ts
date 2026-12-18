import { CARE_NEED_LABELS } from "@/lib/careNeedLabels";

/**
 * #78: Auf der Sitter-Karte stehen Gründe statt Zahlen. Die Reihenfolge rechnet
 * nur der Server (get_matching_sitters, sitter_ranking_points). Hier wird nichts
 * gewichtet, nur die eingesehene Praxis mit einem Bedarf des Kindes benannt.
 */
export interface PraxisZeile {
  care_need: string | null;
  praxis_jahre: number | null;
}

export function praxisGrund(zeilen: PraxisZeile[], kindBedarfe: string[]): string | null {
  const bedarfe = new Set(kindBedarfe);
  let best: { need: string; jahre: number } | null = null;
  for (const z of zeilen) {
    if (!z.care_need || !bedarfe.has(z.care_need)) continue;
    const jahre = Math.floor(Number(z.praxis_jahre) || 0);
    if (jahre < 1) continue;
    if (!best || jahre > best.jahre) best = { need: z.care_need, jahre };
  }
  if (!best) return null;
  const label = CARE_NEED_LABELS[best.need] ?? best.need;
  const zeit = best.jahre === 1 ? "1 Jahr" : `${best.jahre} Jahre`;
  return `${zeit} Praxis mit ${label}, Nachweis eingesehen`;
}
