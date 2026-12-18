import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const rpc = vi.fn();
let currentUser: { id: string } | null = { id: "u-eltern" };

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: currentUser }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import MeldenButton from "./MeldenButton";

describe("MeldenButton", () => {
  beforeEach(() => {
    rpc.mockReset();
    rpc.mockResolvedValue({ data: "id", error: null });
    currentUser = { id: "u-eltern" };
  });

  it("zeigt nichts ohne Login und nicht für das eigene Profil", () => {
    currentUser = null;
    const { container, rerender } = render(<MeldenButton reportedUserId="u-sitter" context="profil" />);
    expect(container).toBeEmptyDOMElement();
    currentUser = { id: "u-sitter" };
    rerender(<MeldenButton reportedUserId="u-sitter" context="profil" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("senden erst nach Wahl eines Grundes, mit Gespräch im Chat", async () => {
    render(<MeldenButton reportedUserId="u-sitter" context="chat" conversationId="c-1" />);
    fireEvent.click(screen.getByRole("button", { name: /Melden/ }));
    const senden = screen.getByRole("button", { name: "Meldung senden" });
    expect(senden).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Sorge um die Sicherheit eines Kindes"));
    fireEvent.click(senden);
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(1));
    expect(rpc).toHaveBeenCalledWith("melden", {
      _reported_user_id: "u-sitter",
      _context: "chat",
      _reason: "sicherheit_kind",
      _details: "",
      _conversation_id: "c-1",
    });
  });

  it("vom Profil ohne Gesprächs-ID", async () => {
    render(<MeldenButton reportedUserId="u-sitter" context="profil" conversationId="c-1" />);
    fireEvent.click(screen.getByRole("button", { name: /Melden/ }));
    fireEvent.click(screen.getByLabelText("Unangemessenes Verhalten"));
    fireEvent.click(screen.getByRole("button", { name: "Meldung senden" }));
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(rpc.mock.calls[0][1]._conversation_id).toBeNull();
  });
});
