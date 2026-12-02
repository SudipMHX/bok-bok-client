import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";

vi.mock("../services/api", () => ({
  AUTH_TOKEN_KEY: "bokbok_auth_token",
  REFRESH_TOKEN_KEY: "bokbok_refresh_token",
  GUEST_TOKEN_KEY: "bokbok_guest_token",
  AUTH_USER_KEY: "bokbok_auth_user",
  getStoredAuthToken: vi.fn(() => localStorage.getItem("bokbok_auth_token") || ""),
  getStoredRefreshToken: vi.fn(() => localStorage.getItem("bokbok_refresh_token") || ""),
  getStoredGuestToken: vi.fn(() => sessionStorage.getItem("bokbok_guest_token") || ""),
  signOutUser: vi.fn(() => Promise.resolve()),
  refreshAuthSession: vi.fn(),
  issueGuestToken: vi.fn(() => Promise.resolve({ data: { data: { token: "guest.jwt.tok" } } })),
  getAuthMe: vi.fn(() => Promise.resolve({ data: { data: {} } })),
  checkUsernameAvailability: vi.fn(),
  signUpUser: vi.fn(),
  signInUser: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  getAccountDashboard: vi.fn(),
  clearAccountHistory: vi.fn(),
  deleteAccount: vi.fn(),
}));

import {
  checkUsernameAvailability,
  getAccountDashboard,
  requestPasswordReset,
  resetPassword,
  signUpUser,
} from "../services/api";
import { AuthProvider } from "../context/AuthContext";
import Account from "../pages/Account";
import SignIn from "../pages/SignIn";
import SignUp from "../pages/SignUp";
import ForgotPassword from "../pages/ForgotPassword";

function renderApp(route = "/account") {
  return render(
    <HelmetProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route path="/account" element={<Account />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </HelmetProvider>
  );
}

describe("BokBok Optional Account, Email SignUp, Forgot Password & /account Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("shows optional account links on /account when not signed in", () => {
    renderApp("/account");
    expect(screen.getByText(/100% Optional/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign In" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sign Up/i })).toBeInTheDocument();
  });

  it("allows signing up with a unique username + email and renders the /account dashboard", async () => {
    const fakeUser = {
      id: "u1",
      username: "unique_otter",
      email: "otter@example.com",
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
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: "otter@example.com" },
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
      expect(screen.getByText("otter@example.com")).toBeInTheDocument();
      expect(screen.getByText("My VIP Lounge")).toBeInTheDocument();
      expect(screen.getByText(/Tic-Tac-Toe vs Guest/i)).toBeInTheDocument();
    });
  });

  it("supports forgot password -> reset password flow", async () => {
    requestPasswordReset.mockResolvedValue({
      data: { message: "If an account with that email exists, a password reset code has been sent." },
    });
    resetPassword.mockResolvedValue({
      data: { message: "Password reset successfully. You can now sign in." },
    });

    renderApp("/forgot-password");

    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: "otter@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Reset Code/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Reset Code/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Reset Code/i), {
      target: { value: "ABCD1234" },
    });
    fireEvent.change(screen.getByLabelText(/^New Password/i), {
      target: { value: "NewSecretPass123" },
    });
    fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
      target: { value: "NewSecretPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Update Password/i }));

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /Go to Sign In/i })).toBeInTheDocument();
    });
  });

  it("checks username availability in real time on /signup", async () => {
    checkUsernameAvailability.mockImplementation(async (name) => ({
      data: { data: { available: name !== "taken_otter" } },
    }));

    renderApp("/signup");

    const usernameInput = screen.getByLabelText(/Unique Username/i);
    fireEvent.change(usernameInput, { target: { value: "taken_otter" } });

    await waitFor(() => {
      expect(screen.getByText("@taken_otter is already taken")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Create Account" })).toBeDisabled();

    fireEvent.change(usernameInput, { target: { value: "fresh_otter" } });

    await waitFor(() => {
      expect(screen.getByText("@fresh_otter is available")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Create Account" })).not.toBeDisabled();
  });
});
