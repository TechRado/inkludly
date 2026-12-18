import { describe, expect, it } from "vitest";

// Regression zu #147: nwsapi 2.2.27 ruft bei ":modal" rekursiv sich selbst auf
// (rund 0,8 s pro Aufruf). floating-ui fragt das bei jeder Popover-Position ab,
// das blockierte den Worker über 60 s und vitest brach mit
// "Timeout calling onTaskUpdate" ab. Ab nwsapi 2.2.28 ist der Aufruf sofort fertig.
describe("jsdom-Selektoren für Popover", () => {
  it(":modal und :popover-open antworten schnell und ohne Treffer", () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const start = performance.now();
    for (let i = 0; i < 20; i++) {
      expect(el.matches(":modal")).toBe(false);
      expect(el.matches(":popover-open")).toBe(false);
    }
    expect(performance.now() - start).toBeLessThan(500);
    el.remove();
  });
});
