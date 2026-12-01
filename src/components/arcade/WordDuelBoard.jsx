import { useEffect, useState } from "react";

const KEY_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "DEL"],
];

const PATTERN_STYLES = {
  correct: "bg-[#4CAF50] text-black",
  present: "bg-[#FFEB3B] text-black",
  absent: "bg-black/15 text-black",
};

const WordDuelBoard = ({ table, onMove }) => {
  const { state, yourIndex, status, players } = table;
  const oppIndex = yourIndex === 0 ? 1 : 0;
  const myGuesses = state.guesses?.[yourIndex] || [];
  const oppGuesses = state.guesses?.[oppIndex] || [];
  const canType = status === "playing" && !state.finishedPlayers?.[yourIndex];

  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  const handleKey = (key) => {
    if (!canType) return;
    setError("");
    if (key === "DEL" || key === "BACKSPACE") {
      setDraft((prev) => prev.slice(0, -1));
      return;
    }
    if (key === "ENTER") {
      if (draft.length !== 5) {
        setError("Enter a 5-letter word");
        return;
      }
      onMove({ guess: draft });
      setDraft("");
      return;
    }
    if (/^[A-Z]$/.test(key) && draft.length < 5) {
      setDraft((prev) => prev + key);
    }
  };

  useEffect(() => {
    if (!canType) return;
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.activeElement?.tagName === "INPUT") return;
      const upper = e.key.toUpperCase();
      if (upper === "ENTER" || upper === "BACKSPACE" || /^[A-Z]$/.test(upper)) {
        e.preventDefault();
        handleKey(upper);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // Track best known color per letter on keyboard
  const letterRanks = {};
  const rankWeight = { absent: 1, present: 2, correct: 3 };
  for (const g of myGuesses) {
    if (!g.word) continue;
    for (let i = 0; i < 5; i += 1) {
      const ch = g.word[i];
      const pat = g.pattern[i];
      if (!letterRanks[ch] || rankWeight[pat] > rankWeight[letterRanks[ch]]) {
        letterRanks[ch] = pat;
      }
    }
  }

  return (
    <div className="flex flex-col items-center gap-4 w-full">
      {state.secretWord && (
        <div className="nb-badge bg-[#FFEB3B] text-black border-black text-sm">
          Secret Word: {state.secretWord}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-5 items-start w-full max-w-2xl">
        {/* Player's 6x5 Board */}
        <div className="flex flex-col items-center gap-1.5">
          {Array.from({ length: state.maxAttempts || 6 }).map((_, rIdx) => {
            const committed = myGuesses[rIdx];
            const isCurrentRow = rIdx === myGuesses.length && canType;
            return (
              <div key={rIdx} className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: 5 }).map((__, cIdx) => {
                  const ch = committed
                    ? committed.word?.[cIdx] || ""
                    : isCurrentRow
                      ? draft[cIdx] || ""
                      : "";
                  const pat = committed?.pattern?.[cIdx];
                  return (
                    <div
                      key={cIdx}
                      className={`w-11 h-11 sm:w-12 sm:h-12 border-[3px] border-black flex items-center justify-center font-bold text-lg sm:text-xl select-none ${
                        pat ? PATTERN_STYLES[pat] : "bg-white text-black"
                      }`}
                    >
                      {ch}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Opponent Live Color-Only Progress */}
        <div className="nb-card bg-[#FFFBEB] p-3 flex flex-col items-center gap-1.5 mx-auto">
          <span className="text-[11px] font-bold uppercase tracking-wider mb-1">
            {players[oppIndex]?.name || "Opponent"} ({oppGuesses.length}/{state.maxAttempts || 6})
          </span>
          {Array.from({ length: state.maxAttempts || 6 }).map((_, rIdx) => {
            const oppRow = oppGuesses[rIdx];
            return (
              <div key={rIdx} className="grid grid-cols-5 gap-1">
                {Array.from({ length: 5 }).map((__, cIdx) => {
                  const pat = oppRow?.pattern?.[cIdx];
                  return (
                    <div
                      key={cIdx}
                      className={`w-4 h-4 border border-black ${
                        pat ? PATTERN_STYLES[pat] : "bg-white"
                      }`}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div role="alert" className="px-3 py-1 bg-[#FF5252] border-2 border-black text-xs font-bold">
          {error}
        </div>
      )}

      {/* On-screen Keyboard */}
      <div className="flex flex-col items-center gap-1.5 w-full max-w-md">
        {KEY_ROWS.map((row, idx) => (
          <div key={idx} className="flex justify-center gap-1 w-full">
            {row.map((k) => {
              const rank = letterRanks[k];
              return (
                <button
                  key={k}
                  type="button"
                  disabled={!canType}
                  onClick={() => handleKey(k)}
                  className={`px-2 sm:px-2.5 py-2.5 text-xs font-bold border-2 border-black cursor-pointer disabled:opacity-50 ${
                    k === "ENTER"
                      ? "bg-[#4CAF50] text-black"
                      : rank
                        ? PATTERN_STYLES[rank]
                        : "bg-white hover:bg-[#FFEB3B] text-black"
                  }`}
                >
                  {k === "DEL" ? "⌫" : k}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export default WordDuelBoard;
