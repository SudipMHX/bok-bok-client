import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import {
  burnAdminRoom,
  closeAdminArcadeTable,
  deleteAdminUser,
  exportAdminData,
  extendAdminRoom,
  getAdminArcade,
  getAdminEvents,
  getAdminMe,
  getAdminMessages,
  getAdminOverview,
  getAdminRooms,
  getAdminTokens,
  getAdminUserDetail,
  getAdminUsers,
  moderateAdminMessage,
  purgeAdminEvents,
  revokeAdminToken,
  runAdminCleanup,
  signInUser,
  toggleAdminRoomLock,
  updateAdminUser,
} from "../services/api";
import { useAuth } from "../context/useAuth";
import {
  DonutBreakdownChart,
  GroupedBarChart,
  HorizontalMeterList,
  HourlyBarChart,
  TrendAreaChart,
} from "../components/admin/AdminCharts";
import { ARCADE_CATALOG } from "../components/arcade/arcadeConstants";

const TABS = [
  { id: "overview", label: "Overview & Charts" },
  { id: "users", label: "Users" },
  { id: "rooms", label: "Rooms" },
  { id: "messages", label: "Moderation" },
  { id: "arcade", label: "Arcade & Matches" },
  { id: "logs", label: "Logs & Maintenance" },
];

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  return `${min}m ${sec % 60}s`;
}

