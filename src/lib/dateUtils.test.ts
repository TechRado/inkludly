import { describe, it, expect } from "vitest";
import { toIsoWeekday, DAYS_SHORT, formatBerlinDateISO, formatBerlinHHMM } from "./dateUtils";

describe("toIsoWeekday", () => {
  it("maps JS Sunday (0) to ISO Sunday (6)", () => {
    expect(toIsoWeekday(0)).toBe(6);
  });

  it("maps JS Monday (1) to ISO Monday (0)", () => {
    expect(toIsoWeekday(1)).toBe(0);
  });

  it("maps JS Saturday (6) to ISO Saturday (5)", () => {
    expect(toIsoWeekday(6)).toBe(5);
  });

  it("maps every JS weekday to a value indexable into DAYS_SHORT", () => {
    for (let jsDay = 0; jsDay <= 6; jsDay++) {
      const iso = toIsoWeekday(jsDay);
      expect(DAYS_SHORT[iso]).toBeDefined();
    }
  });
});

describe("DAYS_SHORT", () => {
  it("starts with Monday, matching the ISO day_of_week convention used by bookings", () => {
    expect(DAYS_SHORT[0]).toBe("Mo");
    expect(DAYS_SHORT[6]).toBe("So");
  });
});

describe("formatBerlinDateISO / formatBerlinHHMM", () => {
  it("formats a known UTC instant in Europe/Berlin as local calendar date", () => {
    // 2026-01-15 23:30 UTC = 2026-01-16 00:30 Berlin (CET)
    const d = new Date("2026-01-15T23:30:00.000Z");
    expect(formatBerlinDateISO(d)).toBe("2026-01-16");
    expect(formatBerlinHHMM(d)).toMatch(/^00:30$/);
  });

  it("keeps afternoon UTC on the same Berlin calendar day in winter", () => {
    const d = new Date("2026-01-15T14:05:00.000Z");
    expect(formatBerlinDateISO(d)).toBe("2026-01-15");
    expect(formatBerlinHHMM(d)).toMatch(/^15:05$/);
  });
});
