import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { praxisGrund } from "./rankingGruende";

describe("praxisGrund (#78)", () => {
  it("nennt die längste eingesehene Praxis mit einem Bedarf des Kindes", () => {
    expect(
      praxisGrund(
        [
          { care_need: "autismus_spektrum", praxis_jahre: 7 },
          { care_need: "epilepsie", praxis_jahre: 9 },
        ],
        ["autismus_spektrum"],
      ),
    ).toBe("7 Jahre Praxis mit Autismus-Spektrum, Nachweis eingesehen");
  });

  it("Einzahl bei einem Jahr", () => {
    expect(praxisGrund([{ care_need: "autismus_spektrum", praxis_jahre: 1 }], ["autismus_spektrum"])).toBe(
      "1 Jahr Praxis mit Autismus-Spektrum, Nachweis eingesehen",
    );
  });

  it("kein Grund ohne passende Praxis oder unter einem Jahr", () => {
    expect(praxisGrund([{ care_need: "epilepsie", praxis_jahre: 5 }], ["autismus_spektrum"])).toBeNull();
    expect(praxisGrund([{ care_need: "autismus_spektrum", praxis_jahre: 0 }], ["autismus_spektrum"])).toBeNull();
    expect(praxisGrund([], ["autismus_spektrum"])).toBeNull();
  });

  it("enthält nie eine Punktzahl oder Prozent", () => {
    const text = praxisGrund([{ care_need: "autismus_spektrum", praxis_jahre: 3 }], ["autismus_spektrum"]) ?? "";
    expect(text).not.toMatch(/%|Punkte|Score|Trust/i);
  });
});

describe("keine zweite Ranking-Berechnung im Frontend (#78)", () => {
  it("SitterCard und SitterSuche rechnen keine Punkte", () => {
    for (const file of ["src/components/SitterCard.tsx", "src/pages/SitterSuche.tsx"]) {
      const source = readFileSync(resolve(file), "utf8");
      expect(source, file).not.toMatch(/calcTrustScore|verificationRankingPoints|experience_years \|\| 0\) \* 5/);
      expect(source, file).not.toMatch(/Trust \{/);
    }
  });
});
