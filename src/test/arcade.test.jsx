import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";

vi.mock("../services/api", () => ({
  getArcadeTables: vi.fn(() => Promise.resolve({ data: { data: [] } })),
  getArcadeTable: vi.fn(),
  createArcadeTable: vi.fn(),
  getStoredAuthToken: vi.fn(() => ""),
}));

vi.mock("socket.io-client", () => ({
  io: vi.fn(() => ({
    connected: false,
    on: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
  })),
}));

import { createArcadeTable, getArcadeTable } from "../services/api";
import { AuthProvider } from "../context/AuthContext";
import Arcade from "../pages/Arcade";
import ArcadeTable from "../pages/ArcadeTable";

function renderArcade(initialRoute = "/arcade") {
  return render(
    <HelmetProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <Routes>
            <Route path="/arcade" element={<Arcade />} />
            <Route path="/arcade/:id" element={<ArcadeTable />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </HelmetProvider>
  );
}

describe("BokBok Arcade & /arcade/:id Table Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("renders all 4 popular multiplayer games without requiring login", async () => {
    renderArcade("/arcade");
    await waitFor(() => {
      expect(screen.getByText("Tic-Tac-Toe")).toBeInTheDocument();
    });
    expect(screen.getByText("Connect Four")).toBeInTheDocument();
    expect(screen.getByText("Rock Paper Scissors")).toBeInTheDocument();
    expect(screen.getByText("Word Duel")).toBeInTheDocument();
    expect(screen.getByLabelText(/Player Name/i)).toBeInTheDocument();
  });

  it("navigates to /arcade/bot-tictactoe and plays Tic-Tac-Toe vs Bot without login", async () => {
    renderArcade("/arcade");
    const vsBotButtons = screen.getAllByRole("button", { name: "vs Bot" });
    fireEvent.click(vsBotButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Your Turn \(X\)/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText("Cell 1"));
    expect(screen.getByLabelText("Cell 1 (X)")).toHaveTextContent("X");

    fireEvent.click(screen.getByRole("button", { name: "Leave Table" }));
    await waitFor(() => {
      expect(screen.getByText("Open Tables")).toBeInTheDocument();
    });
  });

  it("creates a table via Invite Friend and navigates to /arcade/:id", async () => {
    createArcadeTable.mockResolvedValue({
      data: { data: { code: "ABC123", gameType: "connect4" } },
    });
    getArcadeTable.mockResolvedValue({
      data: { data: { code: "ABC123", gameType: "connect4", hostName: "Guest" } },
    });

    renderArcade("/arcade");
    const inviteBtns = screen.getAllByRole("button", { name: "Invite Friend" });
    fireEvent.click(inviteBtns[1]);

    await waitFor(() => {
      expect(createArcadeTable).toHaveBeenCalled();
      expect(getArcadeTable).toHaveBeenCalledWith("ABC123");
    });
  });

  it("shows invited player prompt on /arcade/:id when visiting an invite link without a saved name", async () => {
    getArcadeTable.mockResolvedValue({
      data: {
        data: { code: "INV999", gameType: "rps", hostName: "HostUser" },
      },
    });

    renderArcade("/arcade/INV999");

    await waitFor(() => {
      expect(screen.getByText(/You're invited to play/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/HostUser is waiting at this table/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Join Game Table/i })).toBeInTheDocument();
  });
});
