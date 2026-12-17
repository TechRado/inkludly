/**
 * F7 (Konkurrenz-Lehren): Support ohne Antwortzeit-Versprechen.
 * Text von Alex freigegeben am 17.12.2026. Ehrlich: Alex baut inkludly allein,
 * als Gründer und pflegender Papa. Deshalb keine feste Antwortzeit.
 * Eltern: "ihr/euch". Sitter: "du".
 */
export type SupportAudience = "eltern" | "sitter";

export interface SupportText {
  title: string;
  intro: string;
  body: string;
  signature: string;
  placeholder: string;
  sent: string;
}

const SIGNATURE = "Alex, Gründer und pflegender Papa";

export const SUPPORT_TEXT: Record<SupportAudience, SupportText> = {
  eltern: {
    title: "Schreibt mir",
    intro: "Euch fällt etwas auf, das nicht rund läuft, oder ihr habt eine Idee? Schreibt mir.",
    body:
      "Ich baue inkludly gerade allein, als Gründer und als pflegender Papa. Den Alltag als pflegende Eltern kennt ihr selbst. Deshalb kann ich nicht immer sofort antworten, und manchmal dauert es einen Tag länger. Ich gebe mir Mühe, zeitnah zu helfen. Eure Hinweise baue ich ein, damit inkludly mit uns allen wächst.",
    signature: SIGNATURE,
    placeholder: "Was ist euch aufgefallen? Was wünscht ihr euch?",
    sent: "Danke, eure Nachricht ist bei mir angekommen.",
  },
  sitter: {
    title: "Schreib mir",
    intro: "Dir fällt etwas auf, das nicht rund läuft, oder du hast eine Idee? Schreib mir.",
    body:
      "Ich baue inkludly gerade allein, als Gründer und als pflegender Papa. Deshalb kann ich nicht immer sofort antworten, und manchmal dauert es einen Tag länger. Ich gebe mir Mühe, zeitnah zu helfen. Deine Hinweise baue ich ein, damit inkludly mit uns allen wächst.",
    signature: SIGNATURE,
    placeholder: "Was ist dir aufgefallen? Was wünschst du dir?",
    sent: "Danke, deine Nachricht ist bei mir angekommen.",
  },
};

export const SUPPORT_ERROR = "Die Nachricht konnte nicht gesendet werden. Bitte versuche es noch einmal.";
