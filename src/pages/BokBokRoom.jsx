import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { io } from "socket.io-client";
import {
  burnRoomNow,
  createOneTimeInvite,
  getMessages,
  getRoomById,
  toggleRoomLock,
  verifyRoomAccess,
} from "../services/api";
import { Helmet } from "react-helmet-async";
import { gsap, useGSAP, MOTION_ALLOWED_QUERY } from "../lib/gsap";
import { getStoredAuthToken } from "../services/api";
import {
  generateMysteryAlias,
  getOrCreateParticipantId,
  readAccessTicket,
  readAdminToken,
  readStoredSessionName,
  saveAccessTicket,
  saveSessionName,
  wipeAllLocalBokBokTraces,
} from "../utils/identity";
import { decryptMessage, encryptMessage, extractKeyFromHash } from "../utils/e2ee";
import { useAuth } from "../context/useAuth";
import ChatBubble from "../components/room/ChatBubble";
import BattleModal from "../components/room/BattleModal";
import {
  CHALLENGE_KINDS,
  GHOST_OPTIONS,
  ICEBREAKER_CATEGORIES,
  MAX_CHARS,
  ROOM_MOODS,
  ROOM_TEMPLATES,
} from "../components/room/roomConstants";

const EMOJI_LIST = [
  "😀","😂","😍","🥰","😎","🤔","😢","😡","🥳","🤩",
  "👍","👎","🙌","🔥","❤️","💔","✨","🎉","🤣","😭",
  "🙏","💯","🤦","🤷","👀","💪","🫡","😴","🤯","😇",
  "🍕","🍔","🎮","🎵","🚀","⚽","🌙","☀️","🌈","🐶",
];

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL;
const TYPING_TIMEOUT = 2000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns remaining milliseconds until `expiresAt`, or 0 if already expired. */
const getRemainingMs = (expiresAt) =>
  Math.max(0, new Date(expiresAt).getTime() - Date.now());

/** Formats milliseconds into a smart human-readable countdown. */
const formatCountdown = (ms) => {
  if (!ms) return null;
  const totalSec = Math.floor(ms / 1000);
  const totalMin = Math.floor(totalSec / 60);
  const totalHrs = Math.floor(totalSec / 3600);
  const totalDays = Math.floor(totalSec / 86400);

  const pad = (n) => String(n).padStart(2, "0");

  if (totalMin < 30) {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  } else if (totalDays < 30) {
    const d = totalDays;
    const h = totalHrs % 24;
    return `${d}d ${h}h`;
  } else if (totalDays < 365) {
    const mo = Math.floor(totalDays / 30);
    const d = totalDays % 30;
    return `${mo}mo ${d}d`;
  } else {
    const yr = Math.floor(totalDays / 365);
    return `${yr}yr`;
  }
};

const readStoredName = (roomId) => readStoredSessionName(roomId).name;

// ─── System Message ───────────────────────────────────────────────────────────

