import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";

vi.mock("../services/api", () => ({
  AUTH_TOKEN_KEY: "bokbok_auth_token",
  REFRESH_TOKEN_KEY: "bokbok_refresh_token",
  GUEST_TOKEN_KEY: "bokbok_guest_token",
  AUTH_USER_KEY: "bokbok_auth_user",
  ADMIN_PANEL_TOKEN_KEY: "bokbok_admin_panel_token",
  getStoredAuthToken: vi.fn(() => localStorage.getItem("bokbok_auth_token") || ""),
  getStoredRefreshToken: vi.fn(() => localStorage.getItem("bokbok_refresh_token") || ""),
  getStoredGuestToken: vi.fn(() => sessionStorage.getItem("bokbok_guest_token") || ""),
  getStoredAdminPanelToken: vi.fn(() => sessionStorage.getItem("bokbok_admin_panel_token") || ""),
  setStoredAdminPanelToken: vi.fn((tok) => {
    if (tok) sessionStorage.setItem("bokbok_admin_panel_token", tok);
    else sessionStorage.removeItem("bokbok_admin_panel_token");
  }),
  signInUser: vi.fn(),
  signOutUser: vi.fn(() => Promise.resolve()),
  refreshAuthSession: vi.fn(),
  issueGuestToken: vi.fn(() => Promise.resolve({ data: { data: { token: "guest.jwt.tok" } } })),
  getAuthMe: vi.fn(() => Promise.resolve({ data: { data: {} } })),
  adminLoginWithSecret: vi.fn(),
  adminElevateAccount: vi.fn(),
  getAdminMe: vi.fn(),
  getAdminOverview: vi.fn(),
  getAdminUsers: vi.fn(),
  getAdminUserDetail: vi.fn(),
  updateAdminUser: vi.fn(),
  deleteAdminUser: vi.fn(),
  getAdminRooms: vi.fn(),
  toggleAdminRoomLock: vi.fn(),
  extendAdminRoom: vi.fn(),
  burnAdminRoom: vi.fn(),
  getAdminMessages: vi.fn(),
  moderateAdminMessage: vi.fn(),
  getAdminArcade: vi.fn(),
  closeAdminArcadeTable: vi.fn(),
  getAdminEvents: vi.fn(),
  getAdminTokens: vi.fn(() => Promise.resolve({ data: { data: { sessions: [] } } })),
  revokeAdminToken: vi.fn(),
  runAdminCleanup: vi.fn(),
  purgeAdminEvents: vi.fn(),
  exportAdminData: vi.fn(),
}));

import {
  getAdminArcade,
  getAdminEvents,
  getAdminMe,
  getAdminMessages,
  getAdminOverview,
  getAdminRooms,
  getAdminUsers,
} from "../services/api";
import { AuthProvider } from "../context/AuthContext";
import AdminLayout from "../layout/AdminLayout";
import AdminPanel from "../pages/AdminPanel";

