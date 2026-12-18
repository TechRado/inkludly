import { describe, expect, it } from "vitest";
import {
  KENNENLERNEN_HINWEIS,
  KENNENLERNEN_PASST_NICHT,
  kennenlernenSchritt,
  type Kennenlernen,
} from "./kennenlernen";

const JETZT = new Date("2026-12-17T12:00:00Z");
const basis: Kennenlernen = {
  id: "k1",
  parent_id: "p1",
  sitter_profile_id: "s1",
  termin: "2026-12-18T10:00:00Z",
  vorgeschlagen_von: "eltern",
  status: "angefragt",
  meine_seite: "eltern",
  meine_antwort: null,
  ergebnis: "offen",
  gegenueber_name: "Mia Beispiel",
};

describe("kennenlernenSchritt (#81)", () => {
  it("ohne Kennenlernen oder nach Absage: anfragen", () => {
    expect(kennenlernenSchritt(null, JETZT)).toBe("anfragen");
    expect(kennenlernenSchritt({ ...basis, status: "abgesagt" }, JETZT)).toBe("anfragen");
  });

  it("eigener Vorschlag wartet, fremder Vorschlag will eine Antwort", () => {
    expect(kennenlernenSchritt(basis, JETZT)).toBe("warten_auf_antwort");
    expect(kennenlernenSchritt({ ...basis, meine_seite: "sitter" }, JETZT)).toBe("antworten");
    expect(kennenlernenSchritt({ ...basis, vorgeschlagen_von: "sitter" }, JETZT)).toBe("antworten");
  });

  it("vereinbart: erst Termin, dann Passt es?, dann warten", () => {
    const v = { ...basis, status: "vereinbart" as const };
    expect(kennenlernenSchritt(v, JETZT)).toBe("termin_steht");
    const vorbei = { ...v, termin: "2026-12-16T10:00:00Z" };
    expect(kennenlernenSchritt(vorbei, JETZT)).toBe("passt_es");
    expect(kennenlernenSchritt({ ...vorbei, meine_antwort: true }, JETZT)).toBe("warten_auf_andere");
    expect(kennenlernenSchritt({ ...vorbei, meine_antwort: false }, JETZT)).toBe("warten_auf_andere");
  });

  it("Ergebnis geht vor", () => {
    expect(kennenlernenSchritt({ ...basis, status: "vereinbart", ergebnis: "passt" }, JETZT)).toBe("passt");
    expect(kennenlernenSchritt({ ...basis, status: "vereinbart", ergebnis: "passt_nicht" }, JETZT)).toBe(
      "passt_nicht",
    );
  });
});

describe("Texte (#81)", () => {
  it("sagen klar unbezahlt und ein Elternteil ist dabei", () => {
    expect(KENNENLERNEN_HINWEIS).toBe("Ein Elternteil ist die ganze Zeit dabei. Etwa 30 bis 60 Minuten. Unbezahlt.");
    expect(KENNENLERNEN_PASST_NICHT).toBe("Es hat diesmal nicht gepasst.");
  });
});
