import { describe, it, expect } from "vitest";
import {
  toMinutes,
  durationMinutes,
  isValidTimeRange,
  billableHours,
  formatTimeRange,
  rangesOverlap,
  MINUTES_PER_DAY,
} from "./timeRange";

describe("toMinutes", () => {
  it("parses HH:MM", () => {
    expect(toMinutes("09:30")).toBe(570);
  });

  it("ignores seconds, as stored by Postgres time columns", () => {
    expect(toMinutes("09:30:00")).toBe(570);
  });

  it("handles midnight", () => {
    expect(toMinutes("00:00")).toBe(0);
  });
});

describe("durationMinutes", () => {
  it("measures a same-day range", () => {
    expect(durationMinutes("14:00", "17:30")).toBe(210);
  });

  it("measures a range that ends the next day", () => {
    expect(durationMinutes("22:00", "02:00", true)).toBe(240);
  });

  it("measures a range ending exactly at midnight when flagged as next day", () => {
    expect(durationMinutes("20:00", "00:00", true)).toBe(240);
  });

  it("returns a non-positive value for end-before-start without the flag", () => {
    // Callers must treat this as invalid rather than as overnight.
    expect(durationMinutes("22:00", "02:00")).toBeLessThanOrEqual(0);
  });
});

describe("isValidTimeRange", () => {
  it("accepts a normal same-day range", () => {
    expect(isValidTimeRange("09:00", "17:00")).toBe(true);
  });

  it("accepts an overnight range when flagged", () => {
    expect(isValidTimeRange("22:00", "02:00", true)).toBe(true);
  });

  it("rejects end-before-start without the flag — likely a typo", () => {
    expect(isValidTimeRange("17:00", "09:00")).toBe(false);
  });

  it("rejects a zero-length range", () => {
    expect(isValidTimeRange("09:00", "09:00")).toBe(false);
  });

  it("rejects a flagged range that would last 24 hours or more", () => {
    // 09:00 until 10:00 the next day is 25h — not a care shift, a mistake.
    expect(isValidTimeRange("09:00", "10:00", true)).toBe(false);
    expect(isValidTimeRange("09:00", "09:00", true)).toBe(false);
  });
});

describe("billableHours", () => {
  it("bills an overnight shift for its real length, not zero", () => {
    expect(billableHours("22:00", "02:00", true)).toBe(4);
  });

  it("bills a same-day shift", () => {
    expect(billableHours("14:00", "17:30")).toBe(3.5);
  });

  it("bills zero for an invalid range instead of a negative or inflated amount", () => {
    expect(billableHours("22:00", "02:00")).toBe(0);
    expect(billableHours("09:00", "10:00", true)).toBe(0);
  });
});

describe("formatTimeRange", () => {
  it("formats a same-day range", () => {
    expect(formatTimeRange("14:00:00", "17:30:00")).toBe("14:00–17:30");
  });

  it("marks an overnight range with +1 Tag", () => {
    expect(formatTimeRange("22:00", "02:00", true)).toBe("22:00–02:00 (+1 Tag)");
  });
});

describe("rangesOverlap", () => {
  it("detects overlapping same-day ranges", () => {
    expect(rangesOverlap({ start: "14:00", end: "17:00" }, { start: "16:00", end: "18:00" })).toBe(true);
  });

  it("treats back-to-back ranges as not overlapping", () => {
    expect(rangesOverlap({ start: "14:00", end: "17:00" }, { start: "17:00", end: "19:00" })).toBe(false);
  });

  it("detects an overlap reaching past midnight", () => {
    expect(
      rangesOverlap(
        { start: "22:00", end: "02:00", endsNextDay: true },
        { start: "23:00", end: "23:30" },
      ),
    ).toBe(true);
  });

  it("detects overlap with a range shifted to the previous day", () => {
    // Yesterday 22:00–02:00 reaches into today 00:00–02:00.
    expect(
      rangesOverlap(
        { start: "22:00", end: "02:00", endsNextDay: true, dayOffset: -1 },
        { start: "01:00", end: "03:00" },
      ),
    ).toBe(true);
  });

  it("does not report a previous-day range that ended before today's range", () => {
    expect(
      rangesOverlap(
        { start: "22:00", end: "02:00", endsNextDay: true, dayOffset: -1 },
        { start: "08:00", end: "12:00" },
      ),
    ).toBe(false);
  });
});

describe("MINUTES_PER_DAY", () => {
  it("is 24 hours", () => {
    expect(MINUTES_PER_DAY).toBe(1440);
  });
});
