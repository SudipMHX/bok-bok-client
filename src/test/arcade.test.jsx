import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";

vi.mock("../services/api", () => ({
  AUTH_TOKEN_KEY: "bokbok_auth_token",
  REFRESH_TOKEN_KEY: "bokbok_refresh_token",
  GUEST_TOKEN_KEY: "bokbok_guest_token",
  AUTH_USER_KEY: "bokbok_auth_user",
  getArcadeTables: vi.fn(() => Promise.resolve({ data: { data: [] } })),
  getArcadeTable: vi.fn(),
  createArcadeTable: vi.fn(),
  getStoredAuthToken: vi.fn(() => localStorage.getItem("bokbok_auth_token") || ""),
  getStoredRefreshToken: vi.fn(() => localStorage.getItem("bokbok_refresh_token") || ""),
  getStoredGuestToken: vi.fn(() => sessionStorage.getItem("bokbok_guest_token") || ""),
  signOutUser: vi.fn(() => Promise.resolve()),
  refreshAuthSession: vi.fn(),
  issueGuestToken: vi.fn(() => Promise.resolve({ data: { data: { token: "guest.jwt.tok" } } })),
  getAuthMe: vi.fn(() => Promise.resolve({ data: { data: {} } })),
  recordBotArcadeResult: vi.fn(() => Promise.resolve({ data: { data: {} } })),
  recordGuestBotMatch: vi.fn(() => Promise.resolve({ data: { data: null } })),
}));

vi.mock("socket.io-client", () => ({
  io: vi.fn(() => ({
    connected: false,
    on: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
  })),
}));

import { createArcadeTable, getArcadeTable, recordBotArcadeResult } from "../services/api";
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

  it("renders Connect Four, RPS Arena, and Word Duel bot games with interactive moves", async () => {
    // Connect Four vs Bot
    const c4 = renderArcade("/arcade/bot-connect4");
    const c4Slot = await screen.findByLabelText("Column 1 Row 6");
    fireEvent.click(c4Slot);
    c4.unmount();

    // RPS vs Bot
    const rps = renderArcade("/arcade/bot-rps");
    const rockBtn = await screen.findByRole("button", { name: /Rock/i });
    fireEvent.click(rockBtn);
    await waitFor(() => {
      expect(screen.getByText(/Round 1 Reveal/i)).toBeInTheDocument();
    });
    rps.unmount();

    // Word Duel vs Bot
    const wd = renderArcade("/arcade/bot-wordduel");
    const cBtn = await screen.findByRole("button", { name: "C" });
    fireEvent.click(cBtn);
    fireEvent.click(screen.getByRole("button", { name: "R" }));
    fireEvent.click(screen.getByRole("button", { name: "A" }));
    fireEvent.click(screen.getByRole("button", { name: "N" }));
    fireEvent.click(screen.getByRole("button", { name: "E" }));
    fireEvent.click(screen.getByRole("button", { name: "ENTER" }));
    await waitFor(() => {
      expect(screen.getAllByText("C").length).toBeGreaterThanOrEqual(1);
    });
    wd.unmount();
  });

  it("records a vs-Bot win to the signed-in user's account stats", async () => {
    localStorage.setItem("bokbok_auth_token", "tok_win_1");
    localStorage.setItem(
      "bokbok_auth_user",
      JSON.stringify({ id: "u1", username: "WinnerUser", email: "w@example.com" })
    );
    const randSpy = vi.spyOn(Math, "random").mockReturnValue(0);
    recordBotArcadeResult.mockResolvedValue({
      data: {
        data: {
          user: {
            id: "u1",
            username: "WinnerUser",
            email: "w@example.com",
            stats: { roomsCreated: 0, messagesSent: 0, gamesPlayed: 1, gamesWon: 1, gamesDrawn: 0 },
          },
        },
      },
    });

    try {
      renderArcade("/arcade/bot-wordduel");
      const aBtn = await screen.findByRole("button", { name: "A" });
      fireEvent.click(aBtn);
      fireEvent.click(screen.getByRole("button", { name: "P" }));
      fireEvent.click(screen.getByRole("button", { name: "P" }));
      fireEvent.click(screen.getByRole("button", { name: "L" }));
      fireEvent.click(screen.getByRole("button", { name: "E" }));
      fireEvent.click(screen.getByRole("button", { name: "ENTER" }));

      await waitFor(() => {
        expect(screen.getByText(/You Won the Round!/i)).toBeInTheDocument();
        expect(recordBotArcadeResult).toHaveBeenCalledWith(
          expect.objectContaining({
            gameType: "wordduel",
            result: "win",
            scoreLine: "1-0",
          })
        );
      });
    } finally {
      randSpy.mockRestore();
    }
  });

  it("hides player name input and Shuffle button when user is signed in", async () => {
    localStorage.setItem("bokbok_auth_token", "tok_signed");
    localStorage.setItem(
      "bokbok_auth_user",
      JSON.stringify({ id: "u1", username: "LockedHero", email: "h@example.com" })
    );

    renderArcade("/arcade");
    await waitFor(() => {
      expect(screen.getByText("@LockedHero")).toBeInTheDocument();
    });
    expect(screen.queryByLabelText(/Player Name/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Shuffle$/i })).toBeNull();
  });
});
