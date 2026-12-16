import { describe, expect, it } from "vitest";
import { bookingWriteError } from "./bookingWriteError";

describe("bookingWriteError", () => {
  it("translates the appointment-end code", () => {
    expect(bookingWriteError({ message: "INKLUDLY_BOOKING_END_NOT_REACHED" })).toBe(
      "Abschluss ist erst nach Terminende möglich",
    );
  });

  it("does not pass through an unknown database message", () => {
    expect(bookingWriteError({ message: "column hourly_rate_at_booking does not exist" })).toBe(
      "Das hat nicht geklappt. Bitte später erneut versuchen.",
    );
  });
});
