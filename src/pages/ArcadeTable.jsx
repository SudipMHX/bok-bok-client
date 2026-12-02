import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { io } from "socket.io-client";
import {
  getArcadeTable,
  getStoredAuthToken,
  recordBotArcadeResult,
  recordGuestBotMatch,
} from "../services/api";
import { useAuth } from "../context/useAuth";
import { generateMysteryAlias, getOrCreateParticipantId } from "../utils/identity";
import {
  ARCADE_CATALOG,
  createLocalBotMatch,
  pickLocalBotMove,
  stepLocalBotMatch,
} from "../components/arcade/arcadeConstants";
import TicTacToeBoard from "../components/arcade/TicTacToeBoard";
import ConnectFourBoard from "../components/arcade/ConnectFourBoard";
import RpsArena from "../components/arcade/RpsArena";
import WordDuelBoard from "../components/arcade/WordDuelBoard";
import { gsap, MOTION_ALLOWED_QUERY, prefersReducedMotion, useGSAP } from "../lib/gsap";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL;

function readSavedArcadeName() {
  try {
    return (localStorage.getItem("bokbok_arcade_name") || "").trim().slice(0, 30);
  } catch {
    return "";
  }
}

function saveArcadeName(name) {
  try {
    if (name.trim()) localStorage.setItem("bokbok_arcade_name", name.trim().slice(0, 30));
  } catch {
    // ignore storage errors
  }
}

