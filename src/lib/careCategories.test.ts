import { describe, expect, it } from "vitest";
import { DIAGNOSIS_CATEGORIES, type CareNeedType } from "./diagnosisCategories";
import {
  CARE_GROUPS,
  UNGROUPED_CARE_NEED_OVERRIDES,
  groupForCareNeed,
  groupsForCareNeeds,
} from "./careCategories";

describe("groupForCareNeed", () => {
  it("leitet jede Diagnose im Baum aus ihrer DIAGNOSIS_CATEGORIES-Gruppe ab", () => {
    for (const group of DIAGNOSIS_CATEGORIES) {
      const walk = (items: { id: CareNeedType; children?: { id: CareNeedType }[] }[]) => {
        for (const item of items) {
          expect(groupForCareNeed(item.id)).toBe(group.id);
          if (item.children) walk(item.children);
        }
      };
      walk(group.items);
    }
  });

  it("ordnet die drei bestätigten Enum-Werte über UNGROUPED_CARE_NEED_OVERRIDES zu", () => {
    expect(UNGROUPED_CARE_NEED_OVERRIDES.sozial_emotionale_stoerungen).toBe("neurodivergence");
    expect(UNGROUPED_CARE_NEED_OVERRIDES.lernbehinderungen).toBe("neurodivergence");
    expect(UNGROUPED_CARE_NEED_OVERRIDES.fehlbildungen_dysmelien).toBe("physical");
    expect(groupForCareNeed("sozial_emotionale_stoerungen")).toBe("neurodivergence");
    expect(groupForCareNeed("lernbehinderungen")).toBe("neurodivergence");
    expect(groupForCareNeed("fehlbildungen_dysmelien")).toBe("physical");
  });

  it("gibt null für unbekannte Werte zurück", () => {
    expect(groupForCareNeed("gibt_es_nicht")).toBeNull();
  });

  it("listet Gruppen einer Bedarfsliste ohne Duplikate in fester Reihenfolge", () => {
    expect(
      groupsForCareNeeds(["epilepsie", "autismus_spektrum", "hoerschaedigung_gehoerlosigkeit", "adhs"]),
    ).toEqual(["neurodivergence", "senses", "medical"]);
  });

  it("hat für jede Gruppe Icon, Form und vier Token-Klassen", () => {
    for (const id of ["neurodivergence", "physical", "senses", "medical"] as const) {
      const group = CARE_GROUPS[id];
      expect(group.icon).toBeTypeOf("object");
      expect(["kreis", "raute", "dreieck", "quadrat"]).toContain(group.shape);
      expect(group.cls.text).toContain(id);
      expect(group.cls.subtle).toContain(id);
      expect(group.cls.border).toContain(id);
      expect(group.cls.solid).toContain(id);
    }
  });
});