function renderAdmin() {
  return render(
    <HelmetProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={["/admin"]}>
          <Routes>
            <Route
              path="/admin"
              element={
                <AdminLayout>
                  <AdminPanel />
                </AdminLayout>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </HelmetProvider>
  );
}

describe("BokBok Admin Panel UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("shows only clean Admin Login page without sidebar, header menu, or mode toggle buttons when not logged in", async () => {
    renderAdmin();
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Admin Login/i })).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /^Sign In$/i })).toBeInTheDocument();
    expect(screen.queryByText(/Admin Workspace/i)).toBeNull();
    expect(screen.queryByText(/Command Console/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /Admin Account/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Admin Secret Key/i })).toBeNull();
  });

  it("renders KPIs, charts, and management tabs for verified admins", async () => {
    localStorage.setItem("bokbok_auth_token", "adm_tok");
    localStorage.setItem(
      "bokbok_auth_user",
      JSON.stringify({ id: "a1", username: "ChiefAdmin", email: "admin@example.com", role: "admin" })
    );

    getAdminMe.mockResolvedValue({
      data: { data: { actor: { type: "user", username: "ChiefAdmin" } } },
    });
    getAdminOverview.mockResolvedValue({
      data: {
        data: {
          generatedAt: new Date().toISOString(),
          live: { onlineConnections: 12, liveRoomParticipants: 7, activeRoomsCount: 3, liveArcade: { total: 2, waiting: 1, playing: 1, finished: 0 } },
          summary: {
            totalUsers: 45,
            adminUsers: 2,
            bannedUsers: 1,
            newUsersToday: 4,
            activeUsers24h: 18,
            storedMessagesCount: 320,
            hiddenMessagesCount: 2,
            reportedMessagesCount: 3,
            totalArcadeMatches: 64,
            multiplayerMatches: 40,
            botMatches: 24,
            securityEventsCount: 5,
          },
          allTimeTotals: { roomsCreated: 80, messagesSent: 1200, securityBlocks: 9 },
          charts: {
            dailySeries: [
              { date: "2026-12-01", label: "12-01", messagesSent: 50, roomsCreated: 4, arcadeMatchesPlayed: 8, usersSignedUp: 2, securityBlocks: 1 },
              { date: "2026-12-02", label: "12-02", messagesSent: 85, roomsCreated: 6, arcadeMatchesPlayed: 12, usersSignedUp: 3, securityBlocks: 0 },
            ],
            gameDistribution: [
              { gameType: "tictactoe", total: 20, multiplayer: 12, bot: 8, draws: 3 },
              { gameType: "connect4", total: 15, multiplayer: 10, bot: 5, draws: 1 },
              { gameType: "rps", total: 18, multiplayer: 11, bot: 7, draws: 2 },
              { gameType: "wordduel", total: 11, multiplayer: 7, bot: 4, draws: 0 },
            ],
            roomTemplateBreakdown: { standard: 2, confession: 1, qa: 0, game: 0 },
            roomSecurityBreakdown: { publicOpen: 2, privateStandard: 1, passcodeProtected: 1, e2ee: 1, locked: 0 },
            messageTypeBreakdown: { chat: 280, qa: 10, icebreaker: 15, poll: 8, challenge: 7, ghost: 12 },
            hourlyActivity: Array.from({ length: 24 }, (_, hour) => ({ hour, label: `${String(hour).padStart(2, "0")}:00`, messages: hour === 14 ? 22 : 2, matches: 1 })),
          },
          topPlayers: [
            { id: "u1", username: "AcePlayer", role: "user", stats: { gamesWon: 19, gamesPlayed: 24, messagesSent: 90, roomsCreated: 3 } },
          ],
          recentEvents: [
            { _id: "e1", level: "warn", category: "security", event: "REGISTERED_USERNAME_BLOCKED", detail: "Blocked guest", createdAt: new Date().toISOString() },
          ],
        },
      },
    });
    getAdminUsers.mockResolvedValue({ data: { data: { users: [{ id: "u1", username: "AcePlayer", email: "ace@example.com", role: "user", isBanned: false, stats: { roomsCreated: 3, messagesSent: 90, gamesPlayed: 24, gamesWon: 19, gamesLost: 5, gamesDrawn: 0 }, createdAt: new Date().toISOString() }], pagination: { page: 1, total: 1, totalPages: 1 } } } });
    getAdminRooms.mockResolvedValue({ data: { data: { rooms: [], pagination: { page: 1, total: 0, totalPages: 1 } } } });
    getAdminMessages.mockResolvedValue({ data: { data: { messages: [], pagination: { page: 1, total: 0, totalPages: 1 } } } });
    getAdminArcade.mockResolvedValue({ data: { data: { liveTables: [], matches: [], pagination: { page: 1, total: 0, totalPages: 1 } } } });
    getAdminEvents.mockResolvedValue({ data: { data: { events: [], pagination: { page: 1, total: 0, totalPages: 1 } } } });

    renderAdmin();

    await waitFor(() => {
      expect(screen.getByText(/Platform Activity Timeline/i)).toBeInTheDocument();
      expect(screen.getByText(/@AcePlayer/)).toBeInTheDocument();
    });
    expect(screen.getByText(/Admin Workspace/i)).toBeInTheDocument();
    expect(screen.getByText(/JWT \+ Refresh Active/i)).toBeInTheDocument();
    expect(screen.getByText(/Arcade Game Popularity/i)).toBeInTheDocument();
    expect(screen.getByText(/Peak Hours Activity/i)).toBeInTheDocument();
    expect(screen.getByText(/REGISTERED_USERNAME_BLOCKED/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Users" }));
    await waitFor(() => {
      expect(screen.getByText(/User Accounts \(1\)/i)).toBeInTheDocument();
    });
  });
});
