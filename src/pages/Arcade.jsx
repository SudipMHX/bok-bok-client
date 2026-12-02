import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { io } from "socket.io-client";
import { createArcadeTable, getArcadeTables } from "../services/api";
import { useAuth } from "../context/useAuth";
import { generateMysteryAlias, getOrCreateParticipantId } from "../utils/identity";
import { ARCADE_CATALOG } from "../components/arcade/arcadeConstants";
import { gsap, MOTION_ALLOWED_QUERY, useGSAP } from "../lib/gsap";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL;

function readInitialPlayerName(authUsername) {
  if (authUsername) return authUsername;
  try {
    const saved = localStorage.getItem("bokbok_arcade_name");
    if (saved && saved.trim()) return saved.trim().slice(0, 30);
  } catch {
    // ignore storage errors
  }
  return generateMysteryAlias();
}

const Arcade = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const containerRef = useRef(null);

  const [playerId] = useState(() => getOrCreateParticipantId("arcade"));
  const [playerName, setPlayerName] = useState(() => readInitialPlayerName(user?.username));
  const [publicTables, setPublicTables] = useState([]);
  const [joinCode, setJoinCode] = useState("");
  const [busyGame, setBusyGame] = useState("");
  const [error, setError] = useState("");

  // Support legacy ?table=CODE links by redirecting to /arcade/CODE
  useEffect(() => {
    const legacyTable = searchParams.get("table");
    if (legacyTable && /^[a-zA-Z0-9]{4,10}$/.test(legacyTable.trim())) {
      navigate(`/arcade/${legacyTable.trim().toUpperCase()}`, { replace: true });
    }
  }, [searchParams, navigate]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-arcade-hero]", {
          y: 22,
          opacity: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
        gsap.from("[data-arcade-card]", {
          y: 24,
          scale: 0.96,
          opacity: 0,
          duration: 0.45,
          stagger: 0.07,
          delay: 0.12,
          ease: "back.out(1.4)",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: containerRef }
  );

  useGSAP(
    () => {
      if (publicTables.length === 0) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-open-table]", {
          y: 14,
          opacity: 0,
          duration: 0.35,
          stagger: 0.05,
          ease: "power2.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: containerRef, dependencies: [publicTables.length] }
  );

  const updatePlayerName = (val) => {
    const clean = val.slice(0, 30);
    setPlayerName(clean);
    try {
      if (clean.trim()) {
        localStorage.setItem("bokbok_arcade_name", clean.trim());
      }
    } catch {
      // ignore storage errors
    }
  };

  // Subscribe to live public open tables
  useEffect(() => {
    getArcadeTables()
      .then((res) => {
        if (Array.isArray(res.data?.data)) setPublicTables(res.data.data);
      })
      .catch(() => {});

    if (!SOCKET_URL) return undefined;

    const socket = io(SOCKET_URL, { transports: ["websocket"] });
    socket.on("connect", () => {
      socket.emit("arcade_subscribe_lobby", (ack) => {
        if (ack?.success && Array.isArray(ack.tables)) {
          setPublicTables(ack.tables);
        }
      });
    });
    socket.on("arcade_tables", ({ tables }) => {
      if (Array.isArray(tables)) setPublicTables(tables);
    });
    return () => socket.disconnect();
  }, []);

  const safeName = () => {
    if (user?.username) return user.username;
    const clean = playerName.trim() || generateMysteryAlias();
    try {
      localStorage.setItem("bokbok_arcade_name", clean);
    } catch {
      // ignore
    }
    return clean;
  };

  const handleOpenTable = async (gameType, { isPrivate, quickMatch }) => {
    setError("");
    try {
      setBusyGame(`${gameType}-${quickMatch ? "qm" : "priv"}`);
      const res = await createArcadeTable({
        gameType,
        playerName: safeName(),
        playerId,
        isPrivate,
        quickMatch,
      });
      const code = res.data?.data?.code;
      if (code) {
        navigate(`/arcade/${code}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to open game table right now.");
    } finally {
      setBusyGame("");
    }
  };

  const handleJoinByCode = (e) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (!clean) return;
    safeName();
    navigate(`/arcade/${clean}`);
  };

  const handleStartBot = (gameType) => {
    safeName();
    navigate(`/arcade/bot-${gameType}`);
  };

  return (
    <div ref={containerRef} className="min-h-screen flex flex-col items-center pb-16">
      <Helmet>
        <title>Arcade — BokBok Multiplayer Games</title>
        <meta
          name="description"
          content="Play Tic-Tac-Toe, Connect Four, Rock Paper Scissors, and Word Duel with anyone in real time — no sign-up or login required."
        />
      </Helmet>

      {/* Hero Header */}
      <section className="w-full max-w-5xl mx-auto px-2 sm:px-6 pt-10 pb-8 text-center">
        <div data-arcade-hero className="mb-4 flex justify-center gap-2 flex-wrap">
          <span className="nb-badge bg-[#4CAF50] text-black border-black">
            No Login · Play Instantly
          </span>
          {user ? (
            <Link to="/account" className="nb-badge bg-[#2196F3] text-black border-black">
              Stats saved to @{user.username}
            </Link>
          ) : (
            <Link to="/signin" className="nb-badge bg-white text-black border-black">
              Sign in to save stats (optional)
            </Link>
          )}
        </div>
        <h1 data-arcade-hero className="text-4xl sm:text-6xl font-bold tracking-tight mb-4 leading-[1.08]">
          BokBok{" "}
          <span className="inline-block bg-[#FFEB3B] text-black px-3 py-0.5 border-[3px] border-black shadow-[5px_5px_0px_var(--nb-shadow-color)]">
            Arcade
          </span>
        </h1>
        <p data-arcade-hero className="text-base sm:text-lg opacity-85 max-w-2xl mx-auto leading-relaxed">
          Every game opens a dedicated <span className="font-mono font-bold">/arcade/:id</span>{" "}
          table with a shareable invite link — anyone can play without signing in.
        </p>
      </section>

      {/* Nickname & Join Code Bar */}
      <section data-arcade-hero className="w-full max-w-5xl mx-auto px-2 sm:px-6 mb-8">
        <div className="nb-card p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-end justify-between gap-4">
          {user?.username ? (
            <div className="flex-1 flex flex-col justify-center">
              <div className="text-xs font-bold mb-1.5 uppercase opacity-75">
                Player Identity (Locked to Account)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="nb-badge bg-[#FFEB3B] text-black border-black text-sm px-3 py-1.5">
                  @{user.username}
                </span>
                <span className="nb-badge bg-[#4CAF50] text-black border-black">
                  Signed In · Verified
                </span>
              </div>
            </div>
          ) : (
            <div className="flex-1">
              <label htmlFor="arcade-nickname" className="block text-xs font-bold mb-1.5">
                Your Player Name (No login needed)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="arcade-nickname"
                  type="text"
                  value={playerName}
                  onChange={(e) => updatePlayerName(e.target.value)}
                  maxLength={30}
                  placeholder="Pick any nickname"
                  className="nb-input flex-1 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => updatePlayerName(generateMysteryAlias())}
                  className="nb-btn nb-btn-white px-3 py-2 text-xs shrink-0"
                >
                  Shuffle
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleJoinByCode} className="flex items-end gap-2">
            <div>
              <label htmlFor="arcade-join-code" className="block text-xs font-bold mb-1.5">
                Have a Table Code?
              </label>
              <input
                id="arcade-join-code"
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. K9M4P2"
                maxLength={10}
                className="nb-input w-36 px-3 py-2 text-sm font-mono uppercase"
              />
            </div>
            <button type="submit" className="nb-btn nb-btn-yellow px-4 py-2 text-sm">
              Join
            </button>
          </form>
        </div>
      </section>

      {error && (
        <div className="w-full max-w-5xl mx-auto px-2 sm:px-6 mb-6">
          <div
            role="alert"
            className="p-3 bg-[#FF5252] text-black border-[3px] border-black font-bold text-xs sm:text-sm flex items-center justify-between gap-2"
          >
            <span>{error}</span>
            <button type="button" onClick={() => setError("")} className="underline cursor-pointer">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Game Catalog */}
      <section className="w-full max-w-5xl mx-auto px-2 sm:px-6 mb-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {ARCADE_CATALOG.map((game) => (
            <article key={game.id} data-arcade-card className="nb-card p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className={`nb-badge ${game.badgeBg} text-black border-black`}>
                    {game.tag}
                  </span>
                  <span className="nb-badge bg-white text-black border-black">2 Players</span>
                </div>
                <h2 className="text-2xl font-bold mb-2">{game.title}</h2>
                <p className="text-sm opacity-80 leading-relaxed">{game.desc}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={Boolean(busyGame)}
                  onClick={() => handleOpenTable(game.id, { isPrivate: false, quickMatch: true })}
                  className="nb-btn nb-btn-yellow px-4 py-2 text-xs sm:text-sm flex-1"
                >
                  {busyGame === `${game.id}-qm` ? "Opening..." : "Quick Match"}
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyGame)}
                  onClick={() => handleOpenTable(game.id, { isPrivate: true, quickMatch: false })}
                  className="nb-btn nb-btn-blue px-3.5 py-2 text-xs sm:text-sm"
                >
                  {busyGame === `${game.id}-priv` ? "Creating..." : "Invite Friend"}
                </button>
                <button
                  type="button"
                  onClick={() => handleStartBot(game.id)}
                  className="nb-btn nb-btn-white px-3.5 py-2 text-xs sm:text-sm"
                >
                  vs Bot
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Open Public Tables */}
      <section className="w-full max-w-5xl mx-auto px-2 sm:px-6">
        <div className="flex items-center gap-3 mb-4">
          <h2 className="text-xl sm:text-2xl font-bold">Open Tables</h2>
          <span className="nb-badge bg-[#FFEB3B] text-black border-black">
            {publicTables.length} waiting
          </span>
        </div>

        {publicTables.length === 0 ? (
          <div className="nb-card p-8 text-center">
            <p className="font-bold text-base mb-1">No open tables waiting right now</p>
            <p className="text-xs sm:text-sm opacity-75">
              Click <strong>Quick Match</strong> on any game above to open a table or play{" "}
              <strong>vs Bot</strong> immediately!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {publicTables.map((t) => {
              const meta = ARCADE_CATALOG.find((g) => g.id === t.gameType);
              return (
                <div
                  key={t.code}
                  data-open-table
                  className="nb-card p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span
                      className={`nb-badge ${meta?.badgeBg || "bg-white"} text-black border-black mb-1.5`}
                    >
                      {meta?.title || t.gameType}
                    </span>
                    <div className="font-bold text-sm truncate">Host: {t.hostName}</div>
                    <div className="text-xs font-mono opacity-70">#{t.code}</div>
                  </div>
                  <Link
                    to={`/arcade/${t.code}`}
                    onClick={() => safeName()}
                    className="nb-btn nb-btn-yellow px-3.5 py-2 text-xs shrink-0"
                  >
                    Play
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default Arcade;
