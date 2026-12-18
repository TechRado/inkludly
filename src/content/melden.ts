/**
 * Meldefunktion (F6). Gründe und Texte an einer Stelle.
 * Neutral formuliert, weil Eltern ("ihr") und Sitter ("du") denselben Dialog sehen.
 */
export type MeldeGrund = "verhalten" | "falsche_angaben" | "sicherheit_kind" | "belaestigung" | "sonstiges";

export const MELDE_GRUENDE: { value: MeldeGrund; label: string }[] = [
  { value: "sicherheit_kind", label: "Sorge um die Sicherheit eines Kindes" },
  { value: "verhalten", label: "Unangemessenes Verhalten" },
  { value: "belaestigung", label: "Belästigung oder Spam" },
  { value: "falsche_angaben", label: "Falsche Angaben im Profil" },
  { value: "sonstiges", label: "Etwas anderes" },
];

export const MELDEN_TEXT = {
  button: "Melden",
  title: "Etwas melden",
  intro: "Die Meldung sieht nur das inkludly-Team. Die gemeldete Person erfährt nicht, wer gemeldet hat.",
  notfall: "Bei akuter Gefahr: Polizei 110.",
  detailsLabel: "Was ist passiert? (freiwillig)",
  senden: "Meldung senden",
  gesendet: "Danke. Die Meldung ist angekommen. Das inkludly-Team sieht sie sich an.",
  fehler: "Die Meldung konnte nicht gesendet werden. Bitte versuche es noch einmal.",
};

export function meldeGrundLabel(value: string): string {
  return MELDE_GRUENDE.find((g) => g.value === value)?.label ?? value;
}
