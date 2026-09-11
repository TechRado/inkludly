# Dashboard Redesign — "Soft & Rounded" Design Direction (Design Doc)

**Date:** 2026-09-11
**Status:** Approved by Alex, ready for implementation planning.

## Problem

Alex feels the app's UI/UX looks generic — "wie tausende andere Apps". Reference point he likes: Headspace (warm, rounded, calm, approachable). This matters for a product whose target users are stressed parents of children with disabilities — a calmer, warmer feel is not just cosmetic, it supports the actual positioning (see `project-inkludly-brand-voice` memory: "Sicherheit, Respekt, Wärme" already documented as brand values).

Full scope ("überall generisch") is too large for one implementation pass. This doc scopes the **first** pass: establish the new visual language on the Dashboard, so it becomes the template for the rest of the app later.

## Decisions made (via brainstorming session, 2026-09-11)

1. **Visual direction: "Soft & Rounded"** (of three options presented — Soft & Rounded / Warm & Minimal / Playful & Structured). Characteristics:
   - Warm off-white background instead of pure white
   - Organic blob/rounded shapes as background accents
   - Large border-radius, consistent with what's already used in the codebase (`rounded-[2.5rem]`, `rounded-[3rem]` per the existing design-system conventions documented in `project_inkludly_overview`)
   - Green stays the primary color (matches existing Emerald-as-primary convention)

2. **Mascot: yes.** A small recurring friendly character accompanies onboarding, empty states, and success moments (e.g. "Erste Buchung geschafft!"). Chosen over a purely abstract-shapes-only approach because it builds emotional connection, which matters for this audience — traded off against slightly more design effort.

3. **Mascot implementation approach: hand-coded SVG, not a generated/purchased image asset.** Rationale: zero cost, full control over color (stays in sync with the app's palette automatically), easy to add new poses over time as plain code changes. Trade-off: visually simpler than a commissioned illustration at first — explicitly acceptable for now, can be upgraded later with real budget.

4. **Starting scope: `src/pages/Dashboard.tsx` only.** Once this looks right, it becomes the reference for redesigning other pages in later passes (not part of this doc).

## What's in scope for this pass

- A small reusable mascot component (`src/components/Mascot.tsx` or similar), SVG-based, supporting at least 2 poses to start (neutral/friendly, celebrating) — exact pose set to be refined during implementation.
- Visual/background treatment for `Dashboard.tsx`: warm off-white background token, 1-2 organic blob shapes as decorative background elements (must not interfere with content readability or accessibility).
- Applying the mascot to at least one real Dashboard moment (e.g. the existing "Starte deine erste Buchung" empty-state card) so there's a concrete, working example, not just a component in isolation.

## Explicitly out of scope for this pass

- Any other page (Sitter-Suche, Onboarding, Kind-Profil, public marketing page) — deferred to later passes using this one as the template.
- A full color palette overhaul — existing functional colors (Emerald/Amber/Rose/Sky/Violet used for diagnosis groups, budget status, etc.) stay as-is; only the neutral/background tokens change.
- Animation/motion polish beyond what Framer Motion already does in the codebase.
- Commissioning real illustration — the hand-coded SVG mascot is the deliberate starting point.

## Accessibility constraint (carried over from `project-inkludly-brand-voice` memory)

The stated bar is WCAG AAA / 7:1 contrast and no flashing/rapid animation. Decorative blob shapes must sit behind content with enough contrast preserved for text, and must not use autoplay animation that could be a problem for epilepsy-sensitive users. This is a hard constraint, not a nice-to-have, given the product's own accessibility commitments.

## Testing approach

This is primarily visual/presentational work — there isn't meaningful business logic to unit-test in a background-decoration or a static mascot SVG. Where there IS logic (e.g., a function that picks which mascot pose to show based on Dashboard state), that logic gets a small vitest test, following the precedent set by `careBudgets2026.test.ts`. Actual visual correctness gets checked by looking at the rendered page (via Lovable preview and/or a local dev server screenshot), not automated visual regression testing — out of scope for a solo-founder MVP stage.

## Risks / open questions for implementation

- The hand-coded SVG mascot may look too simple/rough on first pass — acceptable per the decision above, but worth a quick gut-check with Alex once a real version exists, before it's used everywhere.
- Need to confirm the exact warm off-white background color and blob accent colors don't reduce text contrast anywhere they overlap — verify during implementation, not just by eye.
