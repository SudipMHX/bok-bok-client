import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP, MOTION_ALLOWED_QUERY } from "../../lib/gsap";
import { REACTION_EMOJIS } from "./roomConstants";

const avatarColors = [
  "bg-[#FFEB3B]",
  "bg-[#2196F3]",
  "bg-[#FF5252]",
  "bg-[#4CAF50]",
  "bg-[#FF9800]",
];

const getInitials = (name = "") => name.slice(0, 1).toUpperCase() || "?";

const getAvatarColor = (name = "") => {
  let hash = 0;
  for (const c of name) hash += c.charCodeAt(0);
  return avatarColors[hash % avatarColors.length];
};

const formatTime = (ts) => {
  if (!ts) return "";
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const ChatBubble = ({
  msg,
  isMine,
  participantId,
  roomTemplate = "standard",
  onToggleReaction,
  onWhisper,
  onVoteBattle,
  onUpvoteQuestion,
  onReportMessage,
}) => {
  const bubbleRef = useRef(null);
  const [showReactBar, setShowReactBar] = useState(false);
  const [ghostLeftSec, setGhostLeftSec] = useState(() =>
    msg.burnAt ? Math.max(0, Math.ceil((new Date(msg.burnAt).getTime() - Date.now()) / 1000)) : null
  );
  const [cardLeftSec, setCardLeftSec] = useState(() => {
    const target =
      msg.type === "poll"
        ? msg.meta?.closesAt
        : msg.type === "challenge"
          ? msg.meta?.expiresAt
          : null;
    return target ? Math.max(0, Math.ceil((new Date(target).getTime() - Date.now()) / 1000)) : null;
  });

  useEffect(() => {
    if (!msg.burnAt) return;
    const update = () => {
      const sec = Math.max(0, Math.ceil((new Date(msg.burnAt).getTime() - Date.now()) / 1000));
      setGhostLeftSec(sec);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [msg.burnAt]);

  useEffect(() => {
    const target =
      msg.type === "poll"
        ? msg.meta?.closesAt
        : msg.type === "challenge"
          ? msg.meta?.expiresAt
          : null;
    if (!target) return;
    const update = () => {
      setCardLeftSec(Math.max(0, Math.ceil((new Date(target).getTime() - Date.now()) / 1000)));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [msg.type, msg.meta?.closesAt, msg.meta?.expiresAt]);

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

  // Hide locally as soon as ghost countdown hits 0
  if (msg.burnAt && ghostLeftSec !== null && ghostLeftSec <= 0) {
    return null;
  }

  // Icebreaker Prompt Card
  if (msg.type === "icebreaker") {
    return (
      <div ref={bubbleRef} className="my-3 flex justify-center">
        <div className="nb-card bg-[#FFEB3B] text-black max-w-md w-full p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="nb-badge bg-white text-black border-black">
              Icebreaker · {msg.meta?.category || "Prompt"}
            </span>
            <span className="text-[11px] font-bold opacity-75">
              by {msg.senderName}
            </span>
          </div>
          <p className="text-sm sm:text-base font-bold leading-snug">{msg.text}</p>
        </div>
      </div>
    );
  }

  // Live Decision Battle (Poll)
  if (msg.type === "poll" && msg.meta) {
    const options = Array.isArray(msg.meta.options) ? msg.meta.options : [];
    const totalVotes = msg.meta.totalVotes || 0;
    const closed = cardLeftSec !== null && cardLeftSec <= 0;
    return (
      <div ref={bubbleRef} className="my-3 flex justify-center">
        <div className="nb-card bg-white text-black max-w-md w-full p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="nb-badge bg-[#2196F3] text-black border-black">
              Decision Battle
            </span>
            <span className="nb-badge font-mono bg-[#FFEB3B] text-black border-black">
              {closed ? "Closed" : `${cardLeftSec ?? 0}s left`}
            </span>
          </div>
          <p className="text-sm sm:text-base font-bold mb-3">{msg.meta.question || msg.text}</p>
          <div className="flex flex-col gap-2">
            {options.map((opt) => {
              const pct = totalVotes > 0 ? Math.round(((opt.votes || 0) / totalVotes) * 100) : 0;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={closed}
                  onClick={() => onVoteBattle?.(msg._id, opt.id)}
                  className="relative overflow-hidden text-left px-3 py-2 border-2 border-black bg-[#FFFBEB] hover:bg-[#FFEB3B]/40 disabled:cursor-default cursor-pointer font-bold text-xs sm:text-sm"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 bg-[#FFEB3B] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                  <span className="relative flex items-center justify-between gap-2">
                    <span>{opt.label}</span>
                    <span className="font-mono text-xs">
                      {opt.votes || 0} ({pct}%)
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] font-bold opacity-75">
            <span>{totalVotes} vote{totalVotes === 1 ? "" : "s"}</span>
            <span>by {msg.senderName}</span>
          </div>
        </div>
      </div>
    );
  }

  // Truth / Dare / 60s Challenge Card
  if (msg.type === "challenge") {
    const kind = msg.meta?.kind || "Challenge";
    const bgMap = {
      Truth: "bg-[#2196F3]",
      Dare: "bg-[#FF5252]",
      "60s Challenge": "bg-[#FF9800]",
    };
    return (
      <div ref={bubbleRef} className="my-3 flex justify-center">
        <div className={`nb-card ${bgMap[kind] || "bg-[#FF9800]"} text-black max-w-md w-full p-4`}>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="nb-badge bg-white text-black border-black">{kind}</span>
            {msg.meta?.expiresAt && (
              <span className="nb-badge font-mono bg-[#FFEB3B] text-black border-black">
                {cardLeftSec > 0 ? `${cardLeftSec}s` : "Time's up!"}
              </span>
            )}
          </div>
          <p className="text-sm sm:text-base font-bold leading-snug mb-1.5">{msg.text}</p>
          <p className="text-[11px] font-bold opacity-75">Drawn by {msg.senderName}</p>
        </div>
      </div>
    );
  }

  const isWhisper = msg.type === "whisper";
  const canReact = Boolean(msg._id && !String(msg._id).startsWith("cmsg_") && !isWhisper);
  const canWhisper = Boolean(
    !isMine && msg.participantId && !isWhisper && roomTemplate !== "confession"
  );
  const isQA = msg.type === "qa" || roomTemplate === "qa";
  const upvoters = Array.isArray(msg.meta?.upvoters) ? msg.meta.upvoters : [];
  const upvotedByMe = upvoters.includes(participantId);
  const upvotes = msg.meta?.upvotes ?? upvoters.length;
  const reactions = Array.isArray(msg.reactions) ? msg.reactions : [];

  return (
    <div
      ref={bubbleRef}
      className={`group flex items-end gap-2.5 my-1 ${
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
        <div className="mb-1 text-xs font-bold flex flex-wrap items-center gap-1.5">
          {!isMine && <span>{msg.senderName}</span>}
          {isWhisper && (
            <span className="px-1.5 py-0.5 bg-[#2196F3] text-black border border-black text-[10px] uppercase tracking-wider">
              Whisper {isMine && msg.targetName ? `→ ${msg.targetName}` : "(Private)"}
            </span>
          )}
          {msg.burnAt && ghostLeftSec !== null && (
            <span className="px-1.5 py-0.5 bg-[#FF9800] text-black border border-black font-mono text-[10px]">
              Ghost {ghostLeftSec}s
            </span>
          )}
          <time className="font-normal opacity-70">{formatTime(msg.createdAt)}</time>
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
            msg.burnAt ? "border-dashed" : ""
          } ${
            isWhisper
              ? "bg-[#E0F2FE] text-black"
              : isMine
                ? "bg-[#FFEB3B] text-black font-normal"
                : "bg-white text-black font-normal"
          }`}
        >
          {isWhisper && msg.replySnippet && (
            <div className="mb-1.5 px-2 py-1 bg-white/80 border-l-4 border-black text-[11px] opacity-80 truncate max-w-[240px]">
              Re: {msg.replySnippet}
            </div>
          )}
          {msg.meta?.linkWarning && (
            <div className="mb-1.5 px-2 py-0.5 bg-[#FF9800] text-black border border-black text-[10px] font-bold uppercase tracking-wider inline-block">
              Caution: Shortened link
            </div>
          )}
          <div>{msg.text}</div>
        </div>

        {/* Reactions + Q&A Upvotes + Quick Actions */}
        {(reactions.length > 0 || isQA || canReact || canWhisper) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {isQA && canReact && (
              <button
                type="button"
                onClick={() => onUpvoteQuestion?.(msg._id)}
                className={`px-2 py-0.5 text-xs font-bold border-2 border-black shadow-[2px_2px_0px_#000] cursor-pointer ${
                  upvotedByMe ? "bg-[#2196F3] text-black" : "bg-white text-black"
                }`}
              >
                ▲ {upvotes}
              </button>
            )}
            {reactions.map((r) => {
              const reactedByMe = Array.isArray(r.reactors) && r.reactors.includes(participantId);
              return (
                <button
                  key={r.emoji}
                  type="button"
                  onClick={() => canReact && onToggleReaction(msg._id, r.emoji)}
                  className={`px-2 py-0.5 text-xs font-bold border-2 border-black shadow-[2px_2px_0px_#000] cursor-pointer transition-transform active:translate-y-0.5 ${
                    reactedByMe ? "bg-[#FFEB3B] text-black" : "bg-white text-black"
                  }`}
                >
                  {r.emoji} {r.count}
                </button>
              );
            })}

            {(canReact || canWhisper) && (
              <div className="inline-flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                {canReact && (
                  <button
                    type="button"
                    aria-label="React to message"
                    onClick={() => setShowReactBar((v) => !v)}
                    className="px-1.5 py-0.5 text-[11px] font-bold bg-white border border-black hover:bg-[#FFEB3B] cursor-pointer"
                  >
                    +☺
                  </button>
                )}
                {canWhisper && (
                  <button
                    type="button"
                    aria-label={`Whisper to ${msg.senderName}`}
                    onClick={() =>
                      onWhisper({
                        participantId: msg.participantId,
                        senderName: msg.senderName,
                        replySnippet: msg.text?.slice(0, 80) || "",
                      })
                    }
                    className="px-1.5 py-0.5 text-[11px] font-bold bg-[#2196F3] text-black border border-black hover:bg-[#FFEB3B] cursor-pointer"
                  >
                    Whisper
                  </button>
                )}
                {!isMine && canReact && onReportMessage && (
                  <button
                    type="button"
                    aria-label="Report message"
                    onClick={() => onReportMessage(msg._id)}
                    className="px-1.5 py-0.5 text-[11px] font-bold bg-white text-black border border-black hover:bg-[#FF5252] cursor-pointer"
                  >
                    Report
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {showReactBar && canReact && (
          <div className="mt-1.5 nb-card p-1 flex items-center gap-1">
            {REACTION_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                aria-label={`React ${em}`}
                onClick={() => {
                  onToggleReaction(msg._id, em);
                  setShowReactBar(false);
                }}
                className="px-1.5 py-0.5 text-sm hover:bg-[#FFEB3B] border border-transparent hover:border-black cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatBubble;
