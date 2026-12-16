import { describe, it, expect } from "vitest";
import {
  calculateBudget,
  formatEuro,
  CARE_BUDGETS_2026,
  OPTIMIZED_THRESHOLD,
  GEMEINSAMER_JAHRESBETRAG,
  ENTLASTUNGSBETRAG_MONTHLY,
  type Pflegegrad,
} from "./careBudgets2026";

describe("calculateBudget", () => {
  describe("defaults", () => {
    it("falls back to Pflegegrad 2 when care_level is missing", () => {
      const result = calculateBudget({});
      expect(result.pflegegeldMonthly).toBe(CARE_BUDGETS_2026[2].pflegegeld);
      expect(result.sachleistungRemainingMonthly).toBe(CARE_BUDGETS_2026[2].sachleistung);
    });

    it("treats missing uses_entlastungsbetrag as fully used (no extra budget)", () => {
      const result = calculateBudget({});
      expect(result.entlastung).toBe(0);
    });

    it("treats missing plans_verhinderungspflege as the full yearly amount available", () => {
      const result = calculateBudget({});
      expect(result.vp).toBe(GEMEINSAMER_JAHRESBETRAG);
      expect(result.vpRemaining).toBe(GEMEINSAMER_JAHRESBETRAG);
    });

    it("treats missing works_under_30h as no Rentenanspruch", () => {
      const result = calculateBudget({});
      expect(result.rente).toBe(0);
    });
  });

  describe("Pflegegrad budgets", () => {
    (Object.keys(CARE_BUDGETS_2026) as unknown as Pflegegrad[]).forEach((pg) => {
      it(`maps Pflegegrad ${pg} to its documented pflegegeld/sachleistung`, () => {
        const result = calculateBudget({ care_level: Number(pg) as Pflegegrad });
        expect(result.pflegegeldMonthly).toBe(CARE_BUDGETS_2026[pg].pflegegeld);
        expect(result.pflegegeldFullMonthly).toBe(CARE_BUDGETS_2026[pg].pflegegeld);
        expect(result.sachleistungRemainingMonthly).toBe(CARE_BUDGETS_2026[pg].sachleistung);
        expect(result.optimizedThreshold).toBe(OPTIMIZED_THRESHOLD[pg]);
      });
    });

    it("falls back to Pflegegrad 2 for an out-of-range care_level (defensive, since input is only Partial-typed)", () => {
      const result = calculateBudget({ care_level: 99 as Pflegegrad });
      expect(result.pflegegeldMonthly).toBe(CARE_BUDGETS_2026[2].pflegegeld);
    });
  });

  describe("Entlastungsbetrag", () => {
    it("adds nothing when fully used ('yes')", () => {
      const result = calculateBudget({ uses_entlastungsbetrag: "yes" });
      expect(result.entlastung).toBe(0);
    });

    it("adds half the yearly amount when 'partially' used", () => {
      const result = calculateBudget({ uses_entlastungsbetrag: "partially" });
      expect(result.entlastung).toBe((ENTLASTUNGSBETRAG_MONTHLY * 12) / 2);
    });

    it("adds the full yearly amount when 'no' (unused)", () => {
      const result = calculateBudget({ uses_entlastungsbetrag: "no" });
      expect(result.entlastung).toBe(ENTLASTUNGSBETRAG_MONTHLY * 12);
    });

    it("uses the 2026 Entlastungsbetrag of 131 EUR per month", () => {
      expect(ENTLASTUNGSBETRAG_MONTHLY).toBe(131);
      expect(calculateBudget({ uses_entlastungsbetrag: "no" }).entlastung).toBe(1572);
    });

    it("matches the 2026 Pflegegeld and Sachleistung amounts", () => {
      expect(CARE_BUDGETS_2026[2]).toMatchObject({ pflegegeld: 347, sachleistung: 796 });
      expect(CARE_BUDGETS_2026[3]).toMatchObject({ pflegegeld: 599, sachleistung: 1497 });
      expect(CARE_BUDGETS_2026[4]).toMatchObject({ pflegegeld: 800, sachleistung: 1859 });
      expect(CARE_BUDGETS_2026[5]).toMatchObject({ pflegegeld: 990, sachleistung: 2299 });
    });
  });

  describe("Verhinderungspflege / § 42a Gemeinsamer Jahresbetrag", () => {
    it("gives the full yearly amount when no VP is planned", () => {
      const result = calculateBudget({ plans_verhinderungspflege: false });
      expect(result.vp).toBe(GEMEINSAMER_JAHRESBETRAG);
    });

    it("conservatively halves (rounded) the yearly amount when VP is planned", () => {
      const result = calculateBudget({ plans_verhinderungspflege: true });
      expect(result.vp).toBe(Math.round(GEMEINSAMER_JAHRESBETRAG * 0.5));
    });
  });

  describe("externalSpent / vpRemaining", () => {
    it("subtracts already-spent VP budget from what's remaining", () => {
      const result = calculateBudget({}, 1000);
      expect(result.vpSpent).toBe(1000);
      expect(result.vpRemaining).toBe(GEMEINSAMER_JAHRESBETRAG - 1000);
    });

    it("never lets vpRemaining go negative when spending exceeds the budget", () => {
      const result = calculateBudget({}, GEMEINSAMER_JAHRESBETRAG + 500);
      expect(result.vpRemaining).toBe(0);
    });

    it("clamps a negative externalSpent to zero rather than inflating the budget", () => {
      const result = calculateBudget({}, -200);
      expect(result.vpSpent).toBe(0);
      expect(result.vpRemaining).toBe(GEMEINSAMER_JAHRESBETRAG);
    });
  });

  describe("total", () => {
    it("is entlastung + vpRemaining, not the full vp", () => {
      const result = calculateBudget({ uses_entlastungsbetrag: "no" }, 1000);
      expect(result.total).toBe(result.entlastung + result.vpRemaining);
      expect(result.total).not.toBe(result.entlastung + result.vp);
    });
  });

  describe("rente (Rentenversicherungsanspruch)", () => {
    it("is 1 (boolean-like), never a Euro amount, when working under 30h", () => {
      const result = calculateBudget({ works_under_30h: true });
      expect(result.rente).toBe(1);
    });

    it("is 0 when not working under 30h", () => {
      const result = calculateBudget({ works_under_30h: false });
      expect(result.rente).toBe(0);
    });
  });

  describe("fields the platform no longer computes (babysitter-only, no Pflegedienst logic)", () => {
    it("always reports umwandlung as 0 and combinationActive as false", () => {
      const result = calculateBudget({ care_level: 5 });
      expect(result.umwandlung).toBe(0);
      expect(result.combinationActive).toBe(false);
      expect(result.sachleistungUsedMonthly).toBe(0);
    });
  });
});

describe("formatEuro", () => {
  it("formats whole Euro amounts with German grouping and no decimals", () => {
    expect(formatEuro(3539)).toContain("3.539");
    expect(formatEuro(3539)).toContain("€");
    expect(formatEuro(3539)).not.toMatch(/,\d/); // no cents shown
  });

  it("formats zero without throwing", () => {
    expect(formatEuro(0)).toContain("0");
  });
});
