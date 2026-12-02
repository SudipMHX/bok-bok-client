import { useEffect, useRef } from "react";
import { gsap, MOTION_ALLOWED_QUERY, prefersReducedMotion, useGSAP } from "../../lib/gsap";

const ConnectFourBoard = ({ table, onMove }) => {
  const { state, yourIndex, status } = table;
  const isMyTurn = status === "playing" && state.turn === yourIndex;
  const winCellsList = state.winningCells || [];
  const winKey = winCellsList.map(([r, c]) => `${r}-${c}`).join(",");
  const winSet = new Set(winCellsList.map(([r, c]) => `${r}-${c}`));

  const boardRef = useRef(null);
  const prevBoardRef = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_ALLOWED_QUERY, () => {
        gsap.from("[data-c4-board]", {
          y: 18,
          scale: 0.96,
          opacity: 0,
          duration: 0.4,
          ease: "back.out(1.5)",
          clearProps: "transform,opacity",
        });
      });
    },
    { scope: boardRef, dependencies: [table.round] }
  );

  // Gravity-drop animation when a new disc lands in a slot
  useEffect(() => {
    const prev = prevBoardRef.current;
    prevBoardRef.current = state.board.map((row) => [...row]);
    if (!prev || prefersReducedMotion() || !boardRef.current) return;

    state.board.forEach((row, rIdx) => {
      row.forEach((cell, cIdx) => {
        if (prev[rIdx]?.[cIdx] === null && cell !== null) {
          const disc = boardRef.current.querySelector(`[data-c4-disc="${rIdx}-${cIdx}"]`);
          if (disc) {
            gsap.fromTo(
              disc,
              { y: -(rIdx + 1) * 48, scale: 0.9 },
              {
                y: 0,
                scale: 1,
                duration: Math.min(0.62, 0.25 + rIdx * 0.06),
                ease: "bounce.out",
                clearProps: "transform",
              }
            );
          }
        }
      });
    });
  }, [state.board]);

  useEffect(() => {
    if (!winKey || prefersReducedMotion() || !boardRef.current) return;
    const winDiscs = boardRef.current.querySelectorAll('[data-c4-win="true"]');
    if (!winDiscs.length) return;
    gsap.fromTo(
      winDiscs,
      { scale: 1 },
      {
        scale: 1.12,
        duration: 0.24,
        stagger: 0.07,
        yoyo: true,
        repeat: 1,
        ease: "back.out(2)",
        clearProps: "transform",
      }
    );
  }, [winKey]);

  return (
    <div ref={boardRef} className="flex flex-col items-center gap-4 w-full">
      <div className="flex items-center gap-3 text-xs font-bold">
        {status === "waiting" && <span>Waiting for Player 2 to join...</span>}
        {status === "playing" &&
          (isMyTurn ? (
            <span className="nb-badge bg-[#4CAF50] text-black border-black">
              Your Turn — Pick a column
            </span>
          ) : (
            <span className="nb-badge bg-white text-black border-black">
              Opponent&apos;s Turn
            </span>
          ))}
      </div>

      <div data-c4-board className="nb-card bg-[#2196F3] p-2.5 sm:p-4 w-full max-w-[380px] overflow-hidden">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {state.board.map((row, rIdx) =>
            row.map((cell, cIdx) => {
              const isWin = winSet.has(`${rIdx}-${cIdx}`);
              const colOpen = state.board[0][cIdx] === null;
              return (
                <button
                  key={`${rIdx}-${cIdx}`}
                  type="button"
                  data-c4-win={isWin ? "true" : undefined}
                  aria-label={`Column ${cIdx + 1} Row ${rIdx + 1}`}
                  disabled={!isMyTurn || !colOpen}
                  onClick={() => onMove({ col: cIdx })}
                  className={`relative aspect-square rounded-full border-[3px] border-black p-0 transition-colors ${
                    isWin
                      ? "bg-[#4CAF50] scale-105"
                      : cell === null
                        ? "bg-[#FFFBEB] hover:bg-white cursor-pointer"
                        : "bg-[#FFFBEB]"
                  } disabled:cursor-default`}
                >
                  {cell !== null && (
                    <span
                      data-c4-disc={`${rIdx}-${cIdx}`}
                      className={`block w-full h-full rounded-full ${
                        isWin ? "bg-[#4CAF50]" : cell === 0 ? "bg-[#FFEB3B]" : "bg-[#FF5252]"
                      }`}
                    />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs font-bold">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded-full bg-[#FFEB3B] border-2 border-black inline-block" />
          {table.players[0]?.name || "Player 1"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded-full bg-[#FF5252] border-2 border-black inline-block" />
          {table.players[1]?.name || "Player 2"}
        </span>
      </div>
    </div>
  );
};

export default ConnectFourBoard;
