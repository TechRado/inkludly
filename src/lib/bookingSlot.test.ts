import { describe, expect, it } from "vitest";
import { bookingSlotStart } from "./bookingSlot";

describe("bookingSlotStart", () => {
  it("uses the later weekday in the same week", () => {
    const created = new Date("2026-03-10T14:00:00.000Z"); // Dienstag 15:00 Berlin
    const start = bookingSlotStart(created, 5, "10:00");
    expect(start.toISOString()).toBe("2026-03-13T09:00:00.000Z"); // Freitag 10:00 Berlin
  });

  it("moves to the next week when the slot on the creation day has passed", () => {
    const created = new Date("2026-03-13T17:00:00.000Z"); // Freitag 18:00 Berlin
    const start = bookingSlotStart(created, 5, "10:00");
    expect(start.toISOString()).toBe("2026-03-20T09:00:00.000Z");
  });

  it("keeps Berlin wall time across the spring-forward Sunday", () => {
    const start = bookingSlotStart(new Date("2026-03-28T14:00:00.000Z"), 0, "10:00");
    expect(start.toISOString()).toBe("2026-03-29T08:00:00.000Z");
  });

  it("keeps Berlin wall time across the fall-back Sunday", () => {
    const start = bookingSlotStart(new Date("2026-10-24T13:00:00.000Z"), 0, "10:00");
    expect(start.toISOString()).toBe("2026-10-25T09:00:00.000Z");
  });

  it("gives a later recurring booking its own next occurrence", () => {
    const first = bookingSlotStart(new Date("2026-03-10T14:00:00.000Z"), 5, "10:00");
    const again = bookingSlotStart(new Date("2026-03-17T11:00:00.000Z"), 5, "10:00");
    expect(first.toISOString()).toBe("2026-03-13T09:00:00.000Z");
    expect(again.toISOString()).toBe("2026-03-20T09:00:00.000Z");
    expect(again.getTime()).toBeGreaterThan(first.getTime());
  });
});
