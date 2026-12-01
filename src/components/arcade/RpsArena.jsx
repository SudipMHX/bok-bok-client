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

  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-md mx-auto">
      <div className="flex items-center justify-center gap-3 flex-wrap">
        <span className="nb-badge bg-[#FFEB3B] text-black border-black">
          Round {state.round} · First to {state.targetWins}
        </span>
        <span className="nb-badge bg-white text-black border-black font-mono">
          {state.roundScores[0]} – {state.roundScores[1]}
        </span>
      </div>

      {last && (
        <div className="nb-card bg-[#FFFBEB] p-3 w-full text-center">
          <p className="text-[11px] font-bold uppercase opacity-70 mb-1">
            Round {last.round} Reveal
          </p>
          <div className="flex items-center justify-center gap-4 text-sm font-bold">
            <span>
              {players[0]?.name}: {CHOICES.find((c) => c.id === last.picks[0])?.emoji}{" "}
              {last.picks[0]}
            </span>
            <span>vs</span>
            <span>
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
