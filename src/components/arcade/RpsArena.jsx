import { useEffect, useRef } from "react";
import { gsap, MOTION_ALLOWED_QUERY, prefersReducedMotion, useGSAP } from "../../lib/gsap";

const CHOICES = [
  { id: "rock", label: "Rock", emoji: "🪨", bg: "bg-[#FFEB3B]" },
  { id: "paper", label: "Paper", emoji: "📄", bg: "bg-[#2196F3]" },
  { id: "scissors", label: "Scissors", emoji: "✂️", bg: "bg-[#FF5252]" },
];

const RpsArena = ({ table, onMove }) => {
  const { state, yourIndex, status, players } = table;
  const oppIndex = yourIndex === 0 ? 1 : 0;
  const oppPicked = state.pickedFlags?.[oppIndex];
  const myPick = state.myPick;
  const last = state.lastRound;

  const arenaRef = useRef(null);

  useGSAP(
    () => {
      if (status !== "playing") return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-rps-choice]", {
          y: 16,
          scale: 0.9,
          opacity: 0,
          duration: 0.35,
          stagger: 0.07,
          ease: "back.out(1.6)",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: arenaRef, dependencies: [table.round, status] }
  );

  // Punch-scale selected choice button when locked in
  useEffect(() => {
    if (!myPick || prefersReducedMotion() || !arenaRef.current) return;
    const btn = arenaRef.current.querySelector(`[data-rps-choice="${myPick}"]`);
    if (btn) {
      gsap.fromTo(
        btn,
        { scale: 0.92 },
        { scale: 1, duration: 0.32, ease: "back.out(2.2)", clearProps: "transform" }
      );
    }
  }, [myPick]);

  // Animate round reveal banner + emoji clash whenever a new round resolves
  const revealKey = last ? `${last.round}-${last.picks?.join("-")}` : "";
  useEffect(() => {
    if (!revealKey || prefersReducedMotion() || !arenaRef.current) return;
    const card = arenaRef.current.querySelector("[data-rps-reveal]");
    const p1 = arenaRef.current.querySelector("[data-rps-p1]");
    const p2 = arenaRef.current.querySelector("[data-rps-p2]");
    if (card) {
      gsap.fromTo(
        card,
        { y: -12, scale: 0.94, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.36, ease: "back.out(1.6)", clearProps: "transform,opacity" }
      );
    }
    if (p1) {
      gsap.fromTo(
        p1,
        { x: -18, scale: 1.25 },
        { x: 0, scale: 1, duration: 0.42, ease: "power3.out", clearProps: "transform" }
      );
    }
    if (p2) {
      gsap.fromTo(
        p2,
        { x: 18, scale: 1.25 },
        { x: 0, scale: 1, duration: 0.42, ease: "power3.out", clearProps: "transform" }
      );
    }
  }, [revealKey]);

  return (
    <div ref={arenaRef} className="flex flex-col items-center gap-5 w-full max-w-md mx-auto">
      <div className="flex items-center justify-center gap-3 flex-wrap">
        <span className="nb-badge bg-[#FFEB3B] text-black border-black">
          Round {state.round} · First to {state.targetWins}
        </span>
        <span className="nb-badge bg-white text-black border-black font-mono">
          {state.roundScores[0]} – {state.roundScores[1]}
        </span>
      </div>

      {last && (
        <div data-rps-reveal className="nb-card bg-[#FFFBEB] p-3 w-full text-center">
          <p className="text-[11px] font-bold uppercase opacity-70 mb-1">
            Round {last.round} Reveal
          </p>
          <div className="flex items-center justify-center gap-4 text-sm font-bold">
            <span data-rps-p1 className="inline-block">
              {players[0]?.name}: {CHOICES.find((c) => c.id === last.picks[0])?.emoji}{" "}
              {last.picks[0]}
            </span>
            <span>vs</span>
            <span data-rps-p2 className="inline-block">
              {players[1]?.name}: {CHOICES.find((c) => c.id === last.picks[1])?.emoji}{" "}
              {last.picks[1]}
            </span>
          </div>
          <p className="text-xs font-bold mt-1">
            {last.winner === null
              ? "Tie Round!"
              : `${players[last.winner]?.name || "Player"} won the round!`}
          </p>
        </div>
      )}

      {status === "playing" && (
        <>
          <div className="text-xs font-bold">
            {myPick
              ? `Locked in ${myPick.toUpperCase()} — waiting for opponent...`
              : oppPicked
                ? "Opponent locked in! Make your move:"
                : "Secretly pick your move:"}
          </div>

          <div className="grid grid-cols-3 gap-3 w-full">
            {CHOICES.map((ch) => (
              <button
                key={ch.id}
                type="button"
                data-rps-choice={ch.id}
                disabled={Boolean(myPick)}
                onClick={() => onMove({ choice: ch.id })}
                className={`nb-btn ${
                  myPick === ch.id ? ch.bg : "nb-btn-white"
                } flex-col py-4 px-2 text-sm`}
              >
                <span className="text-3xl leading-none">{ch.emoji}</span>
                <span>{ch.label}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default RpsArena;