const ArcadeTable = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, token, setSession } = useAuth();

  const isBotRoute = Boolean(id && id.toLowerCase().startsWith("bot-"));
  const botGameType = isBotRoute ? id.slice(4).toLowerCase() : null;
  const botMeta = isBotRoute ? ARCADE_CATALOG.find((g) => g.id === botGameType) : null;
  const tableCode = !isBotRoute && id ? id.trim().toUpperCase() : "";
  const isValidTableCode = isBotRoute || /^[A-Z0-9]{4,10}$/.test(tableCode);

  const [playerId] = useState(() => getOrCreateParticipantId("arcade"));
  const [playerName, setPlayerName] = useState(
    () => user?.username || readSavedArcadeName()
  );
  const effectivePlayerName = user?.username || playerName;
  const [nameInput, setNameInput] = useState(
    () => user?.username || readSavedArcadeName() || generateMysteryAlias()
  );

  const [tableStatus, setTableStatus] = useState(() =>
    !isValidTableCode ? "notfound" : isBotRoute ? "ready" : "loading"
  ); // loading | ready | notfound
  const [tableSummary, setTableSummary] = useState(null);
  const [activeTable, setActiveTable] = useState(() =>
    isBotRoute && botMeta
      ? createLocalBotMatch(botMeta.id, user?.username || readSavedArcadeName() || "Player 1")
      : null
  );
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const socketRef = useRef(null);
  const tableShellRef = useRef(null);
  const prevScoresRef = useRef(null);
  const score0Ref = useRef(null);
  const score1Ref = useRef(null);
  const recordedBotNoncesRef = useRef(new Set());

  // Fetch table metadata for real multiplayer tables (/arcade/:code)
  useEffect(() => {
    if (isBotRoute || !isValidTableCode) return undefined;
    let active = true;
    getArcadeTable(tableCode)
      .then((res) => {
        if (!active) return;
        setTableSummary(res.data?.data || null);
        setTableStatus("ready");
      })
      .catch(() => {
        if (!active) return;
        setTableStatus("notfound");
      });
    return () => {
      active = false;
    };
  }, [isBotRoute, isValidTableCode, tableCode]);

  const socketMissingError =
    !isBotRoute && tableStatus === "ready" && effectivePlayerName && !SOCKET_URL
      ? "Live multiplayer server URL is not configured."
      : "";

  // Connect Socket.IO once player has a name & table exists
  useEffect(() => {
    if (isBotRoute || tableStatus !== "ready" || !effectivePlayerName || !SOCKET_URL) return undefined;

    const authToken = token || getStoredAuthToken();
    const socket = io(SOCKET_URL, {
      transports: ["websocket"],
      ...(authToken ? { auth: { token: authToken } } : {}),
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit(
        "arcade_join",
        { code: tableCode, playerName: effectivePlayerName, playerId },
        (ack) => {
          if (ack?.success) {
            setActiveTable(ack.data);
            setError("");
          } else if (ack?.message) {
            setError(ack.message);
            if (ack.code === "REGISTERED_USERNAME" && !user?.username) {
              setPlayerName("");
            }
          }
        }
      );
    });

    socket.on("arcade_state", (view) => {
      setActiveTable(view);
      setError("");
    });

    socket.on("arcade_notice", ({ message }) => {
      if (message) setNotice(message);
    });

    socket.on("connect_error", () => {
      setError("Unable to connect to multiplayer game server.");
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isBotRoute, tableStatus, tableCode, effectivePlayerName, playerId, token, user?.username]);

  // Persist completed vs-Bot rounds (signed-in stats + global ArcadeMatch storage)
  useEffect(() => {
    if (!activeTable?.isBot || activeTable.status !== "finished") return;
    const nonce =
      activeTable.roundNonce ||
      `${activeTable.gameType}-${(activeTable.scores || [0, 0]).join("-")}`;
    if (recordedBotNoncesRef.current.has(nonce)) return;
    recordedBotNoncesRef.current.add(nonce);

    const isDraw = Boolean(activeTable.state?.isDraw);
    const isWin = !isDraw && activeTable.state?.winner === activeTable.yourIndex;
    const result = isDraw ? "draw" : isWin ? "win" : "loss";
    const scoreLine = `${activeTable.scores?.[0] ?? 0}-${activeTable.scores?.[1] ?? 0}`;

    if (token) {
      recordBotArcadeResult({
        gameType: activeTable.gameType,
        result,
        scoreLine,
        matchNonce: nonce,
      })
        .then((res) => {
          const updatedUser = res?.data?.data?.user;
          if (updatedUser) {
            setSession(token, updatedUser);
          }
        })
        .catch(() => {
          recordedBotNoncesRef.current.delete(nonce);
        });
    } else if (typeof recordGuestBotMatch === "function") {
      recordGuestBotMatch({
        gameType: activeTable.gameType,
        result,
        scoreLine,
        playerName: effectivePlayerName || "Guest",
        playerId,
        matchNonce: nonce,
      }).catch(() => {});
    }
  }, [activeTable, token, setSession, effectivePlayerName, playerId]);

  // Local Bot Turn & Word Duel Race Loop
  useEffect(() => {
    if (!activeTable?.isBot || activeTable.status !== "playing") return undefined;
    const { gameType, state } = activeTable;

    if ((gameType === "tictactoe" || gameType === "connect4") && state.turn === 1) {
      const timer = setTimeout(() => {
        const move = pickLocalBotMove(activeTable);
        if (move) {
          setActiveTable((prev) => (prev?.isBot ? stepLocalBotMatch(prev, 1, move) : prev));
        }
      }, 420);
      return () => clearTimeout(timer);
    }

    if (gameType === "wordduel" && !state.finishedPlayers?.[1]) {
      const timer = setTimeout(() => {
        const move = pickLocalBotMove(activeTable);
        if (move) {
          setActiveTable((prev) => (prev?.isBot ? stepLocalBotMatch(prev, 1, move) : prev));
        }
      }, 3200);
      return () => clearTimeout(timer);
    }

    return undefined;
  }, [activeTable]);

  const handleMove = (move) => {
    if (!activeTable) return;
    if (activeTable.isBot) {
      setActiveTable((prev) => (prev?.isBot ? stepLocalBotMatch(prev, 0, move) : prev));
      return;
    }
    socketRef.current?.emit("arcade_move", { code: activeTable.code, move }, (ack) => {
      if (ack && !ack.success && ack.message) setError(ack.message);
    });
  };

  const handleRematch = () => {
    if (!activeTable) return;
    if (activeTable.isBot) {
      const nextStarter = activeTable.starterIndex === 0 ? 1 : 0;
      setActiveTable(
        createLocalBotMatch(
          activeTable.gameType,
          effectivePlayerName || "Player 1",
          activeTable.scores,
          nextStarter
        )
      );
      return;
    }
    socketRef.current?.emit("arcade_rematch", { code: activeTable.code }, (ack) => {
      if (ack && !ack.success && ack.message) setError(ack.message);
    });
  };

  const handleLeave = () => {
    if (activeTable && !activeTable.isBot) {
      socketRef.current?.emit("arcade_leave", { code: activeTable.code });
    }
    navigate("/arcade");
  };

  const inviteUrl = `${window.location.origin}/arcade/${tableCode}`;

  const handleCopyInvite = () => {
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  const handleShareInvite = () => {
    if (navigator.share) {
      navigator
        .share({
          title: `Play ${activeMeta?.title || "BokBok Arcade"} with me!`,
          text: `Join my BokBok game table #${tableCode} — no login needed.`,
          url: inviteUrl,
        })
        .catch(() => {});
    } else {
      handleCopyInvite();
    }
  };

  const activeMeta = ARCADE_CATALOG.find(
    (g) => g.id === (activeTable?.gameType || tableSummary?.gameType || botGameType)
  );

  // Animate table shell entrance once active table mounts
  const activeKey = activeTable ? `${activeTable.code || "bot"}-${activeTable.gameType}` : "";
  useGSAP(
    () => {
      if (!activeKey) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-table-shell]", {
          y: 18,
          scale: 0.97,
          opacity: 0,
          duration: 0.4,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: tableShellRef, dependencies: [activeKey] }
  );

  // Pulse scoreboard pills when a player scores, and pop the match result bar
  const score0 = activeTable?.scores?.[0] ?? 0;
  const score1 = activeTable?.scores?.[1] ?? 0;
  const matchStatus = activeTable?.status || "";

  useEffect(() => {
    if (!activeTable) {
      prevScoresRef.current = null;
      return;
    }
    const prev = prevScoresRef.current;
    prevScoresRef.current = [score0, score1];
    if (!prev || prefersReducedMotion()) return;

    if (score0 > prev[0] && score0Ref.current) {
      gsap.fromTo(
        score0Ref.current,
        { scale: 1.28 },
        { scale: 1, duration: 0.4, ease: "back.out(2.2)", clearProps: "transform" }
      );
    }
    if (score1 > prev[1] && score1Ref.current) {
      gsap.fromTo(
        score1Ref.current,
        { scale: 1.28 },
        { scale: 1, duration: 0.4, ease: "back.out(2.2)", clearProps: "transform" }
      );
    }
  }, [activeTable, score0, score1]);

  useGSAP(
    () => {
      if (matchStatus !== "finished") return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-match-result]", {
          y: 16,
          scale: 0.92,
          opacity: 0,
          duration: 0.42,
          ease: "back.out(1.8)",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: tableShellRef, dependencies: [matchStatus] }
  );

  if ((isBotRoute && !botMeta) || tableStatus === "notfound") {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4">
        <div className="nb-card-lg max-w-md w-full p-8 text-center">
          <div className="inline-block bg-[#FF5252] text-black border-[3px] border-black shadow-[4px_4px_0px_#000] px-5 py-2 text-4xl font-bold mb-4">
            404
          </div>
          <h1 className="text-2xl font-bold mb-2">Game Table Not Found</h1>
          <p className="text-sm opacity-80 mb-6">
            This Arcade table does not exist or has already ended.
          </p>
          <Link to="/arcade" className="nb-btn nb-btn-yellow px-6 py-3 text-sm">
            Back to Arcade
          </Link>
        </div>
      </div>
    );
  }

  if (tableStatus === "loading") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="nb-card px-8 py-6 flex items-center gap-3">
          <span className="nb-loading-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="font-bold text-sm uppercase tracking-wider">Loading table...</span>
        </div>
      </div>
    );
  }

  // Invited visitor with no saved nickname yet (never shown if signed in)
  if (!isBotRoute && !effectivePlayerName) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4">
        <Helmet>
          <title>Join {activeMeta?.title || "Game"} #{tableCode} — BokBok Arcade</title>
        </Helmet>
        <div className="nb-card-lg max-w-md w-full p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className={`nb-badge ${activeMeta?.badgeBg || "bg-[#FFEB3B]"} border-black text-black`}>
              {activeMeta?.title || "Multiplayer Game"}
            </span>
            <span className="nb-badge bg-white text-black border-black font-mono">
              #{tableCode}
            </span>
          </div>
          <h1 className="text-2xl font-bold mb-2">
            You&apos;re invited to play!
          </h1>
          <p className="text-sm opacity-80 mb-5">
            {tableSummary?.hostName ? `${tableSummary.hostName} is waiting at this table. ` : ""}
            Pick any nickname to join — no account required.
          </p>
          {error && (
            <div role="alert" className="mb-4 p-3 bg-[#FF5252] border-[3px] border-black font-bold text-xs">
              {error}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = nameInput.trim();
              if (!clean) return;
              setError("");
              saveArcadeName(clean);
              setPlayerName(clean);
            }}
            className="flex flex-col gap-3"
          >
            <div className="flex gap-2">
              <input
                autoFocus
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={30}
                placeholder="Your nickname"
                required
                className="nb-input flex-1 px-3.5 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={() => setNameInput(generateMysteryAlias())}
                className="nb-btn nb-btn-white px-3 py-2 text-xs"
              >
                Shuffle
              </button>
            </div>
            <button type="submit" className="nb-btn nb-btn-yellow w-full py-3 text-sm">
              Join Game Table
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div ref={tableShellRef} className="min-h-screen max-w-3xl mx-auto px-2 sm:px-6 pt-8 pb-16">
      <Helmet>
        <title>
          {activeMeta?.title || "Arcade"} {isBotRoute ? "vs Bot" : `#${tableCode}`} — BokBok
        </title>
      </Helmet>

      {(error || socketMissingError || notice) && (
        <div className="mb-4 flex flex-col gap-2">
          {(error || socketMissingError) && (
            <div role="alert" className="p-3 bg-[#FF5252] border-[3px] border-black font-bold text-xs sm:text-sm flex justify-between gap-2">
              <span>{error || socketMissingError}</span>
              {error && (
                <button type="button" onClick={() => setError("")} className="underline cursor-pointer">
                  Dismiss
                </button>
              )}
            </div>
          )}
          {notice && (
            <div className="p-3 bg-[#FFEB3B] border-[3px] border-black font-bold text-xs sm:text-sm flex justify-between gap-2">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice("")} className="underline cursor-pointer">
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}

      {!activeTable ? (
        <div className="nb-card p-8 text-center flex flex-col items-center gap-3">
          <p className="font-bold text-sm">Connecting to table #{tableCode}...</p>
          {!user?.username && error && (
            <button
              type="button"
              onClick={() => {
                setPlayerName("");
                setError("");
              }}
              className="nb-btn nb-btn-yellow px-4 py-2 text-xs"
            >
              Change Player Name
            </button>
          )}
        </div>
      ) : (
        <div data-table-shell className="nb-card-lg p-5 sm:p-8">
          {/* Header & Scoreboard */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b-[3px] border-black">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className={`nb-badge ${activeMeta?.badgeBg || "bg-[#FFEB3B]"} border-black text-black`}>
                  {activeMeta?.title}
                </span>
                {!activeTable.isBot ? (
                  <span className="nb-badge bg-white text-black border-black font-mono">
                    #{activeTable.code}
                  </span>
                ) : (
                  <span className="nb-badge bg-white text-black border-black">Solo vs Bot</span>
                )}
              </div>
              <div className="text-sm font-bold flex flex-wrap items-center gap-2 mt-2">
                <span ref={score0Ref} className="inline-block px-2 py-0.5 bg-[#FFEB3B] border-2 border-black">
                  {activeTable.players[0]?.name || "Player 1"}: {activeTable.scores[0]}
                </span>
                <span>vs</span>
                <span ref={score1Ref} className="inline-block px-2 py-0.5 bg-[#2196F3] border-2 border-black">
                  {activeTable.players[1]?.name || "Waiting..."}: {activeTable.scores[1]}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLeave}
              className="nb-btn nb-btn-red px-3.5 py-1.5 text-xs"
            >
              Leave Table
            </button>
          </div>

          {/* Useful Invite Link Banner (visible when waiting or anytime in multiplayer) */}
          {!activeTable.isBot && (
            <div className="mb-6 p-3 bg-[#FFFBEB] border-2 border-black">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    {activeTable.status === "waiting"
                      ? "Share this invite link so a friend can join immediately (no login needed):"
                      : "Table Invite Link:"}
                  </div>
                  <div className="text-xs font-mono font-bold truncate opacity-80 mt-0.5">
                    {inviteUrl}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className={`nb-btn px-3 py-1.5 text-xs ${
                      copiedLink ? "nb-btn-green" : "nb-btn-yellow"
                    }`}
                  >
                    {copiedLink ? "Copied!" : "Copy Link"}
                  </button>
                  <button
                    type="button"
                    onClick={handleShareInvite}
                    className="nb-btn nb-btn-blue px-3 py-1.5 text-xs"
                  >
                    Share
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Game Board */}
          {activeTable.gameType === "tictactoe" && (
            <TicTacToeBoard table={activeTable} onMove={handleMove} />
          )}
          {activeTable.gameType === "connect4" && (
            <ConnectFourBoard table={activeTable} onMove={handleMove} />
          )}
          {activeTable.gameType === "rps" && (
            <RpsArena table={activeTable} onMove={handleMove} />
          )}
          {activeTable.gameType === "wordduel" && (
            <WordDuelBoard table={activeTable} onMove={handleMove} />
          )}

          {/* Match Result & Rematch */}
          {activeTable.status === "finished" && (
            <div
              data-match-result
              className="mt-6 pt-5 border-t-[3px] border-black flex flex-col sm:flex-row items-center justify-between gap-3"
            >
              <div className="text-base sm:text-lg font-bold">
                {activeTable.state.isDraw
                  ? "It's a Draw!"
                  : activeTable.state.winner === activeTable.yourIndex
                    ? "You Won the Round!"
                    : `${
                        activeTable.players[activeTable.state.winner]?.name || "Opponent"
                      } Won!`}
              </div>
              <button
                type="button"
                disabled={!activeTable.isBot && activeTable.youVotedRematch}
                onClick={handleRematch}
                className="nb-btn nb-btn-yellow px-6 py-2.5 text-sm"
              >
                {activeTable.isBot
                  ? "Play Again"
                  : activeTable.youVotedRematch
                    ? `Waiting for Opponent (${activeTable.rematchCount}/2)`
                    : `Rematch${activeTable.rematchCount > 0 ? ` (${activeTable.rematchCount}/2)` : ""}`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ArcadeTable;
