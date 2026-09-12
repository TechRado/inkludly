import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Mascot } from "./Mascot";

describe("Mascot", () => {
  it("renders with the neutral pose by default", () => {
    render(<Mascot />);
    const mascot = screen.getByTestId("mascot");
    expect(mascot).toHaveAttribute("data-pose", "neutral");
  });

  it("renders the encouraging pose when requested", () => {
    render(<Mascot pose="encouraging" />);
    const mascot = screen.getByTestId("mascot");
    expect(mascot).toHaveAttribute("data-pose", "encouraging");
  });

  it("applies the requested pixel size to width and height", () => {
    render(<Mascot size={64} />);
    const mascot = screen.getByTestId("mascot");
    expect(mascot).toHaveAttribute("width", "64");
    expect(mascot).toHaveAttribute("height", "64");
  });

  it("merges a custom className onto the root svg", () => {
    render(<Mascot className="my-extra-class" />);
    const mascot = screen.getByTestId("mascot");
    expect(mascot).toHaveClass("my-extra-class");
  });
});
