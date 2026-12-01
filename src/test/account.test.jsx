import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";

vi.mock("../services/api", () => ({
  AUTH_TOKEN_KEY: "bokbok_auth_token",
  AUTH_USER_KEY: "bokbok_auth_user",
  getStoredAuthToken: vi.fn(() => localStorage.getItem("bokbok_auth_token") || ""),
  signUpUser: vi.fn(),
  signInUser: vi.fn(),
  getAccountDashboard: vi.fn(),
  clearAccountHistory: vi.fn(),
  deleteAccount: vi.fn(),
}));

import { getAccountDashboard, signUpUser } from "../services/api";
import { AuthProvider } from "../context/AuthContext";
import Account from "../pages/Account";
import SignIn from "../pages/SignIn";
import SignUp from "../pages/SignUp";

function renderApp(route = "/account") {
  return render(
    <HelmetProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route path="/account" element={<Account />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="/signup" element={<SignUp />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </HelmetProvider>
  );
}

describe("BokBok Optional Account, SignUp, SignIn & /account Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("shows optional account links on /account when not signed in", () => {
    renderApp("/account");
    expect(screen.getByText(/100% Optional/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign In" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Create Unique Username/i })).toBeInTheDocument();
  });

  it("allows signing up with a unique username and renders the /account dashboard", async () => {
    const fakeUser = {
      id: "u1",
      username: "unique_otter",
      stats: { roomsCreated: 2, messagesSent: 15, gamesPlayed: 4, gamesWon: 3, gamesDrawn: 0 },
      createdAt: new Date().toISOString(),
    };
    signUpUser.mockResolvedValue({
      data: { data: { token: "tok_123", user: fakeUser } },
    });
    getAccountDashboard.mockResolvedValue({
      data: {
        data: {
          user: fakeUser,
          activeHostedRooms: [
            { roomId: "room_abc123", roomName: "My VIP Lounge", isPrivate: true, isE2EE: true },
          ],
          recentRooms: [],
          recentMatches: [
            {
              code: "K9M4P2",
              gameType: "tictactoe",
              opponentName: "Guest",
              result: "win",
              scoreLine: "1-0",
            },
          ],
          gameBreakdown: { tictactoe: { played: 1, wins: 1, losses: 0, draws: 0 } },
        },
      },
    });

    renderApp("/signup");

    fireEvent.change(screen.getByLabelText(/Unique Username/i), {
      target: { value: "unique_otter" },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: "StrongPass123" },
    });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), {
      target: { value: "StrongPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));

    await waitFor(() => {
      expect(screen.getByText("@unique_otter")).toBeInTheDocument();
      expect(screen.getByText("My VIP Lounge")).toBeInTheDocument();
      expect(screen.getByText(/Tic-Tac-Toe vs Guest/i)).toBeInTheDocument();
    });
  });
});
