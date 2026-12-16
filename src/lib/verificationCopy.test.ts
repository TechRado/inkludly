import { describe, expect, it } from "vitest";
import {
  fuehrungszeugnisPublicBadgeLabel,
  fuehrungszeugnisSitterStatusLabel,
} from "./verificationCopy";

describe("Führungszeugnis labels", () => {
  it("uses Alex's public badge and the sitter status from the spec", () => {
    expect(fuehrungszeugnisPublicBadgeLabel("2026-03-04")).toBe(
      "Führungszeugnis eingesehen am 04.03.2026",
    );
    expect(fuehrungszeugnisSitterStatusLabel("2026-03-04")).toBe(
      "Von inkludly eingesehen am 04.03.2026",
    );
  });
});
