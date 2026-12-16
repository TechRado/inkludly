// scripts/check-cn.mjs – Aufruf im Repo-Root: node scripts/check-cn.mjs
import { twMerge as defaultTwMerge } from "tailwind-merge";
import { cn } from "../src/lib/utils.ts";

const expect = [
  ["border-control border-ink", "border-control border-ink"],
  ["border-rule border-foreground", "border-rule border-foreground"],
  ["border-control border-input aria-[invalid=true]:border-destructive aria-[invalid=true]:border-rule",
   "border-control border-input aria-[invalid=true]:border-destructive aria-[invalid=true]:border-rule"],
  ["border-control border-2", "border-2"],
  ["border-x-control border-x-ink", "border-x-control border-x-ink"],
  ["text-body text-foreground", "text-body text-foreground"],
  ["text-label text-muted-foreground", "text-label text-muted-foreground"],
  ["text-body text-h2", "text-h2"],
  ["text-h2 text-body", "text-body"],
  ["text-link text-body", "text-link text-body"],
  ["rounded-card rounded-md", "rounded-md"],
  ["shadow-popover shadow-none", "shadow-none"],
  ["duration-fast duration-200", "duration-200"],
  ["ease-standard ease-out", "ease-out"],
  ["z-popover z-50", "z-50"],
  ["p-gutter p-4", "p-4"],
  ["max-w-layout max-w-2xl", "max-w-2xl"],
];
let failed = 0;
for (const [input, want] of expect) {
  const got = cn(input);
  const ok = got === want;
  if (!ok) failed++;
  console.log(ok ? "OK  " : "FAIL", JSON.stringify(input), "=>", JSON.stringify(got),
    ok ? "" : "(erwartet " + JSON.stringify(want) + ")");
}
// Gegenprobe: ohne Erweiterung gehen Rand und Größe verloren
console.log("vorher (Standard-twMerge):", defaultTwMerge("border-control border-ink"), "|",
  defaultTwMerge("text-body text-foreground"));
console.log(failed ? failed + " Fehler" : "alle " + expect.length + " Prüfungen bestanden");
process.exit(failed ? 1 : 0);
