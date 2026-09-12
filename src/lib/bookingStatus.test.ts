import { describe, it, expect } from "vitest";
import {
  getStatusMeta,
  getNextActions,
  canTransition,
  getStatusTabs,
  getCounterpartLabel,
  formatBookingTimeRange,
  getBookingDurationMinutes,
  BOOKING_STATUS_META,
  STATUS_GROUPS,
  type BookingStatus,
} from "./bookingStatus";

describe("getStatusMeta", () => {
  it("returns the matching meta for every known status", () => {
    for (const status of Object.keys(BOOKING_STATUS_META) as BookingStatus[]) {
      expect(getStatusMeta(status).label).toBe(BOOKING_STATUS_META[status].label);
    }
  });

  it("falls back to 'pending' for an unknown status rather than returning undefined", () => {
    // Status strings come from the DB, so an unmapped value must not crash the UI.
    expect(getStatusMeta("something_unexpected")).toBe(BOOKING_STATUS_META.pending);
  });
});

describe("getNextActions", () => {
  it("lets a parent only cancel while the request is still pending", () => {
    expect(getNextActions("pending", "parent")).toEqual(["cancel"]);
  });

  it("lets a sitter respond to a pending request", () => {
    expect(getNextActions("pending", "sitter")).toEqual(["respond"]);
  });

  it("does not offer a parent the 'respond' action at any status", () => {
    const allStatuses = Object.keys(BOOKING_STATUS_META) as BookingStatus[];
    for (const status of allStatuses) {
      expect(getNextActions(status, "parent")).not.toContain("respond");
    }
  });

  it("offers no actions on terminal statuses for a parent", () => {
    expect(getNextActions("completed", "parent")).toEqual([]);
    expect(getNextActions("cancelled", "parent")).toEqual([]);
    expect(getNextActions("rejected", "parent")).toEqual([]);
    expect(getNextActions("no_show", "parent")).toEqual([]);
  });

  it("lets both sides end a running booking", () => {
    expect(getNextActions("active", "parent")).toContain("end");
    expect(getNextActions("active", "sitter")).toContain("end");
  });
});

describe("canTransition", () => {
  it("allows a sitter to confirm or reject a pending booking", () => {
    expect(canTransition("pending", "confirmed", "sitter")).toBe(true);
    expect(canTransition("pending", "rejected", "sitter")).toBe(true);
  });

  it("does not let a parent confirm a booking on the sitter's behalf", () => {
    expect(canTransition("pending", "confirmed", "parent")).toBe(false);
  });

  it("does not let a sitter mark a booking as no_show (parent-only)", () => {
    expect(canTransition("confirmed", "no_show", "sitter")).toBe(false);
    expect(canTransition("confirmed", "no_show", "parent")).toBe(true);
  });

  it("treats terminal statuses as having no outgoing transitions", () => {
    for (const role of ["parent", "sitter"] as const) {
      for (const terminal of ["completed", "rejected", "cancelled", "no_show"] as BookingStatus[]) {
        expect(canTransition(terminal, "active", role)).toBe(false);
        expect(canTransition(terminal, "pending", role)).toBe(false);
      }
    }
  });

  it("never allows a status to transition to itself", () => {
    const allStatuses = Object.keys(BOOKING_STATUS_META) as BookingStatus[];
    for (const role of ["parent", "sitter"] as const) {
      for (const status of allStatuses) {
        expect(canTransition(status, status, role)).toBe(false);
      }
    }
  });
});

describe("getStatusTabs", () => {
  it("covers every known status across the tabs, for both roles", () => {
    const allStatuses = Object.keys(BOOKING_STATUS_META) as BookingStatus[];
    for (const role of ["parent", "sitter"] as const) {
      const covered = getStatusTabs(role).flatMap((t) => t.statuses);
      for (const status of allStatuses) {
        expect(covered).toContain(status);
      }
    }
  });

  it("does not list the same status in two tabs of the same role", () => {
    for (const role of ["parent", "sitter"] as const) {
      const covered = getStatusTabs(role).flatMap((t) => t.statuses);
      expect(new Set(covered).size).toBe(covered.length);
    }
  });
});

describe("STATUS_GROUPS", () => {
  it("assigns every known status to exactly one group", () => {
    const grouped = Object.values(STATUS_GROUPS).flat();
    const allStatuses = Object.keys(BOOKING_STATUS_META) as BookingStatus[];
    expect(new Set(grouped).size).toBe(grouped.length);
    for (const status of allStatuses) {
      expect(grouped).toContain(status);
    }
  });
});

describe("getCounterpartLabel", () => {
  it("shows the other side's role name, not the viewer's own", () => {
    expect(getCounterpartLabel("parent")).toBe("Fachkraft");
    expect(getCounterpartLabel("sitter")).toBe("Familie");
  });
});

describe("formatBookingTimeRange", () => {
  it("renders a start-and-end range", () => {
    const result = formatBookingTimeRange("2026-04-30T14:00:00", "2026-04-30T17:00:00");
    expect(result).toContain("14:00");
    expect(result).toContain("17:00");
    expect(result).toContain("Uhr");
  });

  it("renders only the start time when no end is given", () => {
    const result = formatBookingTimeRange("2026-04-30T14:00:00");
    expect(result).toContain("14:00");
    expect(result).not.toContain("–");
  });

  it("returns a dash placeholder instead of 'Invalid Date' for an unparseable start", () => {
    expect(formatBookingTimeRange("not-a-date")).toBe("—");
  });

  it("degrades to the start time alone when the end is unparseable", () => {
    const result = formatBookingTimeRange("2026-04-30T14:00:00", "not-a-date");
    expect(result).toContain("14:00");
    expect(result).not.toContain("Invalid");
  });

  it("accepts Date objects as well as ISO strings", () => {
    const fromDates = formatBookingTimeRange(
      new Date("2026-04-30T14:00:00"),
      new Date("2026-04-30T17:00:00"),
    );
    const fromStrings = formatBookingTimeRange("2026-04-30T14:00:00", "2026-04-30T17:00:00");
    expect(fromDates).toBe(fromStrings);
  });
});

describe("getBookingDurationMinutes", () => {
  it("returns the duration in whole minutes", () => {
    expect(getBookingDurationMinutes("2026-04-30T14:00:00", "2026-04-30T17:30:00")).toBe(210);
  });

  it("returns 0 when the end is before the start, never a negative duration", () => {
    // A negative duration would flow into billing, so this guard matters.
    expect(getBookingDurationMinutes("2026-04-30T17:00:00", "2026-04-30T14:00:00")).toBe(0);
  });

  it("returns 0 for a zero-length booking", () => {
    expect(getBookingDurationMinutes("2026-04-30T14:00:00", "2026-04-30T14:00:00")).toBe(0);
  });

  it("returns 0 rather than NaN for unparseable input", () => {
    expect(getBookingDurationMinutes("not-a-date", "2026-04-30T14:00:00")).toBe(0);
    expect(getBookingDurationMinutes("2026-04-30T14:00:00", "not-a-date")).toBe(0);
  });
});
