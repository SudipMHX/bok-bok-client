const TicTacToeBoard = ({ table, onMove }) => {
  const { state, yourIndex, status } = table;
  const isMyTurn = status === "playing" && state.turn === yourIndex;
  const winSet = new Set(state.winningLine || []);

  return (
    <div className="flex flex-col items-center gap-4">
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
              aria-label={`Cell ${idx + 1}${symbol ? ` (${symbol})` : ""}`}
              disabled={!isMyTurn || cell !== null}
              onClick={() => onMove({ cell: idx })}
              className={`aspect-square flex items-center justify-center text-4xl sm:text-5xl font-bold border-[3px] border-black shadow-[4px_4px_0px_#000] transition-transform ${
                isWinCell
                  ? "bg-[#4CAF50] text-black"
                  : cell === 0
                    ? "bg-[#FFEB3B] text-black"
                    : cell === 1
                      ? "bg-[#2196F3] text-black"
                      : "bg-white hover:bg-[#FFFBEB] cursor-pointer active:translate-x-0.5 active:translate-y-0.5"
              } disabled:cursor-default`}
            >
              {symbol}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default TicTacToeBoard;
