import { describe, it, expect } from "vitest";
import { TIME_SLOTS, getTimeSlot, formatSlotTimes, resolveSlotBooking } from "./timeSlots";

describe("TIME_SLOTS", () => {
  it("offers the three day blocks plus the night block, in display order", () => {
    expect(TIME_SLOTS.map((s) => s.value)).toEqual(["vormittags", "nachmittags", "abends", "nachts"]);
  });

  it("marks only the night block as ending the next day", () => {
    expect(TIME_SLOTS.filter((s) => s.endsNextDay).map((s) => s.value)).toEqual(["nachts"]);
  });

  it("chains the blocks without gaps from 07:00 around to 07:00", () => {
    for (let i = 0; i < TIME_SLOTS.length; i++) {
      const next = TIME_SLOTS[(i + 1) % TIME_SLOTS.length];
      expect(TIME_SLOTS[i].end).toBe(next.start);
    }
  });
});

describe("formatSlotTimes", () => {
  it("formats a day block", () => {
    expect(formatSlotTimes(getTimeSlot("abends"))).toBe("17:00–23:00");
  });

  it("formats the night block across midnight", () => {
    expect(formatSlotTimes(getTimeSlot("nachts"))).toBe("23:00–07:00");
  });
});

describe("resolveSlotBooking — day blocks", () => {
  const abends = getTimeSlot("abends");

  it("accepts a range inside the block and keeps the day", () => {
    expect(resolveSlotBooking(abends, 2, "18:00", "21:30")).toEqual({
      dayOfWeek: 2,
      startTime: "18:00",
      endTime: "21:30",
      endsNextDay: false,
    });
  });

  it("accepts the full block edge to edge", () => {
    expect(resolveSlotBooking(abends, 2, "17:00", "23:00")).not.toBeNull();
  });

  it("rejects a start before the block", () => {
    expect(resolveSlotBooking(abends, 2, "16:30", "20:00")).toBeNull();
  });

  it("rejects an end after the block", () => {
    expect(resolveSlotBooking(abends, 2, "18:00", "23:30")).toBeNull();
  });

  it("rejects end before start", () => {
    expect(resolveSlotBooking(abends, 2, "21:00", "19:00")).toBeNull();
  });

  it("rejects a zero-length range", () => {
    expect(resolveSlotBooking(abends, 2, "19:00", "19:00")).toBeNull();
  });
});

describe("resolveSlotBooking — night block", () => {
  const nachts = getTimeSlot("nachts");

  it("stores a shift across midnight on the booked day, flagged as ending next day", () => {
    expect(resolveSlotBooking(nachts, 0, "23:00", "03:00")).toEqual({
      dayOfWeek: 0,
      startTime: "23:00",
      endTime: "03:00",
      endsNextDay: true,
    });
  });

  it("stores a shift ending exactly at midnight as ending next day", () => {
    expect(resolveSlotBooking(nachts, 0, "23:00", "00:00")).toEqual({
      dayOfWeek: 0,
      startTime: "23:00",
      endTime: "00:00",
      endsNextDay: true,
    });
  });

  it("moves a shift that starts after midnight to the following weekday", () => {
    // "Monday night 01:00–05:00" really happens on Tuesday.
    expect(resolveSlotBooking(nachts, 0, "01:00", "05:00")).toEqual({
      dayOfWeek: 1,
      startTime: "01:00",
      endTime: "05:00",
      endsNextDay: false,
    });
  });

  it("wraps Sunday night into Monday (ISO weekday 6 -> 0)", () => {
    expect(resolveSlotBooking(nachts, 6, "02:00", "06:00")?.dayOfWeek).toBe(0);
  });

  it("accepts the full night block", () => {
    expect(resolveSlotBooking(nachts, 3, "23:00", "07:00")).toEqual({
      dayOfWeek: 3,
      startTime: "23:00",
      endTime: "07:00",
      endsNextDay: true,
    });
  });

  it("rejects a range that runs past 07:00", () => {
    expect(resolveSlotBooking(nachts, 3, "23:00", "08:00")).toBeNull();
  });

  it("rejects an evening time before the night block starts", () => {
    expect(resolveSlotBooking(nachts, 3, "22:00", "02:00")).toBeNull();
  });

  it("rejects an end that comes before the start within the night", () => {
    expect(resolveSlotBooking(nachts, 3, "04:00", "23:30")).toBeNull();
  });
});
