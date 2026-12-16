/** Vorläufige Texte. Design liefert die endgültigen Formulierungen. */
export function fuehrungszeugnisSeenOnLabel(viewedOn: string | null | undefined): string {
  if (!viewedOn) return "Führungszeugnis eingesehen";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(viewedOn);
  const shown = match ? `${match[3]}.${match[2]}.${match[1]}` : viewedOn;
  return `Führungszeugnis eingesehen am ${shown}`;
}