function downloadFile(filename, content, mime = "application/json") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const AdminPanel = () => {
  const { user, token, setSession } = useAuth();
  const [authorized, setAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [actorLabel, setActorLabel] = useState("");

  // Gate form states
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [gateBusy, setGateBusy] = useState(false);
  const [gateError, setGateError] = useState("");

  // Dashboard state
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") || "overview";
  const activeTab = TABS.some((t) => t.id === rawTab) ? rawTab : "overview";
  const setActiveTab = useCallback(
    (tabId) => {
      setSearchParams({ tab: tabId });
    },
    [setSearchParams]
  );
  const [days, setDays] = useState(14);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [overview, setOverview] = useState(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [banner, setBanner] = useState({ type: "", text: "" });

  // Users tab
  const [usersData, setUsersData] = useState({ users: [], pagination: { page: 1, total: 0, totalPages: 1 } });
  const [userSearch, setUserSearch] = useState("");
  const [userRole, setUserRole] = useState("all");
  const [userStatus, setUserStatus] = useState("all");
  const [userSort, setUserSort] = useState("newest");
  const [userPage, setUserPage] = useState(1);
  const [inspectedUser, setInspectedUser] = useState(null);

  // Rooms tab
  const [roomsData, setRoomsData] = useState({ rooms: [], pagination: { page: 1, total: 0, totalPages: 1 } });
  const [roomSearch, setRoomSearch] = useState("");
  const [roomStatus, setRoomStatus] = useState("active");
  const [roomVisibility, setRoomVisibility] = useState("all");
  const [roomTemplate, setRoomTemplate] = useState("all");
  const [roomPage, setRoomPage] = useState(1);

  // Moderation / Messages tab
  const [msgsData, setMsgsData] = useState({ messages: [], pagination: { page: 1, total: 0, totalPages: 1 } });
  const [msgFilter, setMsgFilter] = useState("all");
  const [msgRoomFilter, setMsgRoomFilter] = useState("");
  const [msgSearch, setMsgSearch] = useState("");
  const [msgPage, setMsgPage] = useState(1);

  // Arcade tab
  const [arcadeData, setArcadeData] = useState({
    liveTables: [],
    matches: [],
    pagination: { page: 1, total: 0, totalPages: 1 },
  });
  const [arcadeGameFilter, setArcadeGameFilter] = useState("all");
  const [arcadeModeFilter, setArcadeModeFilter] = useState("all");
  const [arcadeSearch, setArcadeSearch] = useState("");
  const [arcadePage, setArcadePage] = useState(1);

  // Events & Active JWT Sessions tab
  const [eventsData, setEventsData] = useState({ events: [], pagination: { page: 1, total: 0, totalPages: 1 } });
  const [activeSessions, setActiveSessions] = useState([]);
  const [eventLevel, setEventLevel] = useState("all");
  const [eventCategory, setEventCategory] = useState("all");
  const [eventSearch, setEventSearch] = useState("");
  const [eventPage, setEventPage] = useState(1);

  const notify = (type, text) => {
    setBanner({ type, text });
  };

  const verifyAccess = useCallback(async () => {
    if (!token || user?.role !== "admin") {
      setAuthorized(false);
      setCheckingAuth(false);
      return;
    }
    try {
      setCheckingAuth(true);
      const res = await getAdminMe();
      setAuthorized(true);
      setActorLabel(res.data?.data?.actor?.username || user?.username || "Admin");
    } catch {
      setAuthorized(false);
    } finally {
      setCheckingAuth(false);
    }
  }, [token, user?.username, user?.role]);

  useEffect(() => {
    verifyAccess();
  }, [verifyAccess]);

  const loadOverview = useCallback(async () => {
    if (!authorized) return;
    try {
      setLoadingOverview(true);
      const res = await getAdminOverview(days);
      setOverview(res.data?.data || null);
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to load admin overview.");
    } finally {
      setLoadingOverview(false);
    }
  }, [authorized, days]);

  const loadUsers = useCallback(async () => {
    if (!authorized) return;
    try {
      const res = await getAdminUsers({
        search: userSearch || undefined,
        role: userRole,
        status: userStatus,
        sort: userSort,
        page: userPage,
        limit: 20,
      });
      setUsersData(res.data?.data || { users: [], pagination: { page: 1, total: 0, totalPages: 1 } });
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to load users.");
    }
  }, [authorized, userSearch, userRole, userStatus, userSort, userPage]);

  const loadRooms = useCallback(async () => {
    if (!authorized) return;
    try {
      const res = await getAdminRooms({
        search: roomSearch || undefined,
        status: roomStatus,
        visibility: roomVisibility,
        template: roomTemplate,
        page: roomPage,
        limit: 20,
      });
      setRoomsData(res.data?.data || { rooms: [], pagination: { page: 1, total: 0, totalPages: 1 } });
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to load rooms.");
    }
  }, [authorized, roomSearch, roomStatus, roomVisibility, roomTemplate, roomPage]);

  const loadMessages = useCallback(async () => {
    if (!authorized) return;
    try {
      const res = await getAdminMessages({
        filter: msgFilter,
        roomId: msgRoomFilter || undefined,
        search: msgSearch || undefined,
        page: msgPage,
        limit: 25,
      });
      setMsgsData(res.data?.data || { messages: [], pagination: { page: 1, total: 0, totalPages: 1 } });
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to load messages.");
    }
  }, [authorized, msgFilter, msgRoomFilter, msgSearch, msgPage]);

  const loadArcade = useCallback(async () => {
    if (!authorized) return;
    try {
      const res = await getAdminArcade({
        gameType: arcadeGameFilter,
        mode: arcadeModeFilter,
        search: arcadeSearch || undefined,
        page: arcadePage,
        limit: 20,
      });
      setArcadeData(
        res.data?.data || { liveTables: [], matches: [], pagination: { page: 1, total: 0, totalPages: 1 } }
      );
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to load arcade data.");
    }
  }, [authorized, arcadeGameFilter, arcadeModeFilter, arcadeSearch, arcadePage]);

  const loadEvents = useCallback(async () => {
    if (!authorized) return;
    try {
      const [evRes, tokRes] = await Promise.all([
        getAdminEvents({
          level: eventLevel,
          category: eventCategory,
          search: eventSearch || undefined,
          page: eventPage,
          limit: 30,
        }),
        typeof getAdminTokens === "function" ? getAdminTokens() : Promise.resolve({ data: { data: { sessions: [] } } }),
      ]);
      setEventsData(evRes.data?.data || { events: [], pagination: { page: 1, total: 0, totalPages: 1 } });
      setActiveSessions(tokRes?.data?.data?.sessions || []);
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to load system logs.");
    }
  }, [authorized, eventLevel, eventCategory, eventSearch, eventPage]);

  useEffect(() => {
    if (!authorized) return;
    loadOverview();
  }, [authorized, loadOverview]);

  useEffect(() => {
    if (!authorized) return;
    if (activeTab === "users") loadUsers();
    else if (activeTab === "rooms") loadRooms();
    else if (activeTab === "messages") loadMessages();
    else if (activeTab === "arcade") loadArcade();
    else if (activeTab === "logs") loadEvents();
  }, [authorized, activeTab, loadUsers, loadRooms, loadMessages, loadArcade, loadEvents]);

  useEffect(() => {
    if (!authorized || !autoRefresh) return undefined;
    const id = setInterval(() => {
      loadOverview();
      if (activeTab === "users") loadUsers();
      else if (activeTab === "rooms") loadRooms();
      else if (activeTab === "messages") loadMessages();
      else if (activeTab === "arcade") loadArcade();
      else if (activeTab === "logs") loadEvents();
    }, 15_000);
    return () => clearInterval(id);
  }, [authorized, autoRefresh, activeTab, loadOverview, loadUsers, loadRooms, loadMessages, loadArcade, loadEvents]);

  const refreshActiveTab = () => {
    loadOverview();
    if (activeTab === "users") loadUsers();
    else if (activeTab === "rooms") loadRooms();
    else if (activeTab === "messages") loadMessages();
    else if (activeTab === "arcade") loadArcade();
    else if (activeTab === "logs") loadEvents();
  };

  // Gate handler
  const handleAdminAccountSignIn = async (e) => {
    e.preventDefault();
    setGateError("");
    try {
      setGateBusy(true);
      const res = await signInUser({ identifier: loginIdentifier.trim(), password: loginPassword });
      const data = res.data?.data;
      if (data?.token && data?.user) {
        setSession(data.token, data.user, data.refreshToken);
        if (data.user.role !== "admin") {
          setGateError("Signed in, but this account does not have Admin role.");
        }
      }
    } catch (err) {
      setGateError(err.response?.data?.message || "Failed to sign in.");
    } finally {
      setGateBusy(false);
    }
  };

  const handleRevokeSession = async (tokenId) => {
    try {
      await revokeAdminToken(tokenId);
      notify("success", "JWT session revoked.");
      loadEvents();
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to revoke session.");
    }
  };

  // Action handlers
  const handleInspectUser = async (userId) => {
    try {
      const res = await getAdminUserDetail(userId);
      setInspectedUser(res.data?.data || null);
    } catch (err) {
      notify("error", err.response?.data?.message || "Unable to load user details.");
    }
  };

  const handleUserMutation = async (userId, payload, successMsg) => {
    try {
      await updateAdminUser(userId, payload);
      notify("success", successMsg);
      loadUsers();
      loadOverview();
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to update user.");
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Permanently delete @${u.username}?`)) return;
    try {
      await deleteAdminUser(u.id);
      notify("success", `Deleted @${u.username}.`);
      loadUsers();
      loadOverview();
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to delete user.");
    }
  };

  const handleToggleLock = async (room) => {
    try {
      await toggleAdminRoomLock(room.roomId, !room.isLocked);
      notify("success", `${room.roomName} ${room.isLocked ? "unlocked" : "locked"}.`);
      loadRooms();
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to update room lock.");
    }
  };

  const handleExtendRoom = async (room, hours) => {
    try {
      await extendAdminRoom(room.roomId, hours);
      notify("success", `Extended ${room.roomName} by +${hours}h.`);
      loadRooms();
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to extend room.");
    }
  };

  const handleBurnRoom = async (room) => {
    if (!window.confirm(`Burn room "${room.roomName}" and purge all its messages?`)) return;
    try {
      await burnAdminRoom(room.roomId);
      notify("success", `Burned "${room.roomName}".`);
      loadRooms();
      loadOverview();
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to burn room.");
    }
  };

  const handleModerateMsg = async (msgId, action) => {
    try {
      await moderateAdminMessage(msgId, action);
      notify("success", `Message ${action}d.`);
      loadMessages();
      loadOverview();
    } catch (err) {
      notify("error", err.response?.data?.message || "Moderation action failed.");
    }
  };

  const handleCloseTable = async (code) => {
    try {
      await closeAdminArcadeTable(code);
      notify("success", `Closed arcade table #${code}.`);
      loadArcade();
      loadOverview();
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to close table.");
    }
  };

  const handleRunCleanup = async () => {
    try {
      const res = await runAdminCleanup();
      notify("success", res.data?.message || "Cleanup completed.");
      refreshActiveTab();
    } catch (err) {
      notify("error", err.response?.data?.message || "Cleanup failed.");
    }
  };

  const handlePurgeLogs = async () => {
    try {
      const res = await purgeAdminEvents(30);
      notify("success", res.data?.message || "Old logs purged.");
      loadEvents();
    } catch (err) {
      notify("error", err.response?.data?.message || "Failed to purge logs.");
    }
  };

  const handleExportJson = async () => {
    try {
      const res = await exportAdminData();
      const payload = res.data?.data;
      downloadFile(
        `bokbok-admin-export-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(payload, null, 2)
      );
      notify("success", "Full JSON snapshot downloaded.");
    } catch (err) {
      notify("error", err.response?.data?.message || "Export failed.");
    }
  };

  const handleExportUsersCsv = () => {
    const rows = [
      ["Username", "Email", "Role", "Status", "Rooms", "Messages", "Played", "Won", "Lost", "Drawn", "Created"],
      ...(usersData.users || []).map((u) => [
        u.username,
        u.email,
        u.role,
        u.isBanned ? "suspended" : "active",
        u.stats?.roomsCreated || 0,
        u.stats?.messagesSent || 0,
        u.stats?.gamesPlayed || 0,
        u.stats?.gamesWon || 0,
        u.stats?.gamesLost || 0,
        u.stats?.gamesDrawn || 0,
        u.createdAt ? new Date(u.createdAt).toISOString() : "",
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadFile(`bokbok-users-${new Date().toISOString().slice(0, 10)}.csv`, csv, "text/csv");
  };

  if (checkingAuth) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center">
        <div className="nb-card px-8 py-6 flex items-center gap-3">
          <span className="nb-spinner" />
          <span className="font-bold text-sm uppercase">Verifying Admin Access...</span>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center px-3 py-12">
        <Helmet>
          <title>Admin Login — BokBok</title>
        </Helmet>
        <div className="nb-card-lg max-w-md w-full p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="nb-badge bg-[#FF5252] text-black border-black">Admin Only</span>
            <Link to="/" className="text-xs font-bold underline">
              Back Home
            </Link>
          </div>
          <h1 className="text-3xl font-bold mb-2">
            <span className="inline-block bg-[#FFEB3B] px-2.5 py-0.5 border-[3px] border-black shadow-[3px_3px_0px_#000]">
              Admin Login
            </span>
          </h1>
          <p className="text-sm opacity-80 mb-5">
            {user && user.role !== "admin"
              ? `Currently signed in as @${user.username} (role: ${user.role || "user"}). Sign in with an Admin account to continue.`
              : "Sign in with your Admin username or email and password."}
          </p>

          <form onSubmit={handleAdminAccountSignIn} className="flex flex-col gap-3">
            <div>
              <label htmlFor="adm-id" className="block text-xs font-bold mb-1">
                Username or Email
              </label>
              <input
                id="adm-id"
                type="text"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                placeholder="SudipMHX or sudipmhx@gmail.com"
                required
                className="nb-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="adm-pw" className="block text-xs font-bold mb-1">
                Password
              </label>
              <input
                id="adm-pw"
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter password"
                required
                minLength={8}
                className="nb-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            {gateError && (
              <div role="alert" className="p-2.5 bg-[#FF5252] border-2 border-black text-xs font-bold">
                {gateError}
              </div>
            )}
            <button type="submit" disabled={gateBusy} className="nb-btn nb-btn-yellow py-3 text-sm mt-1">
              {gateBusy ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const live = overview?.live || {};
  const summary = overview?.summary || {};
  const allTime = overview?.allTimeTotals || {};
  const charts = overview?.charts || {};
  const tplMap = charts.roomTemplateBreakdown || {};
  const secMap = charts.roomSecurityBreakdown || {};
  const msgMap = charts.messageTypeBreakdown || {};

  return (
    <div className="max-w-7xl mx-auto pb-10">
      <Helmet>
        <title>Admin Command Center — BokBok</title>
      </Helmet>

      {/* Top Command Header */}
      <section className="nb-card-lg p-5 sm:p-7 mb-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="nb-badge bg-[#4CAF50] text-black border-black">
              <span className="w-2 h-2 bg-black inline-block" />
              Live Command Center
            </span>
            <span className="nb-badge bg-white text-black border-black">
              Operator: {actorLabel}
            </span>
            {overview?.generatedAt && (
              <span className="text-[11px] font-mono font-bold opacity-70">
                Updated {new Date(overview.generatedAt).toLocaleTimeString()}
              </span>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold">
            BokBok{" "}
            <span className="inline-block bg-[#FFEB3B] px-3 py-0.5 border-[3px] border-black shadow-[4px_4px_0px_#000]">
              Admin Panel
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Chart timeframe"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="nb-input px-3 py-2 text-xs font-bold"
          >
            <option value={7}>Last 7 Days</option>
            <option value={14}>Last 14 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>

          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`nb-btn px-3 py-2 text-xs ${autoRefresh ? "nb-btn-green" : "nb-btn-white"}`}
          >
            {autoRefresh ? "Auto-Refresh: ON (15s)" : "Auto-Refresh: OFF"}
          </button>

          <button
            type="button"
            onClick={refreshActiveTab}
            disabled={loadingOverview}
            className="nb-btn nb-btn-yellow px-3.5 py-2 text-xs"
          >
            {loadingOverview ? "Refreshing..." : "Refresh"}
          </button>

          <button type="button" onClick={handleRunCleanup} className="nb-btn nb-btn-orange px-3.5 py-2 text-xs">
            Run Cleanup
          </button>

          <button type="button" onClick={handleExportJson} className="nb-btn nb-btn-blue px-3.5 py-2 text-xs">
            Export JSON
          </button>
        </div>
      </section>

      {banner.text && (
        <div
          role="alert"
          className={`mb-5 p-3 border-[3px] border-black font-bold text-xs sm:text-sm flex items-center justify-between gap-2 ${
            banner.type === "error" ? "bg-[#FF5252]" : "bg-[#4CAF50]"
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner({ type: "", text: "" })} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      {/* <nav aria-label="Admin sections" className="flex flex-wrap gap-2 mb-6">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`nb-btn px-4 py-2 text-xs sm:text-sm ${
              activeTab === t.id ? "nb-btn-yellow" : "nb-btn-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav> */}

      {/* ── TAB 1: OVERVIEW & CHARTS ─────────────────────────────────────────── */}
      {activeTab === "overview" && (
        <div className="flex flex-col gap-6">
          {/* KPI Grid */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              {
                label: "Live Socket Connections",
                val: live.onlineConnections ?? 0,
                sub: `${live.liveRoomParticipants ?? 0} in chat rooms`,
                bg: "bg-[#4CAF50]",
              },
              {
                label: "Active Chat Rooms",
                val: live.activeRoomsCount ?? 0,
                sub: `${allTime.roomsCreated ?? 0} created all-time`,
                bg: "bg-[#FFEB3B]",
              },
              {
                label: "Registered Users",
                val: summary.totalUsers ?? 0,
                sub: `${summary.activeUsers24h ?? 0} active 24h · ${summary.newUsersToday ?? 0} today`,
                bg: "bg-[#2196F3]",
              },
              {
                label: "Arcade Matches",
                val: summary.totalArcadeMatches ?? 0,
                sub: `${summary.multiplayerMatches ?? 0} MP · ${summary.botMatches ?? 0} vs Bot`,
                bg: "bg-[#FF9800]",
              },
              {
                label: "Messages Stored",
                val: summary.storedMessagesCount ?? 0,
                sub: `${allTime.messagesSent ?? 0} sent all-time`,
                bg: "bg-white",
              },
              {
                label: "Live Arcade Tables",
                val: live.liveArcade?.total ?? 0,
                sub: `${live.liveArcade?.playing ?? 0} playing · ${live.liveArcade?.waiting ?? 0} waiting`,
                bg: "bg-[#FFFBEB]",
              },
              {
                label: "Moderation Queue",
                val: (summary.reportedMessagesCount ?? 0) + (summary.hiddenMessagesCount ?? 0),
                sub: `${summary.reportedMessagesCount ?? 0} reported · ${summary.hiddenMessagesCount ?? 0} hidden`,
                bg: "bg-[#FFEB3B]",
              },
              {
                label: "Security & Alerts",
                val: summary.securityEventsCount ?? 0,
                sub: `${allTime.securityBlocks ?? 0} blocks · ${summary.bannedUsers ?? 0} suspended`,
                bg: "bg-[#FF5252]",
              },
            ].map((kpi) => (
              <div key={kpi.label} className={`nb-card ${kpi.bg} p-4`}>
                <div className="text-[11px] font-bold uppercase opacity-80">{kpi.label}</div>
                <div className="text-3xl font-bold mt-1">{kpi.val}</div>
                <div className="text-[11px] font-bold opacity-75 mt-1">{kpi.sub}</div>
              </div>
            ))}
          </section>

          {/* Daily Activity Multi-Series Trend Chart */}
          <section className="nb-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-xl font-bold">Platform Activity Timeline ({days} Days)</h2>
                <p className="text-xs opacity-75">
                  Persistent daily counters across rooms, messages, arcade matches, signups, and security blocks.
                </p>
              </div>
            </div>
            <TrendAreaChart data={charts.dailySeries || []} />
          </section>

          {/* Middle Charts Grid: Arcade Breakdown + 24h Hourly Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="nb-card p-5 sm:p-6">
              <h2 className="text-xl font-bold mb-1">Arcade Game Popularity</h2>
              <p className="text-xs opacity-75 mb-4">
                Completed matches split by Multiplayer, vs Bot, and Draws.
              </p>
              <GroupedBarChart gameDistribution={charts.gameDistribution || []} />
            </section>

            <section className="nb-card p-5 sm:p-6">
              <h2 className="text-xl font-bold mb-1">Peak Hours Activity (Last 7 Days)</h2>
              <p className="text-xs opacity-75 mb-4">
                Hourly UTC distribution of stored messages and arcade matches.
              </p>
              <HourlyBarChart hourlyActivity={charts.hourlyActivity || []} />
            </section>
          </div>

          {/* Donuts & Meters Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <section className="nb-card p-5 sm:p-6">
              <h2 className="text-lg font-bold mb-4">Active Room Templates</h2>
              <DonutBreakdownChart
                centerLabel="Rooms"
                segments={[
                  { label: "Standard", value: tplMap.standard || 0, color: "#FFEB3B" },
                  { label: "Confession Wall", value: tplMap.confession || 0, color: "#FF5252" },
                  { label: "Q&A Stage", value: tplMap.qa || 0, color: "#2196F3" },
                  { label: "Game Lounge", value: tplMap.game || 0, color: "#4CAF50" },
                ]}
              />
            </section>

            <section className="nb-card p-5 sm:p-6">
              <h2 className="text-lg font-bold mb-4">Room Privacy & Security</h2>
              <DonutBreakdownChart
                centerLabel="Modes"
                segments={[
                  { label: "Public Open", value: secMap.publicOpen || 0, color: "#4CAF50" },
                  { label: "Private Link", value: secMap.privateStandard || 0, color: "#2196F3" },
                  { label: "Passcode Gate", value: secMap.passcodeProtected || 0, color: "#FF9800" },
                  { label: "Zero-Knowledge E2EE", value: secMap.e2ee || 0, color: "#FFEB3B" },
                  { label: "Locked", value: secMap.locked || 0, color: "#FF5252" },
                ]}
              />
            </section>

            <section className="nb-card p-5 sm:p-6">
              <h2 className="text-lg font-bold mb-4">Message Types & Social Features</h2>
              <HorizontalMeterList
                items={[
                  { label: "Standard Chat", value: msgMap.chat || 0, color: "#2196F3" },
                  { label: "Q&A Messages", value: msgMap.qa || 0, color: "#4CAF50" },
                  { label: "Icebreakers (All-Time)", value: allTime.icebreakersDrawn || msgMap.icebreaker || 0, color: "#FFEB3B" },
                  { label: "Decision Battles (All-Time)", value: allTime.battlesCreated || msgMap.poll || 0, color: "#FF9800" },
                  { label: "Challenges (All-Time)", value: allTime.challengesDrawn || msgMap.challenge || 0, color: "#FF5252" },
                  { label: "Whispers (All-Time)", value: allTime.whispersSent || 0, color: "#CE93D8" },
                  { label: "Ghost Messages Stored", value: msgMap.ghost || 0, color: "#90CAF9" },
                ]}
              />
            </section>
          </div>

          {/* Leaderboard & Recent Events */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="nb-card p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-xl font-bold">Top Registered Players</h2>
                <button type="button" onClick={() => setActiveTab("users")} className="text-xs font-bold underline cursor-pointer">
                  Manage All
                </button>
              </div>
              {(overview?.topPlayers || []).length === 0 ? (
                <p className="text-sm opacity-70">No registered players yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b-2 border-black text-left uppercase">
                        <th className="py-2 pr-2">#</th>
                        <th className="py-2 pr-2">User</th>
                        <th className="py-2 pr-2">Wins</th>
                        <th className="py-2 pr-2">Played</th>
                        <th className="py-2 pr-2">Msgs</th>
                        <th className="py-2">Rooms</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overview.topPlayers.map((p, idx) => (
                        <tr key={p.id} className="border-b border-black/15">
                          <td className="py-2 pr-2 font-mono font-bold">{idx + 1}</td>
                          <td className="py-2 pr-2 font-bold">
                            @{p.username}
                            {p.role === "admin" && (
                              <span className="ml-1.5 px-1 bg-[#FFEB3B] border border-black text-[10px]">
                                ADMIN
                              </span>
                            )}
                          </td>
                          <td className="py-2 pr-2 font-mono">{p.stats?.gamesWon || 0}</td>
                          <td className="py-2 pr-2 font-mono">{p.stats?.gamesPlayed || 0}</td>
                          <td className="py-2 pr-2 font-mono">{p.stats?.messagesSent || 0}</td>
                          <td className="py-2 font-mono">{p.stats?.roomsCreated || 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="nb-card p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-xl font-bold">Latest Security & Audit Feed</h2>
                <button type="button" onClick={() => setActiveTab("logs")} className="text-xs font-bold underline cursor-pointer">
                  View Full Logs
                </button>
              </div>
              {(overview?.recentEvents || []).length === 0 ? (
                <p className="text-sm opacity-70">No events recorded yet.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {overview.recentEvents.map((ev, idx) => (
                    <div
                      key={ev._id || idx}
                      className="p-2.5 bg-[#FFFBEB] border-2 border-black flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 border border-black font-bold text-[10px] uppercase ${
                              ev.level === "error"
                                ? "bg-[#FF5252]"
                                : ev.level === "warn"
                                  ? "bg-[#FF9800]"
                                  : "bg-[#4CAF50]"
                            }`}
                          >
                            {ev.level}
                          </span>
                          <span className="font-mono font-bold">{ev.event}</span>
                          {ev.actorName && <span className="font-bold">({ev.actorName})</span>}
                        </div>
                        {ev.detail && <div className="opacity-80 mt-0.5 truncate">{ev.detail}</div>}
                      </div>
                      <span className="text-[10px] font-mono opacity-65 shrink-0">
                        {new Date(ev.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ── TAB 2: USERS MANAGEMENT ──────────────────────────────────────────── */}
      {activeTab === "users" && (
        <section className="nb-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-xl font-bold">
              User Accounts ({usersData.pagination?.total || 0})
            </h2>
            <button type="button" onClick={handleExportUsersCsv} className="nb-btn nb-btn-white px-3 py-1.5 text-xs">
              Export CSV
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            <input
              type="text"
              value={userSearch}
              onChange={(e) => {
                setUserSearch(e.target.value);
                setUserPage(1);
              }}
              placeholder="Search username or email..."
              className="nb-input px-3 py-2 text-xs"
            />
            <select
              value={userRole}
              onChange={(e) => {
                setUserRole(e.target.value);
                setUserPage(1);
              }}
              className="nb-input px-3 py-2 text-xs font-bold"
            >
              <option value="all">All Roles</option>
              <option value="admin">Admins Only</option>
              <option value="user">Standard Users</option>
            </select>
            <select
              value={userStatus}
              onChange={(e) => {
                setUserStatus(e.target.value);
                setUserPage(1);
              }}
              className="nb-input px-3 py-2 text-xs font-bold"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="banned">Suspended</option>
            </select>
            <select
              value={userSort}
              onChange={(e) => {
                setUserSort(e.target.value);
                setUserPage(1);
              }}
              className="nb-input px-3 py-2 text-xs font-bold"
            >
              <option value="newest">Sort: Newest</option>
              <option value="active">Sort: Recently Active</option>
              <option value="wins">Sort: Most Wins</option>
              <option value="games">Sort: Most Games</option>
              <option value="messages">Sort: Most Messages</option>
              <option value="rooms">Sort: Most Rooms</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b-[3px] border-black text-left uppercase">
                  <th className="py-2.5 pr-3">User</th>
                  <th className="py-2.5 pr-3">Role / Status</th>
                  <th className="py-2.5 pr-3">Rooms</th>
                  <th className="py-2.5 pr-3">Msgs</th>
                  <th className="py-2.5 pr-3">Arcade (W/L/D)</th>
                  <th className="py-2.5 pr-3">Last Active</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {usersData.users.map((u) => (
                  <tr key={u.id} className="border-b border-black/15 hover:bg-[#FFFBEB]">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold">@{u.username}</div>
                      <div className="opacity-70">{u.email}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap gap-1">
                        <span
                          className={`px-1.5 py-0.5 border border-black font-bold text-[10px] uppercase ${
                            u.role === "admin" ? "bg-[#FFEB3B]" : "bg-white"
                          }`}
                        >
                          {u.role}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 border border-black font-bold text-[10px] uppercase ${
                            u.isBanned ? "bg-[#FF5252]" : "bg-[#4CAF50]"
                          }`}
                        >
                          {u.isBanned ? "Suspended" : "Active"}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{u.stats?.roomsCreated || 0}</td>
                    <td className="py-2.5 pr-3 font-mono">{u.stats?.messagesSent || 0}</td>
                    <td className="py-2.5 pr-3 font-mono">
                      {u.stats?.gamesPlayed || 0} ({u.stats?.gamesWon || 0}/{u.stats?.gamesLost || 0}/
                      {u.stats?.gamesDrawn || 0})
                    </td>
                    <td className="py-2.5 pr-3 font-mono opacity-75">
                      {u.lastActiveAt ? new Date(u.lastActiveAt).toLocaleDateString() : "—"}
                    </td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => handleInspectUser(u.id)}
                          className="nb-btn nb-btn-white px-2 py-1 text-[11px]"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUserMutation(
                              u.id,
                              { role: u.role === "admin" ? "user" : "admin" },
                              `Updated @${u.username} role.`
                            )
                          }
                          className="nb-btn nb-btn-blue px-2 py-1 text-[11px]"
                        >
                          {u.role === "admin" ? "Demote" : "Make Admin"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUserMutation(
                              u.id,
                              { isBanned: !u.isBanned },
                              `${u.isBanned ? "Unbanned" : "Suspended"} @${u.username}.`
                            )
                          }
                          className={`nb-btn px-2 py-1 text-[11px] ${
                            u.isBanned ? "nb-btn-green" : "nb-btn-orange"
                          }`}
                        >
                          {u.isBanned ? "Unban" : "Suspend"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="nb-btn nb-btn-red px-2 py-1 text-[11px]"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={usersData.pagination?.page || 1}
            totalPages={usersData.pagination?.totalPages || 1}
            onPage={setUserPage}
          />
        </section>
      )}

      {/* ── TAB 3: ROOMS MONITOR ─────────────────────────────────────────────── */}
      {activeTab === "rooms" && (
        <section className="nb-card p-5 sm:p-6">
          <h2 className="text-xl font-bold mb-4">
            Rooms Monitor ({roomsData.pagination?.total || 0})
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            <input
              type="text"
              value={roomSearch}
              onChange={(e) => {
                setRoomSearch(e.target.value);
                setRoomPage(1);
              }}
              placeholder="Search room name or ID..."
              className="nb-input px-3 py-2 text-xs"
            />
            <select
              value={roomStatus}
              onChange={(e) => {
                setRoomStatus(e.target.value);
                setRoomPage(1);
              }}
              className="nb-input px-3 py-2 text-xs font-bold"
            >
              <option value="active">Active Rooms</option>
              <option value="expired">Expired (Pending Cleanup)</option>
              <option value="all">All Rooms</option>
            </select>
            <select
              value={roomVisibility}
              onChange={(e) => {
                setRoomVisibility(e.target.value);
                setRoomPage(1);
              }}
              className="nb-input px-3 py-2 text-xs font-bold"
            >
              <option value="all">All Visibility</option>
              <option value="public">Public Only</option>
              <option value="private">Private Only</option>
            </select>
            <select
              value={roomTemplate}
              onChange={(e) => {
                setRoomTemplate(e.target.value);
                setRoomPage(1);
              }}
              className="nb-input px-3 py-2 text-xs font-bold"
            >
              <option value="all">All Templates</option>
              <option value="standard">Standard</option>
              <option value="confession">Confession Wall</option>
              <option value="qa">Q&amp;A Stage</option>
              <option value="game">Game Lounge</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b-[3px] border-black text-left uppercase">
                  <th className="py-2.5 pr-3">Room</th>
                  <th className="py-2.5 pr-3">Flags</th>
                  <th className="py-2.5 pr-3">Live / Msgs</th>
                  <th className="py-2.5 pr-3">Expires</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {roomsData.rooms.map((r) => (
                  <tr key={r.roomId} className="border-b border-black/15 hover:bg-[#FFFBEB]">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold">{r.roomName}</div>
                      <div className="font-mono opacity-70">
                        {r.roomId} · {r.template} · Mood: {r.mood}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap gap-1">
                        <span className={`px-1.5 py-0.5 border border-black font-bold text-[10px] ${r.isPrivate ? "bg-[#2196F3]" : "bg-[#4CAF50]"}`}>
                          {r.isPrivate ? "Private" : "Public"}
                        </span>
                        {r.isE2EE && <span className="px-1.5 py-0.5 border border-black font-bold text-[10px] bg-[#FFEB3B]">E2EE</span>}
                        {r.hasPasscode && <span className="px-1.5 py-0.5 border border-black font-bold text-[10px] bg-[#FF9800]">Passcode</span>}
                        {r.isLocked && <span className="px-1.5 py-0.5 border border-black font-bold text-[10px] bg-[#FF5252]">Locked</span>}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono">
                      {r.liveUsers} online · {r.messageCount} msgs
                    </td>
                    <td className="py-2.5 pr-3 font-mono opacity-75">
                      {new Date(r.expiresAt).toLocaleString()}
                    </td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setMsgRoomFilter(r.roomId);
                            setMsgPage(1);
                            setActiveTab("messages");
                          }}
                          className="nb-btn nb-btn-white px-2 py-1 text-[11px]"
                        >
                          Messages
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleLock(r)}
                          className="nb-btn nb-btn-orange px-2 py-1 text-[11px]"
                        >
                          {r.isLocked ? "Unlock" : "Lock"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExtendRoom(r, 2)}
                          className="nb-btn nb-btn-blue px-2 py-1 text-[11px]"
                        >
                          +2h
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBurnRoom(r)}
                          className="nb-btn nb-btn-red px-2 py-1 text-[11px]"
                        >
                          Burn
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={roomsData.pagination?.page || 1}
            totalPages={roomsData.pagination?.totalPages || 1}
            onPage={setRoomPage}
          />
        </section>
      )}

      {/* ── TAB 4: MODERATION & MESSAGES ─────────────────────────────────────── */}
      {activeTab === "messages" && (
        <section className="nb-card p-5 sm:p-6">
          <h2 className="text-xl font-bold mb-4">
            Messages & Moderation ({msgsData.pagination?.total || 0})
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
            <select
              value={msgFilter}
              onChange={(e) => {
                setMsgFilter(e.target.value);
                setMsgPage(1);
              }}
              className="nb-input px-3 py-2 text-xs font-bold"
            >
              <option value="all">All Messages</option>
              <option value="reported">Reported Messages</option>
              <option value="hidden">Hidden Messages</option>
              <option value="ghost">Ghost Messages</option>
              <option value="poll">Decision Battles</option>
              <option value="icebreaker">Icebreakers</option>
              <option value="challenge">Challenges</option>
              <option value="qa">Q&amp;A Stage</option>
            </select>
            <input
              type="text"
              value={msgRoomFilter}
              onChange={(e) => {
                setMsgRoomFilter(e.target.value);
                setMsgPage(1);
              }}
              placeholder="Filter by Room ID..."
              className="nb-input px-3 py-2 text-xs font-mono"
            />
            <input
              type="text"
              value={msgSearch}
              onChange={(e) => {
                setMsgSearch(e.target.value);
                setMsgPage(1);
              }}
              placeholder="Search sender or text..."
              className="nb-input px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-col gap-2.5">
            {msgsData.messages.length === 0 ? (
              <p className="text-sm opacity-70">No messages match this filter.</p>
            ) : (
              msgsData.messages.map((m) => (
                <div
                  key={m._id}
                  className="p-3 bg-[#FFFBEB] border-2 border-black flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="font-bold">{m.senderName}</span>
                      <span className="font-mono opacity-65">Room #{m.roomId?.slice(-8)}</span>
                      <span className="px-1.5 py-0.5 bg-white border border-black font-bold text-[10px] uppercase">
                        {m.type}
                      </span>
                      {m.isEncrypted && (
                        <span className="px-1.5 py-0.5 bg-[#FFEB3B] border border-black font-bold text-[10px]">
                          E2EE
                        </span>
                      )}
                      {m.reportCount > 0 && (
                        <span className="px-1.5 py-0.5 bg-[#FF9800] border border-black font-bold text-[10px]">
                          {m.reportCount} report(s)
                        </span>
                      )}
                      {m.isHidden && (
                        <span className="px-1.5 py-0.5 bg-[#FF5252] border border-black font-bold text-[10px]">
                          HIDDEN
                        </span>
                      )}
                    </div>
                    <p className="break-words opacity-90">{m.text}</p>
                    <div className="text-[10px] font-mono opacity-60 mt-1">
                      {new Date(m.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {m.isHidden ? (
                      <button
                        type="button"
                        onClick={() => handleModerateMsg(m._id, "unhide")}
                        className="nb-btn nb-btn-green px-2.5 py-1 text-[11px]"
                      >
                        Unhide
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleModerateMsg(m._id, "hide")}
                        className="nb-btn nb-btn-orange px-2.5 py-1 text-[11px]"
                      >
                        Hide
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleModerateMsg(m._id, "delete")}
                      className="nb-btn nb-btn-red px-2.5 py-1 text-[11px]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <PaginationBar
            page={msgsData.pagination?.page || 1}
            totalPages={msgsData.pagination?.totalPages || 1}
            onPage={setMsgPage}
          />
        </section>
      )}

      {/* ── TAB 5: ARCADE & MATCHES ──────────────────────────────────────────── */}
      {activeTab === "arcade" && (
        <div className="flex flex-col gap-6">
          <section className="nb-card p-5 sm:p-6">
            <h2 className="text-xl font-bold mb-4">
              Live Active Arcade Tables ({arcadeData.liveTables?.length || 0})
            </h2>
            {(arcadeData.liveTables || []).length === 0 ? (
              <p className="text-sm opacity-70">No live arcade tables running right now.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {arcadeData.liveTables.map((t) => {
                  const title = ARCADE_CATALOG.find((g) => g.id === t.gameType)?.title || t.gameType;
                  return (
                    <div
                      key={t.code}
                      className="p-3 bg-[#FFFBEB] border-2 border-black flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className="font-mono font-bold bg-[#FFEB3B] px-1.5 py-0.5 border border-black">
                            #{t.code}
                          </span>
                          <span className="font-bold">{title}</span>
                          <span className="px-1.5 py-0.5 border border-black bg-white uppercase font-bold text-[10px]">
                            {t.status}
                          </span>
                          {t.isPrivate && (
                            <span className="px-1.5 py-0.5 border border-black bg-[#2196F3] font-bold text-[10px]">
                              Private
                            </span>
                          )}
                        </div>
                        <div className="font-bold">
                          {(t.players || []).map((p) => p.name).join(" vs ") || "Empty"} · Score{" "}
                          {t.scores?.join("-")}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCloseTable(t.code)}
                        className="nb-btn nb-btn-red px-2.5 py-1 text-[11px] shrink-0"
                      >
                        Force Close
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="nb-card p-5 sm:p-6">
            <h2 className="text-xl font-bold mb-4">
              Stored Match History ({arcadeData.pagination?.total || 0})
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
              <select
                value={arcadeGameFilter}
                onChange={(e) => {
                  setArcadeGameFilter(e.target.value);
                  setArcadePage(1);
                }}
                className="nb-input px-3 py-2 text-xs font-bold"
              >
                <option value="all">All Games</option>
                {ARCADE_CATALOG.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
              <select
                value={arcadeModeFilter}
                onChange={(e) => {
                  setArcadeModeFilter(e.target.value);
                  setArcadePage(1);
                }}
                className="nb-input px-3 py-2 text-xs font-bold"
              >
                <option value="all">All Modes</option>
                <option value="multiplayer">Multiplayer</option>
                <option value="bot">vs Bot</option>
              </select>
              <input
                type="text"
                value={arcadeSearch}
                onChange={(e) => {
                  setArcadeSearch(e.target.value);
                  setArcadePage(1);
                }}
                placeholder="Search player, winner, or code..."
                className="nb-input px-3 py-2 text-xs"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b-[3px] border-black text-left uppercase">
                    <th className="py-2 pr-3">Code / Game</th>
                    <th className="py-2 pr-3">Mode</th>
                    <th className="py-2 pr-3">Players</th>
                    <th className="py-2 pr-3">Result / Score</th>
                    <th className="py-2 pr-3">Duration</th>
                    <th className="py-2">Played At</th>
                  </tr>
                </thead>
                <tbody>
                  {arcadeData.matches.map((m) => (
                    <tr key={m._id} className="border-b border-black/15">
                      <td className="py-2 pr-3">
                        <span className="font-mono font-bold">#{m.code}</span>{" "}
                        <span className="font-bold">
                          {ARCADE_CATALOG.find((g) => g.id === m.gameType)?.title || m.gameType}
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className={`px-1.5 py-0.5 border border-black font-bold text-[10px] uppercase ${
                            m.mode === "bot" ? "bg-white" : "bg-[#2196F3]"
                          }`}
                        >
                          {m.mode}
                        </span>
                      </td>
                      <td className="py-2 pr-3 font-bold">
                        {(m.players || []).map((p) => p.name).join(" vs ")}
                      </td>
                      <td className="py-2 pr-3">
                        <span className="font-bold">
                          {m.isDraw ? "Draw" : `Winner: ${m.winnerName || "—"}`}
                        </span>{" "}
                        <span className="font-mono opacity-75">({m.scoreLine})</span>
                      </td>
                      <td className="py-2 pr-3 font-mono">{formatDuration(m.durationMs)}</td>
                      <td className="py-2 font-mono opacity-75">
                        {new Date(m.playedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginationBar
              page={arcadeData.pagination?.page || 1}
              totalPages={arcadeData.pagination?.totalPages || 1}
              onPage={setArcadePage}
            />
          </section>
        </div>
      )}

      {/* ── TAB 6: SYSTEM LOGS & MAINTENANCE ─────────────────────────────────── */}
      {activeTab === "logs" && (
        <div className="flex flex-col gap-6">
          <section className="nb-card p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">Database Maintenance & Data Backups</h2>
              <p className="text-xs opacity-75 mt-1">
                Trigger expired room/ghost cleanup, prune old audit logs, or export all stored data.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleRunCleanup} className="nb-btn nb-btn-orange px-3.5 py-2 text-xs">
                Clean Expired Rooms & Ghosts
              </button>
              <button type="button" onClick={handlePurgeLogs} className="nb-btn nb-btn-red px-3.5 py-2 text-xs">
                Purge Logs &gt; 30d
              </button>
              <button type="button" onClick={handleExportJson} className="nb-btn nb-btn-blue px-3.5 py-2 text-xs">
                Download Full JSON
              </button>
            </div>
          </section>

          <section className="nb-card p-5 sm:p-6">
            <h2 className="text-xl font-bold mb-4">
              Active User JWT Sessions ({activeSessions.length})
            </h2>
            {activeSessions.length === 0 ? (
              <p className="text-sm opacity-70">No active refresh token sessions recorded.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b-[3px] border-black text-left uppercase">
                      <th className="py-2 pr-3">User / Role</th>
                      <th className="py-2 pr-3">IP / Client</th>
                      <th className="py-2 pr-3">Issued</th>
                      <th className="py-2 pr-3">Expires</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeSessions.map((s) => (
                      <tr key={s.tokenId} className="border-b border-black/15">
                        <td className="py-2 pr-3 font-bold">
                          @{s.username}{" "}
                          <span className="ml-1 px-1 border border-black bg-[#FFEB3B] text-[10px] uppercase">
                            {s.role}
                          </span>
                        </td>
                        <td className="py-2 pr-3 font-mono opacity-80">
                          <div>{s.ip || "—"}</div>
                          <div className="text-[10px] truncate max-w-[200px]">{s.userAgent || ""}</div>
                        </td>
                        <td className="py-2 pr-3 font-mono">{new Date(s.createdAt).toLocaleString()}</td>
                        <td className="py-2 pr-3 font-mono">{new Date(s.expiresAt).toLocaleString()}</td>
                        <td className="py-2">
                          <button
                            type="button"
                            onClick={() => handleRevokeSession(s.tokenId)}
                            className="nb-btn nb-btn-red px-2.5 py-1 text-[11px]"
                          >
                            Revoke
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="nb-card p-5 sm:p-6">
            <h2 className="text-xl font-bold mb-4">
              System & Security Event Logs ({eventsData.pagination?.total || 0})
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
              <select
                value={eventLevel}
                onChange={(e) => {
                  setEventLevel(e.target.value);
                  setEventPage(1);
                }}
                className="nb-input px-3 py-2 text-xs font-bold"
              >
                <option value="all">All Levels</option>
                <option value="info">Info</option>
                <option value="warn">Warning</option>
                <option value="error">Error</option>
              </select>
              <select
                value={eventCategory}
                onChange={(e) => {
                  setEventCategory(e.target.value);
                  setEventPage(1);
                }}
                className="nb-input px-3 py-2 text-xs font-bold"
              >
                <option value="all">All Categories</option>
                <option value="auth">Auth</option>
                <option value="room">Room</option>
                <option value="moderation">Moderation</option>
                <option value="security">Security</option>
                <option value="admin">Admin</option>
              </select>
              <input
                type="text"
                value={eventSearch}
                onChange={(e) => {
                  setEventSearch(e.target.value);
                  setEventPage(1);
                }}
                placeholder="Search event, actor, roomId, detail..."
                className="nb-input px-3 py-2 text-xs"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b-[3px] border-black text-left uppercase">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Level / Cat</th>
                    <th className="py-2 pr-3">Event</th>
                    <th className="py-2 pr-3">Actor / Room</th>
                    <th className="py-2">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {eventsData.events.map((ev, idx) => (
                    <tr key={ev._id || idx} className="border-b border-black/15">
                      <td className="py-2 pr-3 font-mono whitespace-nowrap">
                        {new Date(ev.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className={`px-1.5 py-0.5 border border-black font-bold text-[10px] uppercase mr-1 ${
                            ev.level === "error"
                              ? "bg-[#FF5252]"
                              : ev.level === "warn"
                                ? "bg-[#FF9800]"
                                : "bg-[#4CAF50]"
                          }`}
                        >
                          {ev.level}
                        </span>
                        <span className="font-mono">{ev.category}</span>
                      </td>
                      <td className="py-2 pr-3 font-mono font-bold">{ev.event}</td>
                      <td className="py-2 pr-3">
                        {ev.actorName && <span className="font-bold mr-1">{ev.actorName}</span>}
                        {ev.roomId && <span className="font-mono opacity-75">#{ev.roomId.slice(-6)}</span>}
                        {ev.ip && <div className="font-mono text-[10px] opacity-60">{ev.ip}</div>}
                      </td>
                      <td className="py-2 max-w-xs break-words">{ev.detail || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginationBar
              page={eventsData.pagination?.page || 1}
              totalPages={eventsData.pagination?.totalPages || 1}
              onPage={setEventPage}
            />
          </section>
        </div>
      )}

      {/* User Inspector Modal */}
      {inspectedUser && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="nb-modal-box max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b-2 border-black">
              <div>
                <h3 className="text-2xl font-bold">@{inspectedUser.user?.username}</h3>
                <p className="text-xs opacity-75">{inspectedUser.user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedUser(null)}
                className="nb-btn nb-btn-red px-3 py-1.5 text-xs"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-5 text-xs">
              <div className="p-3 bg-[#FFFBEB] border-2 border-black">
                <div className="font-bold opacity-70">Rooms</div>
                <div className="text-xl font-bold">{inspectedUser.user?.stats?.roomsCreated || 0}</div>
              </div>
              <div className="p-3 bg-[#FFFBEB] border-2 border-black">
                <div className="font-bold opacity-70">Messages</div>
                <div className="text-xl font-bold">{inspectedUser.user?.stats?.messagesSent || 0}</div>
              </div>
              <div className="p-3 bg-[#FFFBEB] border-2 border-black">
                <div className="font-bold opacity-70">Games W/L/D</div>
                <div className="text-xl font-bold">
                  {inspectedUser.user?.stats?.gamesWon || 0}/{inspectedUser.user?.stats?.gamesLost || 0}/
                  {inspectedUser.user?.stats?.gamesDrawn || 0}
                </div>
              </div>
            </div>

            <h4 className="font-bold text-sm mb-2">
              Hosted Rooms ({inspectedUser.hostedRooms?.length || 0})
            </h4>
            <div className="flex flex-col gap-1.5 mb-4 text-xs">
              {(inspectedUser.hostedRooms || []).slice(0, 6).map((r) => (
                <div key={r.roomId} className="p-2 bg-[#FFFBEB] border border-black flex justify-between">
                  <span className="font-bold">{r.roomName}</span>
                  <span className="font-mono">{r.template}</span>
                </div>
              ))}
              {(!inspectedUser.hostedRooms || inspectedUser.hostedRooms.length === 0) && (
                <span className="opacity-65">None</span>
              )}
            </div>

            <h4 className="font-bold text-sm mb-2">
              Recent Matches ({inspectedUser.user?.recentMatches?.length || 0})
            </h4>
            <div className="flex flex-col gap-1.5 text-xs">
              {(inspectedUser.user?.recentMatches || []).slice(0, 8).map((m, i) => (
                <div key={i} className="p-2 bg-[#FFFBEB] border border-black flex justify-between">
                  <span>
                    <strong>{m.gameType}</strong> vs {m.opponentName} ({m.scoreLine})
                  </span>
                  <span className="font-bold uppercase">{m.result}</span>
                </div>
              ))}
              {(!inspectedUser.user?.recentMatches || inspectedUser.user.recentMatches.length === 0) && (
                <span className="opacity-65">None</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const PaginationBar = ({ page, totalPages, onPage }) => {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-5 flex items-center justify-between gap-3 text-xs font-bold">
      <span>
        Page {page} of {totalPages}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="nb-btn nb-btn-white px-3 py-1.5 text-xs"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          className="nb-btn nb-btn-white px-3 py-1.5 text-xs"
        >
          Next
        </button>
      </div>
    </div>
  );
};

export default AdminPanel;