const SystemMsg = ({ text, animate = false }) => {
  const sysRef = useRef(null);

  useGSAP(
    () => {
      if (!animate) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from(sysRef.current, {
          y: 6,
          opacity: 0,
          duration: 0.2,
          ease: "power2.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: sysRef }
  );

  return (
    <div ref={sysRef} className="flex justify-center my-3">
      <span className="nb-badge bg-white text-black border-black">
        {text}
      </span>
    </div>
  );
};

// ─── 404 View ─────────────────────────────────────────────────────────────────

const NotFound = ({ roomId }) => {
  const navigate = useNavigate();
  const cardRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from(cardRef.current, {
          y: 18,
          opacity: 0,
          duration: 0.4,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: cardRef }
  );

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div ref={cardRef} className="nb-card-lg max-w-md w-full p-8 text-center">
        <div className="inline-block bg-[#FF5252] text-black border-[3px] border-black shadow-[4px_4px_0px_var(--nb-shadow-color)] px-5 py-2 text-4xl font-bold mb-5">
          404
        </div>
        <h2 className="text-2xl font-bold mb-2">Room Not Found</h2>
        <p className="opacity-80 mb-6 text-sm sm:text-base">
          The room{" "}
          <span className="font-mono font-bold bg-[#FFEB3B] text-black border-2 border-black px-1.5 py-0.5">
            {roomId}
          </span>{" "}
          does not exist or has expired.
        </p>
        <button
          type="button"
          onClick={() => navigate("/room")}
          className="nb-btn nb-btn-yellow px-8 py-3 text-sm sm:text-base"
        >
          Back to Rooms
        </button>
      </div>
    </div>
  );
};

// ─── Name Prompt ──────────────────────────────────────────────────────────────

const NamePrompt = ({ roomId, onSet, initialError = "" }) => {
  const [val, setVal] = useState("");
  const [disposable, setDisposable] = useState(false);
  const cardRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from(cardRef.current, {
          y: 18,
          opacity: 0,
          duration: 0.4,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: cardRef }
  );

  const handle = (e) => {
    e.preventDefault();
    const name = val.trim();
    if (!name) return;
    saveSessionName(roomId, name, disposable);
    onSet(name, disposable);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div ref={cardRef} className="nb-card-lg w-full max-w-sm p-6 sm:p-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="nb-badge bg-[#2196F3] text-black border-black">
            Room #{roomId?.slice(-6)}
          </span>
          <button
            type="button"
            onClick={() => setVal(generateMysteryAlias())}
            className="nb-btn nb-btn-white px-2.5 py-1 text-xs"
          >
            Shuffle Alias
          </button>
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold mb-2">
          <span className="inline-block bg-[#FFEB3B] text-black px-2 py-0.5 border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)]">
            What's your name?
          </span>
        </h2>
        <p className="opacity-80 mb-5 text-sm">
          Pick any nickname or generate a mystery alias for this session.
        </p>
        {initialError && (
          <div role="alert" className="mb-4 p-3 bg-[#FF5252] border-2 border-black text-xs font-bold">
            {initialError}
          </div>
        )}
        <form onSubmit={handle} className="flex flex-col gap-4">
          <input
            autoFocus
            type="text"
            aria-label="Display name"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            className="nb-input w-full px-4 py-3 text-base"
            placeholder="e.g. Neon Otter 42"
            maxLength={30}
          />
          <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer select-none">
            <input
              type="checkbox"
              checked={disposable}
              onChange={(e) => setDisposable(e.target.checked)}
              className="nb-checkbox"
            />
            <span>Disposable mode (forget identity on tab close)</span>
          </label>
          <button
            type="submit"
            className="nb-btn nb-btn-yellow py-3.5 text-base"
            disabled={!val.trim()}
          >
            Enter Room
          </button>
        </form>
      </div>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

const BokBokRoom = () => {
  const { id: roomId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const [roomInfo, setRoomInfo] = useState(null);
  const [roomStatus, setRoomStatus] = useState("loading"); // loading | ok | notfound
  const [customSenderName, setCustomSenderName] = useState(() => readStoredName(roomId));
  const [confessionAlias, setConfessionAlias] = useState("");
  const [nameRejectError, setNameRejectError] = useState("");
  const roomTemplate = roomInfo?.template || "standard";
  const senderName = user?.username
    ? roomTemplate === "confession"
      ? confessionAlias || user.username
      : user.username
    : customSenderName;
  const [isDisposable, setIsDisposable] = useState(
    () => readStoredSessionName(roomId).disposable
  );
  const [participantId, setParticipantId] = useState(() =>
    getOrCreateParticipantId(roomId)
  );
  const [adminToken] = useState(() => readAdminToken(roomId));
  const [accessTicket, setAccessTicket] = useState(() => readAccessTicket(roomId));
  const [passcodeInput, setPasscodeInput] = useState("");
  const [passcodeError, setPasscodeError] = useState("");
  const [verifyingAccess, setVerifyingAccess] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [userCount, setUserCount] = useState(0);
  const [typingUsers, setTypingUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [timeLeft, setTimeLeft] = useState(null);

  const shellRef = useRef(null);
  const headerRef = useRef(null);
  const composerRef = useRef(null);
  const onlineBadgeRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const inviteBoxRef = useRef(null);
  const leaveBoxRef = useRef(null);
  const prevUserCountRef = useRef(0);
  const didInitialScrollRef = useRef(false);

  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const chatContainerRef = useRef(null);
  const typingTimerRef = useRef(null);
  const remoteTypingTimersRef = useRef(new Map());
  const isTypingRef = useRef(false);
  const textareaRef = useRef(null);

  const [showEmoji, setShowEmoji] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [socketError, setSocketError] = useState("");
  const [isExpired, setIsExpired] = useState(false);
  const [roomMood, setRoomMood] = useState("Chill");
  const [showMoodMenu, setShowMoodMenu] = useState(false);
  const [ghostSeconds, setGhostSeconds] = useState(null);
  const [showGhostMenu, setShowGhostMenu] = useState(false);
  const [showIcebreakerMenu, setShowIcebreakerMenu] = useState(false);
  const [showChallengeMenu, setShowChallengeMenu] = useState(false);
  const [showBattleModal, setShowBattleModal] = useState(false);
  const [showHostModal, setShowHostModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [e2eeKey] = useState(() => extractKeyFromHash());
  const [isLocked, setIsLocked] = useState(false);
  const [isBurned, setIsBurned] = useState(false);
  const [oneTimeUrl, setOneTimeUrl] = useState("");
  const [oneTimeCopied, setOneTimeCopied] = useState(false);
  const [whisperTarget, setWhisperTarget] = useState(null);

  // ── Validate room & redeem optional 1-time invite token ──────────────────
  useEffect(() => {
    didInitialScrollRef.current = false;
    const inviteToken = searchParams.get("invite");

    const loadRoom = async () => {
      try {
        if (inviteToken) {
          try {
            const vRes = await verifyRoomAccess(roomId, { inviteToken });
            const ticket = vRes.data?.data?.accessTicket;
            if (ticket) {
              saveAccessTicket(roomId, ticket);
              setAccessTicket(ticket);
            }
          } catch (err) {
            setPasscodeError(
              err.response?.data?.message || "Invite link is invalid or already used."
            );
          } finally {
            setSearchParams({}, { replace: true });
          }
        }
        const res = await getRoomById(roomId);
        const info = res.data?.data;
        setRoomInfo(info);
        if (info?.mood) setRoomMood(info.mood);
        if (info?.isLocked) setIsLocked(true);
        setRoomStatus("ok");
      } catch {
        setRoomStatus("notfound");
      }
    };

    loadRoom();
  }, [roomId, searchParams, setSearchParams]);

  // ── Record joined room in localStorage (skipped in disposable mode) ──────
  useEffect(() => {
    if (roomStatus === "ok" && roomInfo && senderName && !isDisposable) {
      try {
        const joinedRooms = JSON.parse(
          localStorage.getItem("bokbok_joined_rooms") || "[]"
        );
        const roomData = {
          roomId,
          roomName: roomInfo.roomName,
          nickname: senderName,
          joinedAt: Date.now(),
        };
        const filteredRooms = joinedRooms.filter((r) => r.roomId !== roomId);
        localStorage.setItem(
          "bokbok_joined_rooms",
          JSON.stringify([roomData, ...filteredRooms].slice(0, 12))
        );
      } catch (err) {
        console.error("Failed to save joined room to history", err);
      }
    }
  }, [roomStatus, roomInfo, senderName, roomId, isDisposable]);

  // ── Expiry countdown ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!roomInfo) return;
    const expiresAt =
      roomInfo.expiresAt ??
      (roomInfo.createdAt && roomInfo.expireHours
        ? new Date(roomInfo.createdAt).getTime() +
          roomInfo.expireHours * 3600_000
        : null);
    if (!expiresAt) return;

    const tick = () => {
      const rem = getRemainingMs(expiresAt);
      setTimeLeft(formatCountdown(rem));
      if (rem <= 0) {
        setIsExpired(true);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [roomInfo]);

  const needsPasscode = Boolean(roomInfo?.hasPasscode && !accessTicket);

  // ── Load initial messages ─────────────────────────────────────────────────
  const loadMessages = useCallback(
    async (pg) => {
      try {
        const res = await getMessages(roomId, pg, 50, accessTicket || null);
        const raw = res.data?.data;
        const fetched = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.messages)
            ? raw.messages
            : [];
        const items = await Promise.all(
          fetched.map(async (m, idx) => {
            let displayText = m.text;
            if (m.iv && (m.type || "chat") === "chat") {
              const dec = await decryptMessage(m.text, m.iv, e2eeKey);
              displayText = dec.text;
            }
            return {
              ...m,
              text: displayText,
              _clientKey:
                m._id || `hist-${pg}-${idx}-${m.createdAt || ""}-${m.senderName || ""}`,
              animate: false,
            };
          })
        );
        return {
          items,
          hasMore: raw?.pagination
            ? raw.pagination.page < raw.pagination.totalPages
            : fetched.length >= 50,
        };
      } catch {
        return { items: [], hasMore: false };
      }
    },
    [roomId, accessTicket, e2eeKey]
  );

  useEffect(() => {
    if (roomStatus !== "ok" || !senderName || needsPasscode) return;
    let active = true;
    loadMessages(1).then(({ items, hasMore: more }) => {
      if (!active) return;
      setMessages([...items].reverse());
      setHasMore(more);
      setPage(1);
    });
    return () => {
      active = false;
    };
  }, [roomStatus, senderName, needsPasscode, loadMessages]);

  // ── Socket setup ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (roomStatus !== "ok" || !senderName || needsPasscode) return;

    const remoteTimers = remoteTypingTimersRef.current;
    const authToken = getStoredAuthToken();
    const socket = io(SOCKET_URL, {
      transports: ["websocket"],
      ...(authToken ? { auth: { token: authToken } } : {}),
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketError("");
      socket.emit("join_room", {
        roomId,
        senderName,
        participantId,
        ...(accessTicket ? { accessTicket } : {}),
      });
    });

    socket.on("room_joined", ({ participantId: serverPid, senderName: assignedName, template: joinedTpl }) => {
      if (serverPid && serverPid !== participantId) {
        setParticipantId(serverPid);
      }
      if (assignedName && joinedTpl === "confession" && assignedName !== senderName) {
        if (user?.username) {
          setConfessionAlias(assignedName);
        } else {
          setCustomSenderName(assignedName);
        }
      }
    });

    socket.on("error", (payload) => {
      const errMsg = payload?.message || "A connection or room error occurred.";
      if (payload?.code === "REGISTERED_USERNAME" && !user?.username) {
        setNameRejectError(errMsg);
        setCustomSenderName("");
        try {
          localStorage.removeItem(`bokbok_name_${roomId}`);
          sessionStorage.removeItem(`bokbok_name_${roomId}`);
        } catch {
          // ignore
        }
        return;
      }
      setSocketError(errMsg);
      if (errMsg.toLowerCase().includes("expired")) {
        setIsExpired(true);
      }
    });

    socket.on("connect_error", () => {
      setSocketError("Unable to connect to real-time chat server.");
    });

    socket.on("system_message", (payload) => {
      const msgText = payload?.message ?? payload?.text ?? "";
      setMessages((prev) => [
        ...prev,
        {
          _id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          type: "system",
          text: msgText,
          animate: true,
        },
      ]);
    });

    socket.on("room_users_count", ({ count }) => setUserCount(count));

    socket.on("receive_message", async (msg) => {
      const isInteractiveCard = ["icebreaker", "poll", "challenge"].includes(msg.type);
      if (msg.participantId && msg.participantId === participantId && !isInteractiveCard) {
        return;
      }
      if (!msg.participantId && msg.senderName === senderName && !isInteractiveCard) {
        return;
      }
      let displayText = msg.text;
      if (msg.iv && (msg.type || "chat") === "chat") {
        const dec = await decryptMessage(msg.text, msg.iv, e2eeKey);
        displayText = dec.text;
      }
      setMessages((prev) => {
        if (msg._id && prev.some((m) => m._id === msg._id)) return prev;
        return [
          ...prev,
          {
            ...msg,
            text: displayText,
            _id:
              msg._id ||
              `live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            delivered: false,
            animate: true,
          },
        ];
      });
      setTimeout(
        () => bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
        30
      );
    });

    socket.on("receive_whisper", (whisperMsg) => {
      if (whisperMsg.participantId === participantId) return;
      setMessages((prev) => {
        if (prev.some((m) => m._id === whisperMsg._id)) return prev;
        return [...prev, { ...whisperMsg, animate: true }];
      });
      setTimeout(
        () => bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
        30
      );
    });

    socket.on("message_expired", ({ messageIds }) => {
      if (!Array.isArray(messageIds) || messageIds.length === 0) return;
      const burned = new Set(messageIds.map(String));
      setMessages((prev) => prev.filter((m) => !burned.has(String(m._id))));
    });

    socket.on("message_reaction_updated", ({ messageId, reactions }) => {
      setMessages((prev) =>
        prev.map((m) => (String(m._id) === String(messageId) ? { ...m, reactions } : m))
      );
    });

    socket.on("room_mood_updated", ({ mood }) => {
      if (mood) setRoomMood(mood);
    });

    socket.on("battle_updated", ({ messageId, meta }) => {
      setMessages((prev) =>
        prev.map((m) => (String(m._id) === String(messageId) ? { ...m, meta } : m))
      );
    });

    socket.on("question_upvoted", ({ messageId, meta }) => {
      setMessages((prev) =>
        prev.map((m) => (String(m._id) === String(messageId) ? { ...m, meta } : m))
      );
    });

    socket.on("room_locked", ({ isLocked: locked }) => {
      setIsLocked(Boolean(locked));
    });

    socket.on("room_burned", ({ message }) => {
      setIsBurned(true);
      setIsExpired(true);
      setSocketError(message || "This room was permanently burned by the host.");
    });

    socket.on("message_hidden", ({ messageId }) => {
      if (!messageId) return;
      setMessages((prev) => prev.filter((m) => String(m._id) !== String(messageId)));
    });

    socket.on("user_typing", ({ senderName: typer, participantId: typerPid, isTyping }) => {
      if (typerPid && typerPid === participantId) return;
      if (!typer) {
        for (const entry of remoteTimers.values()) clearTimeout(entry.timer);
        remoteTimers.clear();
        setTypingUsers([]);
        return;
      }
      const key = typerPid || typer;
      const prevEntry = remoteTimers.get(key);
      if (prevEntry) clearTimeout(prevEntry.timer);

      if (isTyping === false) {
        remoteTimers.delete(key);
        setTypingUsers(Array.from(remoteTimers.values(), (v) => v.name));
        return;
      }

      const timer = setTimeout(() => {
        remoteTimers.delete(key);
        setTypingUsers(Array.from(remoteTimers.values(), (v) => v.name));
      }, TYPING_TIMEOUT + 500);
      remoteTimers.set(key, { name: typer, timer });
      setTypingUsers(Array.from(remoteTimers.values(), (v) => v.name));
    });

    return () => {
      for (const entry of remoteTimers.values()) clearTimeout(entry.timer);
      remoteTimers.clear();
      clearTimeout(typingTimerRef.current);
      socket.disconnect();
    };
  }, [roomStatus, senderName, roomId, participantId, needsPasscode, accessTicket, e2eeKey, user?.username]);

  // ── Auto-scroll on mount / initial load only ──────────────────────────────
  useEffect(() => {
    if (messages.length > 0 && !didInitialScrollRef.current) {
      didInitialScrollRef.current = true;
      setTimeout(
        () => bottomRef.current?.scrollIntoView({ behavior: "auto" }),
        50
      );
    }
  }, [messages.length, roomStatus, senderName]);

  // ── GSAP: Room entrance ───────────────────────────────────────────────────
  useGSAP(
    () => {
      if (roomStatus !== "ok" || !senderName) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from(headerRef.current, {
          y: -14,
          opacity: 0,
          duration: 0.35,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
        gsap.from(composerRef.current, {
          y: 14,
          opacity: 0,
          duration: 0.35,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: shellRef, dependencies: [roomStatus, senderName] }
  );

  // ── GSAP: Online presence pop ─────────────────────────────────────────────
  useGSAP(
    () => {
      if (prevUserCountRef.current === userCount) return;
      prevUserCountRef.current = userCount;
      if (!onlineBadgeRef.current) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.fromTo(
          onlineBadgeRef.current,
          { scale: 1.12 },
          { scale: 1, duration: 0.22, ease: "power2.out", clearProps: "transform" }
        );
      });
    },
    { scope: shellRef, dependencies: [userCount] }
  );

  // ── GSAP: Emoji picker & Modals ───────────────────────────────────────────
  useGSAP(
    () => {
      if (!showEmoji || !emojiPickerRef.current) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from(emojiPickerRef.current, {
          y: 8,
          opacity: 0,
          duration: 0.18,
          ease: "power2.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: shellRef, dependencies: [showEmoji] }
  );

  useGSAP(
    () => {
      if (!showInvite || !inviteBoxRef.current) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from(inviteBoxRef.current, {
          y: 16,
          scale: 0.96,
          opacity: 0,
          duration: 0.22,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: shellRef, dependencies: [showInvite] }
  );

  useGSAP(
    () => {
      if (!showLeaveModal || !leaveBoxRef.current) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from(leaveBoxRef.current, {
          y: 16,
          scale: 0.96,
          opacity: 0,
          duration: 0.22,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: shellRef, dependencies: [showLeaveModal] }
  );

  // Close React modals with Escape key
  useEffect(() => {
    if (!showInvite && !showLeaveModal && !showBattleModal && !showHostModal && !showPrivacyModal) {
      return;
    }
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setShowInvite(false);
        setShowLeaveModal(false);
        setShowBattleModal(false);
        setShowHostModal(false);
        setShowPrivacyModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showInvite, showLeaveModal, showBattleModal, showHostModal, showPrivacyModal]);

  // ── Infinite scroll ───────────────────────────────────────────────────────
  const handleScroll = useCallback(async () => {
    const el = chatContainerRef.current;
    if (!el || loadingOlder || !hasMore) return;
    if (el.scrollTop < 100) {
      setLoadingOlder(true);
      const nextPage = page + 1;
      const { items: older, hasMore: more } = await loadMessages(nextPage);
      if (older.length === 0) {
        setHasMore(false);
      } else {
        const prevScrollHeight = el.scrollHeight;
        setMessages((prev) => [...[...older].reverse(), ...prev]);
        setHasMore(more);
        setPage(nextPage);
        requestAnimationFrame(() => {
          el.scrollTop = el.scrollHeight - prevScrollHeight;
        });
      }
      setLoadingOlder(false);
    }
  }, [loadingOlder, hasMore, page, loadMessages]);

  // ── Typing emitters ───────────────────────────────────────────────────────
  const handleTextChange = (e) => {
    if (e.target.value.length > MAX_CHARS) return;
    setText(e.target.value);
    const ta = textareaRef.current;
    if (ta) {
      ta.style.height = "auto";
      ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`;
    }
    const socket = socketRef.current;
    if (!socket) return;
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit("typing", { roomId, senderName });
    }
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      isTypingRef.current = false;
      socket.emit("stop_typing", { roomId, senderName });
    }, TYPING_TIMEOUT);
  };

  const insertEmoji = (emoji) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const newText = text.slice(0, start) + emoji + text.slice(end);
    if (newText.length > MAX_CHARS) return;
    setText(newText);
    setShowEmoji(false);
    requestAnimationFrame(() => {
      ta.focus();
      ta.selectionStart = ta.selectionEnd = start + emoji.length;
    });
  };

  // ── Room Actions: Reactions, Mood, Icebreaker, Alias ──────────────────────
  const handleToggleReaction = useCallback(
    (messageId, emoji) => {
      if (!socketRef.current) return;
      socketRef.current.emit(
        "toggle_reaction",
        { roomId, messageId: String(messageId), emoji },
        (ack) => {
          if (ack && !ack.success && ack.message) {
            setSocketError(ack.message);
          }
        }
      );
    },
    [roomId]
  );

  const handleSelectMood = (mood) => {
    setShowMoodMenu(false);
    if (!socketRef.current) return;
    socketRef.current.emit("set_room_mood", { roomId, mood }, (ack) => {
      if (ack?.success) {
        setRoomMood(mood);
      } else if (ack?.message) {
        setSocketError(ack.message);
      }
    });
  };

  const handleTriggerIcebreaker = (category = null) => {
    setShowIcebreakerMenu(false);
    if (!socketRef.current) return;
    socketRef.current.emit("trigger_icebreaker", { roomId, category }, (ack) => {
      if (ack && !ack.success && ack.message) {
        setSocketError(ack.message);
      }
    });
  };

  const handleShuffleAlias = () => {
    if (user?.username || roomTemplate === "confession") return;
    const nextAlias = generateMysteryAlias();
    saveSessionName(roomId, nextAlias, isDisposable);
    setCustomSenderName(nextAlias);
    socketRef.current?.emit("join_room", {
      roomId,
      senderName: nextAlias,
      participantId,
    });
  };

  const handleCreateBattle = ({ question, options, durationSeconds }) => {
    if (!socketRef.current) return;
    socketRef.current.emit(
      "create_battle",
      { roomId, question, options, durationSeconds },
      (ack) => {
        if (ack && !ack.success && ack.message) {
          setSocketError(ack.message);
        }
      }
    );
  };

  const handleVoteBattle = useCallback(
    (messageId, optionId) => {
      if (!socketRef.current) return;
      socketRef.current.emit(
        "vote_battle",
        { roomId, messageId: String(messageId), optionId },
        (ack) => {
          if (ack && !ack.success && ack.message) {
            setSocketError(ack.message);
          }
        }
      );
    },
    [roomId]
  );

  const handleDrawChallenge = (kind = null) => {
    setShowChallengeMenu(false);
    if (!socketRef.current) return;
    socketRef.current.emit("draw_challenge", { roomId, kind }, (ack) => {
      if (ack && !ack.success && ack.message) {
        setSocketError(ack.message);
      }
    });
  };

  const handleUpvoteQuestion = useCallback(
    (messageId) => {
      if (!socketRef.current) return;
      socketRef.current.emit(
        "upvote_question",
        { roomId, messageId: String(messageId) },
        (ack) => {
          if (ack && !ack.success && ack.message) {
            setSocketError(ack.message);
          }
        }
      );
    },
    [roomId]
  );

  const handleReportMessage = useCallback(
    (messageId) => {
      if (!socketRef.current) return;
      socketRef.current.emit(
        "report_message",
        { roomId, messageId: String(messageId) },
        (ack) => {
          if (ack && !ack.success && ack.message) {
            setSocketError(ack.message);
          }
        }
      );
    },
    [roomId]
  );

  // ── Send message (standard, ghost, E2EE, or whisper) ──────────────────────
  const handleSend = async (e) => {
    e?.preventDefault();
    const msg = text.trim();
    if (!msg || !socketRef.current) return;

    const clientMsgId = `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    clearTimeout(typingTimerRef.current);
    isTypingRef.current = false;
    socketRef.current.emit("stop_typing", { roomId, senderName });

    if (whisperTarget) {
      const target = whisperTarget;
      const optimisticWhisper = {
        _id: clientMsgId,
        _clientKey: clientMsgId,
        type: "whisper",
        senderName,
        participantId,
        targetParticipantId: target.participantId,
        targetName: target.senderName,
        replySnippet: target.replySnippet,
        text: msg,
        createdAt: new Date().toISOString(),
        delivered: false,
        animate: true,
      };
      setMessages((prev) => [...prev, optimisticWhisper]);
      setText("");
      setWhisperTarget(null);
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      setTimeout(
        () => bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
        30
      );

      socketRef.current.emit(
        "send_whisper",
        {
          roomId,
          targetParticipantId: target.participantId,
          replySnippet: target.replySnippet,
          text: msg,
        },
        (ack) => {
          if (ack?.success) {
            setSocketError("");
            setMessages((prev) =>
              prev.map((m) =>
                m._clientKey === clientMsgId
                  ? { ...m, ...(ack.data || {}), _clientKey: clientMsgId, delivered: true }
                  : m
              )
            );
          } else {
            setSocketError(ack?.message || "Failed to send whisper.");
          }
        }
      );
      return;
    }

    const optimistic = {
      _id: clientMsgId,
      _clientKey: clientMsgId,
      senderName,
      participantId,
      text: msg,
      burnAt: ghostSeconds ? new Date(Date.now() + ghostSeconds * 1000).toISOString() : null,
      createdAt: new Date().toISOString(),
      delivered: false,
      animate: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    setText("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setTimeout(
      () => bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
      30
    );

    let wireText = msg;
    let iv = null;
    if (roomInfo?.isE2EE) {
      if (!e2eeKey) {
        setSocketError("Missing E2EE decryption key in URL fragment (#k=...).");
        return;
      }
      const enc = await encryptMessage(msg, e2eeKey);
      wireText = enc.ciphertext;
      iv = enc.iv;
    }

    socketRef.current.emit(
      "send_message",
      { roomId, senderName, text: wireText, ...(iv ? { iv } : {}), clientMsgId, ghostSeconds },
      (ack) => {
        if (ack?.success) {
          setSocketError("");
          const saved = ack.data;
          setMessages((prev) =>
            prev.map((m) =>
              m._clientKey === clientMsgId
                ? {
                    ...m,
                    ...(saved || {}),
                    text: roomInfo?.isE2EE ? msg : saved?.text || msg,
                    _id: saved?._id || clientMsgId,
                    _clientKey: clientMsgId,
                    delivered: true,
                  }
                : m
            )
          );
        } else {
          setSocketError(ack?.message || "Failed to send message.");
          setMessages((prev) =>
            prev.map((m) =>
              m._clientKey === clientMsgId ? { ...m, failed: true } : m
            )
          );
        }
      }
    );
  };

  const handleVerifyPasscode = async (e) => {
    e.preventDefault();
    setPasscodeError("");
    if (!passcodeInput.trim()) return;
    try {
      setVerifyingAccess(true);
      const res = await verifyRoomAccess(roomId, { passcode: passcodeInput });
      const ticket = res.data?.data?.accessTicket;
      if (ticket) {
        saveAccessTicket(roomId, ticket);
        setAccessTicket(ticket);
        setPasscodeInput("");
      }
    } catch (err) {
      setPasscodeError(err.response?.data?.message || "Incorrect passcode.");
    } finally {
      setVerifyingAccess(false);
    }
  };

  const handleToggleLock = async () => {
    if (!adminToken) return;
    try {
      const res = await toggleRoomLock(roomId, !isLocked, adminToken);
      setIsLocked(Boolean(res.data?.data?.isLocked));
    } catch (err) {
      setSocketError(err.response?.data?.message || "Failed to update lock.");
    }
  };

  const handleBurnRoom = async () => {
    if (!adminToken) return;
    try {
      await burnRoomNow(roomId, adminToken);
      setShowHostModal(false);
      navigate("/room");
    } catch (err) {
      setSocketError(err.response?.data?.message || "Failed to burn room.");
    }
  };

  const handleCreateOneTimeInvite = async () => {
    if (!adminToken) return;
    try {
      const res = await createOneTimeInvite(roomId, adminToken);
      const token = res.data?.data?.inviteToken;
      if (token) {
        const hashSuffix = roomInfo?.isE2EE && e2eeKey ? `#k=${e2eeKey}` : "";
        const url = `${window.location.origin}/room/${roomId}?invite=${token}${hashSuffix}`;
        setOneTimeUrl(url);
        setOneTimeCopied(false);
      }
    } catch (err) {
      setSocketError(err.response?.data?.message || "Failed to generate 1-time link.");
    }
  };

  const handlePanicWipe = () => {
    wipeAllLocalBokBokTraces();
    socketRef.current?.disconnect();
    setShowPrivacyModal(false);
    navigate("/");
  };

  // ── Invite ────────────────────────────────────────────────────────────────
  const copyInvite = () => {
    const hashSuffix = roomInfo?.isE2EE && e2eeKey ? `#k=${e2eeKey}` : "";
    const url = `${window.location.origin}/room/${roomId}${hashSuffix}`;
    if (navigator.share) {
      navigator
        .share({ title: roomInfo?.roomName || "BokBok Room", url })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(url).then(() => {
        setInviteCopied(true);
        setTimeout(() => setInviteCopied(false), 2000);
      });
    }
  };

  if (roomStatus === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="nb-card px-8 py-6 flex items-center gap-3">
          <span className="nb-loading-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="font-bold text-sm uppercase tracking-wider">
            Loading room...
          </span>
        </div>
      </div>
    );
  }

  if (roomStatus === "notfound") return <NotFound roomId={roomId} />;

  if (needsPasscode) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="nb-card-lg w-full max-w-sm p-6 sm:p-8">
          <div className="mb-3">
            <span className="nb-badge bg-[#FF5252] text-black border-black">
              Passcode Protected
            </span>
          </div>
          <h2 className="text-2xl font-bold mb-2">{roomInfo?.roomName || "Private Room"}</h2>
          <p className="text-sm opacity-80 mb-5">
            Enter the room passcode (or use a one-time invite link) to unlock.
          </p>
          <form onSubmit={handleVerifyPasscode} className="flex flex-col gap-3">
            <input
              autoFocus
              type="password"
              aria-label="Room passcode"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="Enter passcode"
              className="nb-input w-full px-4 py-3 text-sm"
              required
            />
            {passcodeError && (
              <div role="alert" className="p-2.5 bg-[#FF5252] border-2 border-black text-xs font-bold">
                {passcodeError}
              </div>
            )}
            <button
              type="submit"
              disabled={verifyingAccess}
              className="nb-btn nb-btn-yellow py-3 text-sm"
            >
              {verifyingAccess ? <span className="nb-spinner" /> : "Unlock Room"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!senderName) {
    return (
      <NamePrompt
        roomId={roomId}
        initialError={nameRejectError}
        onSet={(name, disposable = false) => {
          setNameRejectError("");
          setIsDisposable(disposable);
          setCustomSenderName(name);
        }}
      />
    );
  }

  const roomUrl = `${window.location.origin}/room/${roomId}${
    roomInfo?.isE2EE && e2eeKey ? `#k=${e2eeKey}` : ""
  }`;

  return (
    <div ref={shellRef}>
      <Helmet>
        <title>
          {roomInfo?.roomName ? `${roomInfo.roomName} — BokBok` : "Chat Room — BokBok"}
        </title>
        <meta
          name="description"
          content={`You're inside the "${roomInfo?.roomName || "BokBok"}" chat room. Real-time messaging, no account needed.`}
        />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      {/* ── Main Shell ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col h-[100dvh] w-full bg-[var(--nb-bg)] overflow-hidden sm:border-x-[3px] border-[var(--nb-border)]">
        {/* ── Top Bar ──────────────────────────────────────────────────────── */}
        <header
          ref={headerRef}
          className="shrink-0 flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 py-3 bg-[var(--nb-surface)] border-b-[3px] border-[var(--nb-border)] z-20"
        >
          {/* Left: room name + my name */}
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-3.5 h-3.5 bg-[#4CAF50] border-2 border-black shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold truncate max-w-[130px] sm:max-w-[260px] leading-tight">
                {roomInfo?.roomName || "Room"}
              </h1>
              <p className="text-[11px] leading-none mt-1 truncate flex items-center gap-1.5">
                <span className="font-bold">{senderName}</span>
                {!user?.username && roomTemplate !== "confession" && (
                  <button
                    type="button"
                    onClick={handleShuffleAlias}
                    title="Switch to a random Mystery Alias"
                    aria-label="Shuffle mystery alias"
                    className="px-1 py-0.5 bg-white border border-black font-bold text-[10px] hover:bg-[#FFEB3B] cursor-pointer"
                  >
                    Shuffle
                  </button>
                )}
                {roomTemplate !== "standard" && (
                  <span className="hidden sm:inline bg-[#FF9800] text-black border border-black px-1 font-bold">
                    {ROOM_TEMPLATES.find((t) => t.id === roomTemplate)?.label || roomTemplate}
                  </span>
                )}
                <span className="hidden sm:inline opacity-50">·</span>
                <span className="font-mono font-bold hidden sm:inline bg-[#FFEB3B] text-black border border-black px-1">
                  #{roomId?.slice(-6)}
                </span>
              </p>
            </div>
          </div>

          {/* Right: stats + actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Room Mood pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowMoodMenu((v) => !v)}
                aria-expanded={showMoodMenu}
                aria-label="Change room mood"
                className={`hidden md:inline-flex nb-badge border-black text-black cursor-pointer ${
                  ROOM_MOODS.find((m) => m.name === roomMood)?.bg || "bg-white"
                }`}
              >
                Mood: {roomMood}
              </button>
              {showMoodMenu && (
                <div className="nb-card absolute right-0 top-full mt-2 w-40 p-1.5 z-40 flex flex-col gap-1">
                  {ROOM_MOODS.map((m) => (
                    <button
                      key={m.name}
                      type="button"
                      onClick={() => handleSelectMood(m.name)}
                      className={`text-left px-2.5 py-1.5 text-xs font-bold border-2 cursor-pointer ${
                        roomMood === m.name
                          ? `${m.bg} border-black`
                          : "border-transparent hover:border-black hover:bg-[#FFEB3B]/40"
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {/* Online pill */}
            <div ref={onlineBadgeRef}>
              <div className="hidden sm:flex nb-badge bg-[#4CAF50] text-black border-black">
                <span className="w-1.5 h-1.5 bg-black" aria-hidden="true" />
                {userCount} online
              </div>
              <span
                aria-label={`${userCount} online`}
                className="nb-badge bg-[#4CAF50] text-black border-black font-mono sm:hidden"
              >
                {userCount}
              </span>
            </div>

            {/* Total joined pill — desktop only */}
            {roomInfo?.totalJoined > 0 && (
              <div className="hidden md:flex nb-badge bg-[#FFEB3B] text-black border-black">
                {roomInfo.totalJoined} joined
              </div>
            )}

            {/* Timer pill */}
            {timeLeft && (
              <>
                <div
                  className={`hidden sm:flex nb-badge font-mono border-black text-black ${
                    timeLeft <= "00:05:00"
                      ? "bg-[#FF5252]"
                      : timeLeft <= "00:30:00"
                        ? "bg-[#FF9800]"
                        : "bg-white"
                  }`}
                >
                  {timeLeft}
                </div>
                <span
                  className={`nb-badge font-mono border-black text-black sm:hidden ${
                    timeLeft <= "00:05:00"
                      ? "bg-[#FF5252]"
                      : timeLeft <= "00:30:00"
                        ? "bg-[#FF9800]"
                        : "bg-white"
                  }`}
                >
                  {timeLeft}
                </span>
              </>
            )}

            {/* Privacy Inspector button */}
            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className={`nb-btn px-2.5 sm:px-3 py-1.5 text-xs ${
                roomInfo?.isE2EE ? "nb-btn-green" : "nb-btn-white"
              }`}
              title="Privacy status & panic wipe"
              aria-label="Privacy dashboard"
            >
              {roomInfo?.isE2EE ? "E2EE" : "Privacy"}
            </button>

            {/* Share / Invite button */}
            {adminToken && (
              <button
                type="button"
                onClick={() => setShowHostModal(true)}
                className={`nb-btn px-2.5 sm:px-3 py-1.5 text-xs ${
                  isLocked ? "nb-btn-orange" : "nb-btn-white"
                }`}
                title="Host controls"
                aria-label="Host controls"
              >
                {isLocked ? "Locked" : "Host"}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowInvite(true)}
              className="nb-btn nb-btn-blue px-2.5 sm:px-3.5 py-1.5 text-xs"
              title="Share room link"
              aria-label="Share room link"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-3.5 h-3.5"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M15.75 4.5a3 3 0 1 1 .825 2.066l-8.421 4.679a3.002 3.002 0 0 1 0 1.51l8.421 4.679a3 3 0 1 1-.729 1.31l-8.421-4.678a3 3 0 1 1 0-4.132l8.421-4.679a3 3 0 0 1-.096-.755Z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="hidden sm:inline">Invite</span>
            </button>

            {/* Leave button */}
            <button
              type="button"
              onClick={() => setShowLeaveModal(true)}
              className="nb-btn nb-btn-red px-2.5 sm:px-3.5 py-1.5 text-xs"
              title="Leave room"
              aria-label="Leave room"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2.5}
                stroke="currentColor"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  d="M8.25 9V5.25A2.25 2.25 0 0 1 10.5 3h6a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-6a2.25 2.25 0 0 1-2.25-2.25V15m-3 0-3-3m0 0 3-3m-3 3H15"
                />
              </svg>
              <span className="hidden sm:inline">Leave</span>
            </button>
          </div>
        </header>

        {/* ── Messages ─────────────────────────────────────────────────────── */}
        <div
          ref={chatContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto"
        >
          <div className="w-full max-w-3xl mx-auto px-3 sm:px-5 py-4 flex flex-col gap-1 min-h-full">
            {loadingOlder && (
              <div className="flex justify-center py-3">
                <span className="nb-spinner" role="status" aria-label="Loading older messages" />
              </div>
            )}
            {!hasMore && messages.length > 0 && (
              <SystemMsg text="Beginning of conversation" />
            )}
            {messages.map((msg) =>
              msg.type === "system" ? (
                <SystemMsg
                  key={msg._id || msg._clientKey}
                  text={msg.text}
                  animate={Boolean(msg.animate)}
                />
              ) : (
                <ChatBubble
                  key={msg._clientKey || msg._id}
                  msg={msg}
                  participantId={participantId}
                  roomTemplate={roomTemplate}
                  onToggleReaction={handleToggleReaction}
                  onVoteBattle={handleVoteBattle}
                  onUpvoteQuestion={handleUpvoteQuestion}
                  onReportMessage={handleReportMessage}
                  onWhisper={(target) => {
                    setWhisperTarget(target);
                    textareaRef.current?.focus();
                  }}
                  isMine={
                    msg.participantId
                      ? msg.participantId === participantId
                      : msg.senderName === senderName
                  }
                />
              )
            )}
            <div ref={bottomRef} className="h-2" />
          </div>
        </div>

        {/* ── Composer ─────────────────────────────────────────────────────── */}
        <div
          ref={composerRef}
          className="shrink-0 bg-[var(--nb-surface)] border-t-[3px] border-[var(--nb-border)] px-3 sm:px-5 pt-2.5 pb-3 sm:pb-4 z-20"
        >
          <div className="w-full max-w-3xl mx-auto">
            {/* Typing indicator */}
            {typingUsers.length > 0 && (
              <div className="mb-2 flex items-center gap-2 pl-1">
                <span className="nb-badge bg-[#FFEB3B] text-black border-black">
                  {typingUsers.join(", ")}{" "}
                  {typingUsers.length === 1 ? "is" : "are"} typing...
                </span>
              </div>
            )}

            {/* Security / Connection / Rate-Limit Error Banner */}
            {(socketError || isExpired) && (
              <div
                role="alert"
                className="mb-2 px-3 py-2 bg-[#FF5252] text-black border-[2px] border-black font-bold text-xs flex items-center justify-between gap-2"
              >
                <span>
                  {isBurned
                    ? "This room was permanently burned by the host."
                    : isExpired
                      ? "This room has expired and can no longer accept messages."
                      : socketError}
                </span>
                {!isExpired && (
                  <button
                    type="button"
                    aria-label="Dismiss error"
                    onClick={() => setSocketError("")}
                    className="underline font-bold cursor-pointer"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            )}

            {/* Quick Ephemeral & Social Controls */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Ghost Message Toggle */}
                <div className="relative">
                  <button
                    type="button"
                    disabled={Boolean(whisperTarget)}
                    onClick={() => {
                      setShowGhostMenu((v) => !v);
                      setShowIcebreakerMenu(false);
                    }}
                    className={`nb-badge cursor-pointer disabled:opacity-50 ${
                      ghostSeconds
                        ? "bg-[#FF9800] text-black border-black"
                        : "bg-white text-black border-black"
                    }`}
                  >
                    Ghost: {ghostSeconds ? GHOST_OPTIONS.find((g) => g.seconds === ghostSeconds)?.label : "Off"}
                  </button>
                  {showGhostMenu && (
                    <div className="nb-card absolute bottom-full left-0 mb-2 p-1.5 z-40 flex items-center gap-1">
                      {GHOST_OPTIONS.map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => {
                            setGhostSeconds(opt.seconds);
                            setShowGhostMenu(false);
                          }}
                          className={`px-2 py-1 text-xs font-bold border-2 cursor-pointer ${
                            ghostSeconds === opt.seconds
                              ? "bg-[#FF9800] border-black"
                              : "border-transparent hover:border-black"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Icebreaker Prompt Drawer */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowIcebreakerMenu((v) => !v);
                      setShowGhostMenu(false);
                      setShowChallengeMenu(false);
                    }}
                    className="nb-badge bg-[#FFEB3B] text-black border-black cursor-pointer"
                  >
                    Icebreaker
                  </button>
                  {showIcebreakerMenu && (
                    <div className="nb-card absolute bottom-full left-0 mb-2 p-1.5 z-40 flex flex-wrap gap-1 w-56">
                      <button
                        type="button"
                        onClick={() => handleTriggerIcebreaker(null)}
                        className="px-2 py-1 text-xs font-bold bg-[#FFEB3B] border-2 border-black cursor-pointer"
                      >
                        Random
                      </button>
                      {ICEBREAKER_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => handleTriggerIcebreaker(cat)}
                          className="px-2 py-1 text-xs font-bold bg-white border-2 border-black hover:bg-[#FFEB3B] cursor-pointer"
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live Decision Battle */}
                <button
                  type="button"
                  onClick={() => {
                    setShowBattleModal(true);
                    setShowGhostMenu(false);
                    setShowIcebreakerMenu(false);
                    setShowChallengeMenu(false);
                  }}
                  className="nb-badge bg-[#2196F3] text-black border-black cursor-pointer"
                >
                  Battle
                </button>

                {/* Truth or Dare / 60s Challenge */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowChallengeMenu((v) => !v);
                      setShowGhostMenu(false);
                      setShowIcebreakerMenu(false);
                    }}
                    className="nb-badge bg-[#FF5252] text-black border-black cursor-pointer"
                  >
                    Play
                  </button>
                  {showChallengeMenu && (
                    <div className="nb-card absolute bottom-full left-0 mb-2 p-1.5 z-40 flex flex-wrap gap-1 w-56">
                      <button
                        type="button"
                        onClick={() => handleDrawChallenge(null)}
                        className="px-2 py-1 text-xs font-bold bg-[#FFEB3B] border-2 border-black cursor-pointer"
                      >
                        Surprise Me
                      </button>
                      {CHALLENGE_KINDS.map((kind) => (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => handleDrawChallenge(kind)}
                          className="px-2 py-1 text-xs font-bold bg-white border-2 border-black hover:bg-[#FFEB3B] cursor-pointer"
                        >
                          {kind}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mobile Mood Button */}
                <button
                  type="button"
                  onClick={() => {
                    const idx = ROOM_MOODS.findIndex((m) => m.name === roomMood);
                    const next = ROOM_MOODS[(idx + 1) % ROOM_MOODS.length];
                    handleSelectMood(next.name);
                  }}
                  className={`md:hidden nb-badge border-black text-black cursor-pointer ${
                    ROOM_MOODS.find((m) => m.name === roomMood)?.bg || "bg-white"
                  }`}
                >
                  {roomMood}
                </button>
              </div>

              {/* Active Whisper Target Chip */}
              {whisperTarget && (
                <div className="nb-badge bg-[#2196F3] text-black border-black">
                  <span>Whisper → {whisperTarget.senderName}</span>
                  <button
                    type="button"
                    aria-label="Cancel whisper"
                    onClick={() => setWhisperTarget(null)}
                    className="ml-1 font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              )}
            </div>

            {/* Emoji picker */}
            {showEmoji && (
              <div
                ref={emojiPickerRef}
                className="nb-card mb-2.5 p-2 sm:p-3 grid grid-cols-8 sm:grid-cols-10 gap-1"
              >
                {EMOJI_LIST.map((em) => (
                  <button
                    key={em}
                    type="button"
                    aria-label={`Insert ${em}`}
                    onClick={() => insertEmoji(em)}
                    className="text-lg sm:text-xl hover:bg-[#FFEB3B] border-2 border-transparent hover:border-black p-1 transition-colors leading-none cursor-pointer"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            {/* Input row */}
            <div
              className={`flex items-end gap-2 bg-white text-black border-[3px] px-3 py-2 shadow-[4px_4px_0px_var(--nb-shadow-color)] transition-colors ${
                text.length > MAX_CHARS * 0.9
                  ? "border-[#FF5252]"
                  : "border-black focus-within:border-[#2196F3]"
              }`}
            >
              {/* Emoji toggle */}
              <button
                type="button"
                aria-label="Toggle emoji picker"
                aria-expanded={showEmoji}
                onClick={() => setShowEmoji((v) => !v)}
                className={`nb-btn px-2 py-1.5 shrink-0 self-end mb-0.5 ${
                  showEmoji ? "nb-btn-yellow" : "nb-btn-white"
                }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="w-5 h-5"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm-2.625 6c-.54 0-.828.419-.936.634a1.96 1.96 0 0 0-.189.866c0 .298.059.605.189.866.108.215.395.634.936.634.54 0 .828-.419.936-.634.13-.26.189-.568.189-.866 0-.298-.059-.605-.189-.866-.108-.215-.395-.634-.936-.634Zm4.314.634c.108-.215.395-.634.936-.634.54 0 .828.419.936.634.13.26.189.568.189.866 0 .298-.059.605-.189.866-.108.215-.395.634-.936.634-.54 0-.828-.419-.936-.634a1.96 1.96 0 0 1-.189-.866c0-.298.059-.605.189-.866Zm2.023 6.828a.75.75 0 1 0-1.06-1.06 3.75 3.75 0 0 1-5.304 0 .75.75 0 0 0-1.06 1.06 5.25 5.25 0 0 0 7.424 0Z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>

              {/* Textarea */}
              <textarea
                ref={textareaRef}
                aria-label="Message input"
                disabled={isExpired}
                value={text}
                onChange={handleTextChange}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={isExpired ? "Room expired" : "Message..."}
                rows={1}
                className="flex-1 resize-none bg-transparent text-black placeholder:text-black/45 border-none outline-none focus-visible:outline-none text-sm sm:text-base leading-relaxed py-1.5 min-h-[36px] max-h-[120px] sm:max-h-[160px] overflow-y-auto disabled:opacity-50"
              />

              {/* Counter + Send */}
              <div className="flex flex-col items-center gap-1 shrink-0 self-end">
                {text.length > 0 && (
                  <span
                    className={`text-[10px] font-mono font-bold ${
                      text.length > MAX_CHARS * 0.9
                        ? "text-[#FF5252]"
                        : "text-black/60"
                    }`}
                  >
                    {MAX_CHARS - text.length}
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Send message"
                  onClick={handleSend}
                  disabled={isExpired || !text.trim()}
                  className="nb-btn nb-btn-yellow p-2"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="w-4 h-4"
                    aria-hidden="true"
                  >
                    <path d="M3.478 2.404a.75.75 0 0 0-.926.941l2.432 7.905H13.5a.75.75 0 0 1 0 1.5H4.984l-2.432 7.905a.75.75 0 0 0 .926.94 60.519 60.519 0 0 0 18.445-8.986.75.75 0 0 0 0-1.218A60.517 60.517 0 0 0 3.478 2.404Z" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <BattleModal
        isOpen={showBattleModal}
        onClose={() => setShowBattleModal(false)}
        onSubmit={handleCreateBattle}
      />

      {/* ── Invite Modal ─────────────────────────────────────────────────────── */}
      {showInvite && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60"
          onClick={() => setShowInvite(false)}
        >
          <div
            ref={inviteBoxRef}
            className="nb-modal-box w-full sm:max-w-md p-6 pb-8 sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 bg-[#2196F3] text-black border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] flex items-center justify-center shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="w-5 h-5"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M15.75 4.5a3 3 0 1 1 .825 2.066l-8.421 4.679a3.002 3.002 0 0 1 0 1.51l8.421 4.679a3 3 0 1 1-.729 1.31l-8.421-4.678a3 3 0 1 1 0-4.132l8.421-4.679a3 3 0 0 1-.096-.755Z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div>
                <h3 id="invite-modal-title" className="text-lg font-bold leading-tight">
                  Invite to Room
                </h3>
                <p className="text-xs opacity-75">
                  Share the link — anyone can join instantly
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-white text-black border-[3px] border-black p-2 shadow-[3px_3px_0px_var(--nb-shadow-color)]">
              <span className="text-xs font-mono font-bold truncate flex-1 px-1">
                {roomUrl}
              </span>
              <button
                type="button"
                onClick={copyInvite}
                className={`nb-btn px-3 py-2 text-xs shrink-0 ${
                  inviteCopied ? "nb-btn-green" : "nb-btn-yellow"
                }`}
              >
                {inviteCopied ? "Copied!" : "Copy Link"}
              </button>
            </div>
            {adminToken && (
              <div className="mt-4 pt-4 border-t-2 border-black">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold">Single-Use Invite Link</span>
                  <button
                    type="button"
                    onClick={handleCreateOneTimeInvite}
                    className="nb-btn nb-btn-blue px-2.5 py-1 text-xs"
                  >
                    Generate 1-Time Link
                  </button>
                </div>
                {oneTimeUrl && (
                  <div className="flex items-center gap-2 bg-[#FFFBEB] border-2 border-black p-2">
                    <span className="text-[11px] font-mono truncate flex-1">{oneTimeUrl}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(oneTimeUrl).then(() => {
                          setOneTimeCopied(true);
                          setTimeout(() => setOneTimeCopied(false), 2000);
                        });
                      }}
                      className={`nb-btn px-2 py-1 text-[11px] ${
                        oneTimeCopied ? "nb-btn-green" : "nb-btn-yellow"
                      }`}
                    >
                      {oneTimeCopied ? "Copied" : "Copy"}
                    </button>
                  </div>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowInvite(false)}
              className="nb-btn nb-btn-white w-full mt-4 py-2.5 text-sm"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* ── Host Controls Modal ──────────────────────────────────────────────── */}
      {showHostModal && adminToken && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="host-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60"
          onClick={() => setShowHostModal(false)}
        >
          <div
            className="nb-modal-box w-full sm:max-w-sm p-6 pb-8 sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 id="host-modal-title" className="text-lg font-bold">
                Host Controls
              </h3>
              <button
                type="button"
                onClick={() => setShowHostModal(false)}
                className="nb-btn nb-btn-white px-2.5 py-1 text-xs"
              >
                Close
              </button>
            </div>
            <div className="flex flex-col gap-3">
              <div className="p-3 bg-[#FFFBEB] border-2 border-black text-xs">
                <strong>Capacity:</strong> {userCount} / {roomInfo?.maxParticipants || 50} online
              </div>
              <button
                type="button"
                onClick={handleToggleLock}
                className={`nb-btn w-full py-2.5 text-sm ${
                  isLocked ? "nb-btn-green" : "nb-btn-orange"
                }`}
              >
                {isLocked ? "Unlock Room (Allow Joins)" : "Emergency Lock Room"}
              </button>
              <button
                type="button"
                onClick={handleBurnRoom}
                className="nb-btn nb-btn-red w-full py-2.5 text-sm"
              >
                Burn Room &amp; Purge All Messages Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Privacy Dashboard & Panic Wipe Modal ─────────────────────────────── */}
      {showPrivacyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60"
          onClick={() => setShowPrivacyModal(false)}
        >
          <div
            className="nb-modal-box w-full sm:max-w-md p-6 pb-8 sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 id="privacy-modal-title" className="text-lg font-bold">
                Privacy &amp; Ephemerality
              </h3>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="nb-btn nb-btn-white px-2.5 py-1 text-xs"
              >
                Close
              </button>
            </div>
            <div className="flex flex-col gap-2.5 text-xs mb-5">
              <div className="p-3 bg-[#FFFBEB] border-2 border-black">
                <strong>Encryption:</strong>{" "}
                {roomInfo?.isE2EE
                  ? e2eeKey
                    ? "Zero-Knowledge AES-GCM-256 active (key stays in URL #fragment; server relays ciphertext only)"
                    : "E2EE room, but decryption key (#k=) is missing from URL"
                  : "Standard TLS in transit + server-side profanity & suspicious link filtering"}
              </div>
              <div className="p-3 bg-[#FFFBEB] border-2 border-black">
                <strong>Identity:</strong>{" "}
                {roomTemplate === "confession"
                  ? "Masked Confessor alias assigned by server"
                  : isDisposable
                    ? "Disposable tab-only session (no localStorage)"
                    : "Session nickname stored locally on this device"}
              </div>
              <div className="p-3 bg-[#FFFBEB] border-2 border-black">
                <strong>Auto-Purge:</strong>{" "}
                {timeLeft ? `Room & all messages auto-delete in ${timeLeft}` : "Auto-deletes on expiry"}
              </div>
            </div>
            <button
              type="button"
              onClick={handlePanicWipe}
              className="nb-btn nb-btn-red w-full py-3 text-sm"
            >
              Panic Wipe Local Traces &amp; Exit
            </button>
          </div>
        </div>
      )}

      {/* ── Leave Confirm Modal ───────────────────────────────────────────────── */}
      {showLeaveModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60"
          onClick={() => setShowLeaveModal(false)}
        >
          <div
            ref={leaveBoxRef}
            className="nb-modal-box w-full sm:max-w-xs p-6 pb-8 sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 bg-[#FF5252] text-black border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] flex items-center justify-center mx-auto mb-3">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2.5}
                stroke="currentColor"
                className="w-6 h-6"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  d="M8.25 9V5.25A2.25 2.25 0 0 1 10.5 3h6a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-6a2.25 2.25 0 0 1-2.25-2.25V15m-3 0-3-3m0 0 3-3m-3 3H15"
                />
              </svg>
            </div>
            <h3 id="leave-modal-title" className="text-lg font-bold text-center mb-1">
              Leave Room?
            </h3>
            <p className="text-sm opacity-80 text-center mb-5">
              You can rejoin anytime with your saved nickname.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowLeaveModal(false)}
                className="nb-btn nb-btn-white flex-1 py-2.5 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLeaveModal(false);
                  navigate("/room");
                }}
                className="nb-btn nb-btn-red flex-1 py-2.5 text-sm"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BokBokRoom;
