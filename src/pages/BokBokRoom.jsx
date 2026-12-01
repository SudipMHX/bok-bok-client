import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { getRoomById, getMessages } from "../services/api";
import { Helmet } from "react-helmet-async";
import { gsap, useGSAP, MOTION_ALLOWED_QUERY } from "../lib/gsap";

const MAX_CHARS = 500;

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

const formatTime = (ts) => {
  if (!ts) return "";
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const readStoredName = (roomId) => {
  try {
    const stored = localStorage.getItem(`bokbok_name_${roomId}`);
    return stored && typeof stored === "string" ? stored.trim().slice(0, 30) : "";
  } catch {
    return "";
  }
};

const getInitials = (name = "") => name.slice(0, 1).toUpperCase() || "?";

const avatarColors = [
  "bg-[#FFEB3B]",
  "bg-[#2196F3]",
  "bg-[#FF5252]",
  "bg-[#4CAF50]",
  "bg-[#FF9800]",
];

const getAvatarColor = (name = "") => {
  let hash = 0;
  for (let c of name) hash += c.charCodeAt(0);
  return avatarColors[hash % avatarColors.length];
};

// ─── Message Bubble ───────────────────────────────────────────────────────────

const ChatBubble = ({ msg, isMine }) => {
  const bubbleRef = useRef(null);

  useGSAP(
    () => {
      if (!msg.animate) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from(bubbleRef.current, {
          y: 10,
          opacity: 0,
          duration: 0.22,
          ease: "power2.out",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: bubbleRef }
  );

  return (
    <div
      ref={bubbleRef}
      className={`flex items-end gap-2.5 my-1 ${
        isMine ? "justify-end" : "justify-start"
      }`}
    >
      {!isMine && (
        <div className="shrink-0">
          <div
            className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-black font-bold text-sm ${getAvatarColor(
              msg.senderName
            )} border-[2px] border-black shadow-[2px_2px_0px_var(--nb-shadow-color)]`}
          >
            {getInitials(msg.senderName)}
          </div>
        </div>
      )}
      <div
        className={`flex flex-col ${
          isMine ? "items-end" : "items-start"
        } max-w-[82vw] sm:max-w-[75%]`}
      >
        <div className="mb-1 text-xs font-bold flex items-center gap-1.5">
          {!isMine && <span>{msg.senderName}</span>}
          <time className="font-normal opacity-70">
            {formatTime(msg.createdAt)}
          </time>
          {isMine && msg.delivered && (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-4 h-4 text-[#4CAF50] bg-black p-0.5"
              aria-label="Delivered"
            >
              <path
                fillRule="evenodd"
                d="M19.916 4.626a.75.75 0 0 1 .208 1.04l-9 13.5a.75.75 0 0 1-1.154.114l-6-6a.75.75 0 0 1 1.06-1.06l5.353 5.353 8.493-12.74a.75.75 0 0 1 1.04-.207Z"
                clipRule="evenodd"
              />
            </svg>
          )}
        </div>
        <div
          className={`w-fit text-sm sm:text-[15px] leading-relaxed px-3.5 py-2.5 sm:px-4 sm:py-2.5 border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)] break-words ${
            isMine
              ? "bg-[#FFEB3B] text-black font-normal"
              : "bg-white text-black font-normal"
          }`}
        >
          {msg.text}
        </div>
      </div>
    </div>
  );
};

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

const NamePrompt = ({ roomId, onSet }) => {
  const [val, setVal] = useState("");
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
    localStorage.setItem(`bokbok_name_${roomId}`, name);
    onSet(name);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div ref={cardRef} className="nb-card-lg w-full max-w-sm p-6 sm:p-8">
        <div className="mb-3">
          <span className="nb-badge bg-[#2196F3] text-black border-black">
            Room #{roomId?.slice(-6)}
          </span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold mb-2">
          <span className="inline-block bg-[#FFEB3B] text-black px-2 py-0.5 border-[3px] border-black shadow-[3px_3px_0px_var(--nb-shadow-color)]">
            What's your name?
          </span>
        </h2>
        <p className="opacity-80 mb-6 text-sm">
          Choose a display name for this session.
        </p>
        <form onSubmit={handle} className="flex flex-col gap-4">
          <input
            autoFocus
            type="text"
            aria-label="Display name"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            className="nb-input w-full px-4 py-3 text-base"
            placeholder="e.g. Anonymous Panda"
            maxLength={30}
          />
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

  const [roomInfo, setRoomInfo] = useState(null);
  const [roomStatus, setRoomStatus] = useState("loading"); // loading | ok | notfound
  const [senderName, setSenderName] = useState(() => readStoredName(roomId));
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
  const isTypingRef = useRef(false);
  const textareaRef = useRef(null);

  const [showEmoji, setShowEmoji] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [socketError, setSocketError] = useState("");
  const [isExpired, setIsExpired] = useState(false);

  // ── Validate room ──────────────────────────────────────────────────────────
  useEffect(() => {
    getRoomById(roomId)
      .then((res) => {
        setRoomInfo(res.data?.data);
        setRoomStatus("ok");
      })
      .catch(() => setRoomStatus("notfound"));
  }, [roomId]);

  // ── Record joined room in localStorage ────────────────────────────────────
  useEffect(() => {
    if (roomStatus === "ok" && roomInfo && senderName) {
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
          JSON.stringify([roomData, ...filteredRooms])
        );
      } catch (err) {
        console.error("Failed to save joined room to history", err);
      }
    }
  }, [roomStatus, roomInfo, senderName, roomId]);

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

  // ── Load initial messages ─────────────────────────────────────────────────
  const loadMessages = useCallback(
    async (pg) => {
      try {
        const res = await getMessages(roomId, pg);
        const raw = res.data?.data;
        const fetched = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.messages)
            ? raw.messages
            : [];
        return {
          items: fetched.map((m, idx) => ({
            ...m,
            _clientKey:
              m._id || `hist-${pg}-${idx}-${m.createdAt || ""}-${m.senderName || ""}`,
            animate: false,
          })),
          hasMore: fetched.length >= 50,
        };
      } catch {
        return { items: [], hasMore: false };
      }
    },
    [roomId]
  );

  useEffect(() => {
    if (roomStatus !== "ok" || !senderName) return;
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
  }, [roomStatus, senderName, loadMessages]);

  // ── Socket setup ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (roomStatus !== "ok" || !senderName) return;

    const socket = io(SOCKET_URL, { transports: ["websocket"] });
    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketError("");
      socket.emit("join_room", { roomId, senderName });
    });

    socket.on("error", (payload) => {
      const errMsg = payload?.message || "A connection or room error occurred.";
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

    socket.on("receive_message", (msg) => {
      if (msg.senderName === senderName) return;
      setMessages((prev) => [
        ...prev,
        {
          ...msg,
          _id:
            msg._id ||
            `live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          delivered: false,
          animate: true,
        },
      ]);
      setTimeout(
        () => bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
        30
      );
    });

    socket.on("user_typing", ({ senderName: typer }) => {
      if (!typer) {
        setTypingUsers([]);
        return;
      }
      setTypingUsers((prev) => (prev.includes(typer) ? prev : [...prev, typer]));
      setTimeout(() => {
        setTypingUsers((prev) => prev.filter((u) => u !== typer));
      }, TYPING_TIMEOUT + 500);
    });

    socket.on("stop_typing", ({ senderName: typer }) => {
      setTypingUsers((prev) => prev.filter((u) => u !== typer));
    });

    return () => socket.disconnect();
  }, [roomStatus, senderName, roomId]);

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
    if (!showInvite && !showLeaveModal) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setShowInvite(false);
        setShowLeaveModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showInvite, showLeaveModal]);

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

  // ── Send message ──────────────────────────────────────────────────────────
  const handleSend = (e) => {
    e?.preventDefault();
    const msg = text.trim();
    if (!msg || !socketRef.current) return;

    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      _id: tempId,
      senderName,
      text: msg,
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

    clearTimeout(typingTimerRef.current);
    isTypingRef.current = false;
    socketRef.current.emit("stop_typing", { roomId, senderName });

    socketRef.current.emit(
      "send_message",
      { roomId, senderName, text: msg },
      (ack) => {
        if (ack?.success) {
          setSocketError("");
          setMessages((prev) =>
            prev.map((m) =>
              m._id === tempId ? { ...m, delivered: true } : m
            )
          );
        } else {
          setSocketError(ack?.message || "Failed to send message.");
          setMessages((prev) =>
            prev.map((m) =>
              m._id === tempId ? { ...m, failed: true } : m
            )
          );
        }
      }
    );
  };

  // ── Invite ────────────────────────────────────────────────────────────────
  const copyInvite = () => {
    const url = `${window.location.origin}/room/${roomId}`;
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

  if (!senderName) return <NamePrompt roomId={roomId} onSet={setSenderName} />;

  const roomUrl = `${window.location.origin}/room/${roomId}`;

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
                <span className="hidden sm:inline opacity-50">·</span>
                <span className="font-mono font-bold hidden sm:inline bg-[#FFEB3B] text-black border border-black px-1">
                  #{roomId?.slice(-6)}
                </span>
              </p>
            </div>
          </div>

          {/* Right: stats + actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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

            {/* Share / Invite button */}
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
                  key={msg._id || msg._clientKey}
                  msg={msg}
                  isMine={msg.senderName === senderName}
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
                  {isExpired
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
