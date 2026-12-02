import { useEffect, useRef } from "react";
import { gsap, MOTION_ALLOWED_QUERY, prefersReducedMotion, useGSAP } from "../../lib/gsap";

const TicTacToeBoard = ({ table, onMove }) => {
  const { state, yourIndex, status } = table;
  const isMyTurn = status === "playing" && state.turn === yourIndex;
  const winLine = state.winningLine || [];
  const winKey = winLine.join(",");
  const winSet = new Set(winLine);

  const boardRef = useRef(null);
  const prevBoardRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-ttt-cell]", {
          scale: 0.88,
          opacity: 0,
          duration: 0.34,
          stagger: { amount: 0.16, from: "center" },
          ease: "back.out(1.6)",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: boardRef, dependencies: [table.round] }
  );

  useEffect(() => {
    const prev = prevBoardRef.current;
    prevBoardRef.current = [...state.board];
    if (!prev || prefersReducedMotion() || !boardRef.current) return;

    state.board.forEach((cell, idx) => {
      if (prev[idx] === null && cell !== null) {
        const el = boardRef.current.querySelector(`[data-ttt-symbol="${idx}"]`);
        if (el) {
          gsap.fromTo(
            el,
            { scale: 0.2, rotation: -16, opacity: 0 },
            {
              scale: 1,
              rotation: 0,
              opacity: 1,
              duration: 0.36,
              ease: "back.out(2.2)",
              clearProps: "transform,opacity",
            }
          );
        }
      }
    });
  }, [state.board]);

  useEffect(() => {
    if (!winKey || prefersReducedMotion() || !boardRef.current) return;
    const winCells = boardRef.current.querySelectorAll('[data-ttt-win="true"]');
    if (!winCells.length) return;
    gsap.fromTo(
      winCells,
      { scale: 1, y: 0 },
      {
        scale: 1.09,
        y: -4,
        duration: 0.26,
        stagger: 0.08,
        yoyo: true,
        repeat: 1,
        ease: "power2.out",
        clearProps: "transform",
      }
    );
  }, [winKey]);

  return (
    <div ref={boardRef} className="flex flex-col items-center gap-4">
      <div className="text-xs font-bold uppercase tracking-wider">
        {status === "waiting" && "Waiting for Player 2 to join..."}
        {status === "playing" &&
          (isMyTurn ? (
            <span className="nb-badge bg-[#4CAF50] text-black border-black">
              Your Turn ({yourIndex === 0 ? "X" : "O"})
            </span>
          ) : (
            <span className="nb-badge bg-white text-black border-black">
              Opponent&apos;s Turn
            </span>
          ))}
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full max-w-[300px]">
        {state.board.map((cell, idx) => {
          const isWinCell = winSet.has(idx);
          const symbol = cell === 0 ? "X" : cell === 1 ? "O" : "";
          return (
            <button
              key={idx}
              type="button"
              data-ttt-cell
              data-ttt-win={isWinCell ? "true" : undefined}
              aria-label={`Cell ${idx + 1}${symbol ? ` (${symbol})` : ""}`}
              disabled={!isMyTurn || cell !== null}
              onClick={() => onMove({ cell: idx })}
              className={`aspect-square flex items-center justify-center text-4xl sm:text-5xl font-bold border-[3px] border-black shadow-[4px_4px_0px_#000] transition-colors ${
                isWinCell
                  ? "bg-[#4CAF50] text-black"
                  : cell === 0
                    ? "bg-[#FFEB3B] text-black"
                    : cell === 1
                      ? "bg-[#2196F3] text-black"
                      : "bg-white hover:bg-[#FFFBEB] cursor-pointer active:translate-x-0.5 active:translate-y-0.5"
              } disabled:cursor-default`}
            >
              {symbol && (
                <span data-ttt-symbol={idx} className="inline-block leading-none">
                  {symbol}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default TicTacToeBoard;
