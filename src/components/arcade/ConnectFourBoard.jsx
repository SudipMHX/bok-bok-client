const ConnectFourBoard = ({ table, onMove }) => {
  const { state, yourIndex, status } = table;
  const isMyTurn = status === "playing" && state.turn === yourIndex;
  const winSet = new Set((state.winningCells || []).map(([r, c]) => `${r}-${c}`));

  return (
    <div className="flex flex-col items-center gap-4 w-full">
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

      <div className="nb-card bg-[#2196F3] p-2.5 sm:p-4 w-full max-w-[380px]">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {state.board.map((row, rIdx) =>
            row.map((cell, cIdx) => {
              const isWin = winSet.has(`${rIdx}-${cIdx}`);
              const colOpen = state.board[0][cIdx] === null;
              return (
                <button
                  key={`${rIdx}-${cIdx}`}
                  type="button"
                  aria-label={`Column ${cIdx + 1} Row ${rIdx + 1}`}
                  disabled={!isMyTurn || !colOpen}
                  onClick={() => onMove({ col: cIdx })}
                  className={`aspect-square rounded-full border-[3px] border-black transition-transform ${
                    isWin
                      ? "bg-[#4CAF50] scale-105"
                      : cell === 0
                        ? "bg-[#FFEB3B]"
                        : cell === 1
                          ? "bg-[#FF5252]"
                          : "bg-[#FFFBEB] hover:bg-white cursor-pointer"
                  } disabled:cursor-default`}
                />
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
