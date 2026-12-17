import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ChildSkillsPicker, SitterSkillsAnswers } from "./SpecialSkillsPicker";
import { SPECIAL_SKILLS_OPTIONS } from "@/lib/matchingCatalog";

const UK = "unterstuetzte_kommunikation_uk";
const LT = "lagerung_transfer";

describe("SpecialSkillsPicker (#76)", () => {
  it("shows the same names in the same order for parents and sitters", () => {
    const { container: parent } = render(<ChildSkillsPicker selected={[]} onChange={() => {}} />);
    const parentLabels = [...parent.querySelectorAll("button")].map((b) => b.textContent);
    const { container: sitter } = render(<SitterSkillsAnswers answers={{}} onChange={() => {}} />);
    const sitterLabels = [...sitter.querySelectorAll("li > span")].map((s) => s.textContent);
    const catalog = SPECIAL_SKILLS_OPTIONS.map((s) => s.label);
    expect(parentLabels).toEqual(catalog);
    expect(sitterLabels).toEqual(catalog);
  });

  it("parents pick skills, result stays in catalog order", () => {
    const onChange = vi.fn();
    render(<ChildSkillsPicker selected={[LT]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Unterstützte Kommunikation (UK)" }));
    expect(onChange).toHaveBeenCalledWith([UK, LT]);
  });

  it("sitters answer 'mache ich nicht' and can take it back", () => {
    const onChange = vi.fn();
    const { rerender } = render(<SitterSkillsAnswers answers={{}} onChange={onChange} />);
    const row = screen.getByRole("group", { name: "Lagerung & Transfer" });
    fireEvent.click(within(row).getByRole("button", { name: "mache ich nicht" }));
    expect(onChange).toHaveBeenLastCalledWith({ [LT]: "nicht" });

    rerender(<SitterSkillsAnswers answers={{ [LT]: "nicht" }} onChange={onChange} />);
    const again = screen.getByRole("group", { name: "Lagerung & Transfer" });
    expect(within(again).getByRole("button", { name: "mache ich nicht" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(again).getByRole("button", { name: "mache ich nicht" }));
    expect(onChange).toHaveBeenLastCalledWith({});
  });
});
