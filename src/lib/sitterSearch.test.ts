import { describe, expect, it } from "vitest";
import {
  MAX_RADIUS_KM,
  SEARCH_EMPTY_TEXT,
  SEARCH_PAGE_SIZE,
  clampRadiusKm,
  matchSummaryLine,
  roundedDistanceKm,
  withinRadiusFilter,
} from "./sitterSearch";

describe("sitter search helpers", () => {
  it("caps the radius at 50 km and at least 1 km", () => {
    expect(MAX_RADIUS_KM).toBe(50);
    expect(clampRadiusKm(51)).toBe(50);
    expect(clampRadiusKm(100)).toBe(50);
    expect(clampRadiusKm(0)).toBe(1);
    expect(clampRadiusKm(20)).toBe(20);
    expect(clampRadiusKm(null)).toBe(10);
    expect(clampRadiusKm(undefined)).toBe(10);
  });

  it("rounds distances to whole km", () => {
    expect(roundedDistanceKm(8.4)).toBe(8);
    expect(roundedDistanceKm("29.6")).toBe(30);
    expect(roundedDistanceKm(null)).toBeNull();
    expect(roundedDistanceKm("x")).toBeNull();
  });

  it("builds the 'Passt zu' line without percent", () => {
    expect(matchSummaryLine(["autismus_spektrum", "unterstuetzte_kommunikation"], 8)).toBe(
      "Passt zu: Autismus-Spektrum, UK / Talker · ca. 8 km",
    );
    expect(matchSummaryLine([], 8)).toBe("ca. 8 km entfernt");
    expect(matchSummaryLine([], 0)).toBe("unter 1 km entfernt");
    expect(matchSummaryLine(["autismus_spektrum"], null)).toBe("Passt zu: Autismus-Spektrum");
    expect(matchSummaryLine([], null)).toBeNull();
    expect(matchSummaryLine(["autismus_spektrum"], 8)).not.toMatch(/%/);
  });

  it("applies the extra radius filter only when set", () => {
    expect(withinRadiusFilter(40, "all")).toBe(true);
    expect(withinRadiusFilter(null, "all")).toBe(true);
    expect(withinRadiusFilter(15, "15")).toBe(true);
    expect(withinRadiusFilter(16, "15")).toBe(false);
    expect(withinRadiusFilter(null, "15")).toBe(false);
  });

  it("shows five at a time and uses the agreed empty text", () => {
    expect(SEARCH_PAGE_SIZE).toBe(5);
    expect(SEARCH_EMPTY_TEXT).toBe(
      "Gerade gibt es noch keinen passenden Sitter in eurer Nähe. Wir sind neu und wachsen. Schaut in ein paar Tagen wieder rein.",
    );
    expect(SEARCH_EMPTY_TEXT).not.toMatch(/verifiz|geprüft/i);
  });
});
