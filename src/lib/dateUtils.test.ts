import { describe, it, expect } from "vitest";
import { toIsoWeekday, DAYS_SHORT } from "./dateUtils";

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
