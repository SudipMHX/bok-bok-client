import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import {
  clearAccountHistory,
  deleteAccount,
  getAccountDashboard,
} from "../services/api";
import { useAuth } from "../context/useAuth";
import { ARCADE_CATALOG } from "../components/arcade/arcadeConstants";

const Account = () => {
  const navigate = useNavigate();
  const { user, token, setSession, signOut } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError("");
      const res = await getAccountDashboard();
      const data = res.data?.data;
      setDashboard(data);
      if (data?.user) {
        setSession(token, data.user);
      }
    } catch (err) {
      if (err.response?.status === 401) {
        signOut();
      } else {
        setError(err.response?.data?.message || "Unable to load dashboard.");
      }
    } finally {
      setLoading(false);
    }
  }, [token, setSession, signOut]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleClearHistory = async () => {
    try {
      await clearAccountHistory();
      loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to clear history.");
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await deleteAccount();
      signOut();
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete account.");
    }
  };

  if (!token || !user) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-2 sm:px-6 py-12">
        <Helmet>
          <title>Account — BokBok</title>
        </Helmet>
        <div className="nb-card-lg max-w-lg w-full p-8 text-center">
          <span className="nb-badge bg-[#4CAF50] text-black border-black mb-4">
            100% Optional
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold mb-3">
            Your BokBok{" "}
            <span className="inline-block bg-[#FFEB3B] px-2.5 py-0.5 border-[3px] border-black shadow-[3px_3px_0px_#000]">
              Account
            </span>
          </h1>
          <p className="text-sm sm:text-base opacity-85 mb-6 leading-relaxed">
            Anyone can chat in rooms and play Arcade games without signing in. Want to save
            your hosted rooms, message stats, and game win history in one dashboard? Sign in
            or claim a unique username!
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link to="/signin" className="nb-btn nb-btn-yellow px-7 py-3 text-sm">
              Sign In
            </Link>
            <Link to="/signup" className="nb-btn nb-btn-blue px-7 py-3 text-sm">
              Sign Up
            </Link>
          </div>
          <div className="mt-6 pt-4 border-t-2 border-black flex justify-center gap-4 text-xs font-bold">
            <Link to="/room" className="underline">
              Browse Rooms Anonymously
            </Link>
            <Link to="/arcade" className="underline">
              Play Arcade Without Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const stats = dashboard?.user?.stats || user.stats || {};
  const winRate =
    stats.gamesPlayed > 0 ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) : 0;
  const activeRooms = dashboard?.activeHostedRooms || [];
  const recentRooms = dashboard?.recentRooms || [];
  const recentMatches = dashboard?.recentMatches || [];
  const breakdown = dashboard?.gameBreakdown || {};

  return (
    <div className="min-h-screen max-w-6xl mx-auto px-2 sm:px-6 pt-10 pb-16">
      <Helmet>
        <title>@{user.username} Dashboard — BokBok</title>
      </Helmet>

      {/* Profile Header */}
      <section className="nb-card-lg p-6 sm:p-8 mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="nb-badge bg-[#4CAF50] text-black border-black">
              Signed In
            </span>
            <span
              className={`nb-badge border-black text-black ${
                (dashboard?.user?.role || user.role) === "admin" ? "bg-[#FFEB3B]" : "bg-white"
              }`}
            >
              Role: {(dashboard?.user?.role || user.role || "user").toUpperCase()}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold">
            <span className="inline-block bg-[#FFEB3B] px-3 py-0.5 border-[3px] border-black shadow-[4px_4px_0px_#000]">
              @{user.username}
            </span>
          </h1>
          {(dashboard?.user?.email || user.email) && (
            <p className="text-xs font-bold opacity-80 mt-2">
              {dashboard?.user?.email || user.email}
            </p>
          )}
          {user.createdAt && (
            <p className="text-xs font-bold opacity-70 mt-1">
              Member since {new Date(user.createdAt).toLocaleDateString()}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === "admin" && (
            <Link to="/admin" className="nb-btn nb-btn-blue px-4 py-2 text-xs">
              Admin Panel
            </Link>
          )}
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="nb-btn nb-btn-white px-4 py-2 text-xs"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          <button
            type="button"
            onClick={handleClearHistory}
            className="nb-btn nb-btn-white px-4 py-2 text-xs"
          >
            Clear History
          </button>
          <button
            type="button"
            onClick={() => {
              signOut();
              navigate("/");
            }}
            className="nb-btn nb-btn-yellow px-4 py-2 text-xs"
          >
            Sign Out
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="mb-6 p-3 bg-[#FF5252] border-[3px] border-black font-bold text-sm">
          {error}
        </div>
      )}

      {/* Stats Overview */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        {[
          { label: "Rooms Created", val: stats.roomsCreated || 0, bg: "bg-[#FFEB3B]" },
          { label: "Messages Sent", val: stats.messagesSent || 0, bg: "bg-[#2196F3]" },
          { label: "Games Played", val: stats.gamesPlayed || 0, bg: "bg-white" },
          { label: "Games Won", val: stats.gamesWon || 0, bg: "bg-[#4CAF50]" },
          { label: "Win Rate", val: `${winRate}%`, bg: "bg-[#FF9800]" },
        ].map((card) => (
          <div key={card.label} className={`nb-card ${card.bg} p-4`}>
            <div className="text-xs font-bold uppercase opacity-80">{card.label}</div>
            <div className="text-3xl font-bold mt-1">{card.val}</div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Active Hosted Rooms */}
        <section className="nb-card p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-xl font-bold">Active Hosted Rooms</h2>
            <Link to="/room" className="nb-btn nb-btn-yellow px-3 py-1.5 text-xs">
              + New Room
            </Link>
          </div>
          {activeRooms.length === 0 ? (
            <p className="text-sm opacity-75">
              You have no active hosted rooms right now.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {activeRooms.map((r) => (
                <div
                  key={r.roomId}
                  className="p-3 bg-[#FFFBEB] border-2 border-black flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{r.roomName}</div>
                    <div className="text-[11px] font-mono opacity-75 flex flex-wrap gap-2 mt-0.5">
                      <span>#{r.roomId.slice(-6)}</span>
                      <span>{r.isPrivate ? "Private" : "Public"}</span>
                      {r.isE2EE && <span>E2EE</span>}
                      {r.isLocked && <span>Locked</span>}
                    </div>
                  </div>
                  <Link
                    to={`/room/${r.roomId}`}
                    className="nb-btn nb-btn-blue px-3 py-1.5 text-xs shrink-0"
                  >
                    Open
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Arcade Per-Game Breakdown */}
        <section className="nb-card p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-xl font-bold">Arcade Game Breakdown</h2>
            <Link to="/arcade" className="nb-btn nb-btn-blue px-3 py-1.5 text-xs">
              Play Arcade
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {ARCADE_CATALOG.map((g) => {
              const b = breakdown[g.id] || { played: 0, wins: 0, losses: 0, draws: 0 };
              return (
                <div key={g.id} className="p-3 bg-[#FFFBEB] border-2 border-black">
                  <span className={`nb-badge ${g.badgeBg} text-black border-black mb-2`}>
                    {g.title}
                  </span>
                  <div className="text-xs font-bold">
                    {b.played} played · {b.wins}W / {b.losses}L / {b.draws}D
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Recent Rooms Joined */}
        <section className="nb-card p-6">
          <h2 className="text-xl font-bold mb-4">Recent Rooms Activity</h2>
          {recentRooms.length === 0 ? (
            <p className="text-sm opacity-75">No room activity recorded yet.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {recentRooms.map((item, idx) => (
                <div
                  key={`${item.roomId}-${idx}`}
                  className="p-2.5 bg-[#FFFBEB] border-2 border-black flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold truncate block">{item.roomName || item.roomId}</span>
                    <span className="opacity-70">
                      {item.role === "host" ? "Hosted" : "Joined"} ·{" "}
                      {new Date(item.joinedAt).toLocaleString()}
                    </span>
                  </div>
                  <Link
                    to={`/room/${item.roomId}`}
                    className="nb-btn nb-btn-white px-2.5 py-1 text-[11px] shrink-0"
                  >
                    Visit
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Arcade Matches */}
        <section className="nb-card p-6">
          <h2 className="text-xl font-bold mb-4">Recent Arcade Matches</h2>
          {recentMatches.length === 0 ? (
            <p className="text-sm opacity-75">No arcade matches completed yet.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {recentMatches.map((m, idx) => {
                const gameTitle =
                  ARCADE_CATALOG.find((g) => g.id === m.gameType)?.title || m.gameType;
                return (
                  <div
                    key={`${m.code}-${idx}`}
                    className="p-2.5 bg-[#FFFBEB] border-2 border-black flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold">
                        {gameTitle} vs {m.opponentName}
                      </div>
                      <div className="opacity-70">
                        {m.code?.startsWith("BOT") ? "vs Bot" : `Table #${m.code}`} · Score {m.scoreLine}
                      </div>
                    </div>
                    <span
                      className={`nb-badge border-black text-black ${
                        m.result === "win"
                          ? "bg-[#4CAF50]"
                          : m.result === "loss"
                            ? "bg-[#FF5252]"
                            : "bg-[#FFEB3B]"
                      }`}
                    >
                      {m.result}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Danger Zone */}
      <section className="nb-card p-6 border-[#FF5252]">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Delete Account</h2>
            <p className="text-xs opacity-75">
              Permanently remove your username and all dashboard history.
            </p>
          </div>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="nb-btn nb-btn-red px-4 py-2 text-xs"
            >
              Delete Account
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="nb-btn nb-btn-white px-3 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                className="nb-btn nb-btn-red px-4 py-2 text-xs"
              >
                Confirm Permanent Delete
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default Account;
