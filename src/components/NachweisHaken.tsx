import { Briefcase, IdCard, ScrollText } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { NachweisHaken } from "@/lib/nachweisHaken";
import {
  HAKEN_ARIA,
  HAKEN_ERKLAERUNG,
  HAKEN_TITEL,
  nachweisSymbolLabel,
} from "@/lib/verificationCopy";

const ICON_SIZE = {
  sm: "w-4 h-4",
  md: "w-5 h-5",
  lg: "w-7 h-7",
} as const;

interface HakenProps {
  nachweis: NachweisHaken | null | undefined;
  /** sm: Listenkarte · md: Profilkopf · lg: eigenes Profil */
  size?: keyof typeof ICON_SIZE;
}

/**
 * Haken-Form wie lucide BadgeCheck, aber als eigenes SVG: lucide hängt sonst
 * den Klassennamen "lucide-verified" an, und das Wort soll nicht im DOM stehen.
 */
function HakenIcon({ className }: { className: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="white"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
      <path d="m16 9-5.5 5.5L8 12" />
    </svg>
  );
}

function DatenListe({ nachweis }: { nachweis: NachweisHaken }) {
  const rows = [
    { key: "ausweis" as const, date: nachweis.ausweisViewedAt, Icon: IdCard },
    { key: "fuehrungszeugnis" as const, date: nachweis.fuehrungszeugnisViewedAt, Icon: ScrollText },
    { key: "praxis" as const, date: nachweis.praxisViewedAt, Icon: Briefcase },
  ].filter((r) => r.date);
  return (
    <ul className="space-y-1">
      {rows.map(({ key, date, Icon }) => (
        <li key={key} className="flex items-center gap-1.5 text-xs text-slate-700">
          <Icon className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
          {nachweisSymbolLabel(key, date)}
        </li>
      ))}
    </ul>
  );
}

/**
 * Der Haken (#79). Nur wenn Ausweis, Führungszeugnis und Praxis eingesehen
 * sind. Ein echter Button: Tippen, Klicken, Enter oder Leertaste öffnen die
 * Erklärung, Escape schließt sie. Kein Tooltip, weil der auf Touch nicht geht.
 */
export function NachweisHakenButton({ nachweis, size = "md" }: HakenProps) {
  if (!nachweis?.haken) return null;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={HAKEN_ARIA}
          onClick={(e) => e.stopPropagation()}
          className="relative inline-flex flex-shrink-0 bg-white rounded-full p-[2px] shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 before:absolute before:-inset-3 before:content-['']"
        >
          <HakenIcon className={`${ICON_SIZE[size]} text-primary`} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        className="w-[min(20rem,calc(100vw-2rem))] space-y-2"
        aria-label={HAKEN_TITEL}
      >
        <p className="text-sm font-bold text-foreground">{HAKEN_TITEL}</p>
        <p className="text-sm leading-snug text-slate-700">{HAKEN_ERKLAERUNG}</p>
        <DatenListe nachweis={nachweis} />
      </PopoverContent>
    </Popover>
  );
}

/**
 * Ohne Haken: die einzelnen Symbole mit "eingesehen am", sichtbar als Text.
 * Mit Haken stehen die Daten in der Erklärung, deshalb hier nichts.
 */
export function NachweisSymbole({ nachweis, className = "" }: { nachweis: NachweisHaken | null | undefined; className?: string }) {
  if (!nachweis || nachweis.haken) return null;
  const rows = [
    { key: "ausweis" as const, date: nachweis.ausweisViewedAt, Icon: IdCard },
    { key: "fuehrungszeugnis" as const, date: nachweis.fuehrungszeugnisViewedAt, Icon: ScrollText },
    { key: "praxis" as const, date: nachweis.praxisViewedAt, Icon: Briefcase },
  ].filter((r) => r.date);
  if (rows.length === 0) return null;
  return (
    <ul className={`flex flex-wrap gap-1.5 ${className}`}>
      {rows.map(({ key, date, Icon }) => (
        <li
          key={key}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
        >
          <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
          {nachweisSymbolLabel(key, date)}
        </li>
      ))}
    </ul>
  );
}
