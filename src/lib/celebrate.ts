// canvas-confetti ist bereits Dependency (^1.9.4). Dynamisch importieren → nicht im Initial-Bundle.

const COLORS = ["#FFC83D", "#5B4BC4", "#0B6E75", "#A31F5A", "#9C4A10"]; // sun-400 + 4 Bedarfsgruppen
export type CelebrationKey = "first-booking-request" | "first-booking-confirmed";
export type CelebrationResult = "confetti" | "static" | "already-celebrated";

const storageKey = (key: CelebrationKey, userId: string) => "inkludly:celebrated:" + key + ":" + userId;

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Feuert höchstens EINMAL pro Nutzer und Anlass. Blockiert nie (fire-and-forget). */
export async function celebrateOnce(
  key: CelebrationKey,
  userId: string,
  origin?: HTMLElement | null,
): Promise<CelebrationResult> {
  try {
    if (localStorage.getItem(storageKey(key, userId))) return "already-celebrated";
    localStorage.setItem(storageKey(key, userId), new Date().toISOString());
  } catch {
    return "already-celebrated"; // Storage gesperrt → lieber nichts feuern
  }
  if (prefersReducedMotion()) return "static";

  try {
    const { default: confetti } = await import("canvas-confetti");
    const r = origin?.getBoundingClientRect();
    confetti({
      particleCount: 40,
      spread: 70,
      startVelocity: 28,
      gravity: 1.1,
      ticks: 80,
      scalar: 0.9,
      flat: true,
      colors: COLORS,
      origin: r
        ? { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight }
        : { x: 0.5, y: 0.6 },
      zIndex: 70,
      disableForReducedMotion: true,
    });
    return "confetti";
  } catch {
    return "static";
  }
}
