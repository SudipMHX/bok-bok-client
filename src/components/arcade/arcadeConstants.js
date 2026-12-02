export const ARCADE_CATALOG = [
  {
    id: "tictactoe",
    title: "Tic-Tac-Toe",
    tag: "Classic 3×3",
    desc: "Fast head-to-head Xs & Os with alternating first-turn rematches.",
    badgeBg: "bg-[#FFEB3B]",
    accentBg: "bg-[#FFEB3B]",
  },
  {
    id: "connect4",
    title: "Connect Four",
    tag: "7×6 Strategy",
    desc: "Drop discs down the grid and link four in any direction first.",
    badgeBg: "bg-[#FF5252]",
    accentBg: "bg-[#FF5252]",
  },
  {
    id: "rps",
    title: "Rock Paper Scissors",
    tag: "Best of 5",
    desc: "Simultaneous secret lock-in — neither player sees the pick early.",
    badgeBg: "bg-[#2196F3]",
    accentBg: "bg-[#2196F3]",
  },
  {
    id: "wordduel",
    title: "Word Duel",
    tag: "5-Letter Race",
    desc: "Race to crack the same hidden 5-letter word while watching live color clues.",
    badgeBg: "bg-[#4CAF50]",
    accentBg: "bg-[#4CAF50]",
  },
];

const BOT_WORDS = [
  "APPLE", "BRAIN", "CRANE", "FLAME", "GHOST", "HEART", "LIGHT", "MAGIC",
  "OCEAN", "PIZZA", "QUEST", "ROBOT", "SMILE", "STORM", "TIGER", "WATER",
];

const TTT_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function evaluateLocalWord(guess, target) {
  const result = Array(5).fill("absent");
  const rem = {};
  for (let i = 0; i < 5; i += 1) {
    if (guess[i] === target[i]) result[i] = "correct";
    else rem[target[i]] = (rem[target[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i += 1) {
    if (result[i] === "correct") continue;
    if (rem[guess[i]] > 0) {
      result[i] = "present";
      rem[guess[i]] -= 1;
    }
  }
  return result;
}

function checkC4Win(board) {
  const dirs = [[0, 1], [1, 0], [1, 1], [-1, 1]];
  for (let r = 0; r < 6; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const p = board[r][c];
      if (p === null) continue;
      for (const [dr, dc] of dirs) {
        const cells = [[r, c]];
        for (let step = 1; step < 4; step += 1) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (nr < 0 || nr >= 6 || nc < 0 || nc >= 7 || board[nr][nc] !== p) break;
          cells.push([nr, nc]);
        }
        if (cells.length === 4) return { winner: p, winningCells: cells };
      }
    }
  }
  return null;
}

export function createLocalBotMatch(gameType, playerName, scores = [0, 0], starterIndex = 0) {
  let state;
  if (gameType === "tictactoe") {
    state = {
      board: Array(9).fill(null),
      turn: starterIndex,
      winner: null,
      isDraw: false,
      winningLine: null,
    };
  } else if (gameType === "connect4") {
    state = {
      board: Array.from({ length: 6 }, () => Array(7).fill(null)),
      turn: starterIndex,
      winner: null,
      isDraw: false,
      winningCells: null,
    };
  } else if (gameType === "rps") {
    state = {
      round: 1,
      targetWins: 3,
      roundScores: [0, 0],
      pickedFlags: [false, false],
      myPick: null,
      lastRound: null,
      winner: null,
    };
  } else {
    state = {
      maxAttempts: 6,
      finishedPlayers: [false, false],
      winner: null,
      isDraw: false,
      secretWord: null,
      _secret: BOT_WORDS[Math.floor(Math.random() * BOT_WORDS.length)],
      guesses: [[], []],
    };
  }

  return {
    code: "BOT",
    isBot: true,
    roundNonce: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    gameType,
    status: "playing",
    players: [
      { index: 0, name: playerName, isYou: true },
      { index: 1, name: "BokBot", isYou: false },
    ],
    yourIndex: 0,
    scores: [...scores],
    starterIndex,
    state,
  };
}

export function stepLocalBotMatch(match, playerIdx, move) {
  const next = structuredClone(match);
  const { gameType, state } = next;
  if (next.status !== "playing") return next;

  if (gameType === "tictactoe") {
    if (state.turn !== playerIdx || state.board[move.cell] !== null) return match;
    state.board[move.cell] = playerIdx;
    for (const line of TTT_LINES) {
      const [a, b, c] = line;
      if (state.board[a] !== null && state.board[a] === state.board[b] && state.board[a] === state.board[c]) {
        state.winner = playerIdx;
        state.winningLine = line;
        next.status = "finished";
        next.scores[playerIdx] += 1;
        return next;
      }
    }
    if (state.board.every((v) => v !== null)) {
      state.isDraw = true;
      next.status = "finished";
      return next;
    }
    state.turn = playerIdx === 0 ? 1 : 0;
    return next;
  }

  if (gameType === "connect4") {
    if (state.turn !== playerIdx) return match;
    let targetRow = -1;
    for (let r = 5; r >= 0; r -= 1) {
      if (state.board[r][move.col] === null) {
        targetRow = r;
        break;
      }
    }
    if (targetRow === -1) return match;
    state.board[targetRow][move.col] = playerIdx;
    const win = checkC4Win(state.board);
    if (win) {
      state.winner = win.winner;
      state.winningCells = win.winningCells;
      next.status = "finished";
      next.scores[win.winner] += 1;
      return next;
    }
    if (state.board[0].every((v) => v !== null)) {
      state.isDraw = true;
      next.status = "finished";
      return next;
    }
    state.turn = playerIdx === 0 ? 1 : 0;
    return next;
  }

  if (gameType === "rps") {
    const choices = ["rock", "paper", "scissors"];
    const p0 = move.choice;
    const p1 = choices[Math.floor(Math.random() * 3)];
    let roundWinner = null;
    if (
      (p0 === "rock" && p1 === "scissors") ||
      (p0 === "paper" && p1 === "rock") ||
      (p0 === "scissors" && p1 === "paper")
    ) {
      roundWinner = 0;
      state.roundScores[0] += 1;
    } else if (p0 !== p1) {
      roundWinner = 1;
      state.roundScores[1] += 1;
    }
    state.lastRound = { round: state.round, picks: [p0, p1], winner: roundWinner };
    if (state.roundScores[0] >= state.targetWins) {
      state.winner = 0;
      next.status = "finished";
      next.scores[0] += 1;
    } else if (state.roundScores[1] >= state.targetWins) {
      state.winner = 1;
      next.status = "finished";
      next.scores[1] += 1;
    } else {
      state.round += 1;
    }
    return next;
  }

  if (gameType === "wordduel") {
    const guess = String(move.guess || "").trim().toUpperCase();
    if (!/^[A-Z]{5}$/.test(guess) || state.finishedPlayers[playerIdx]) return match;
    const pattern = evaluateLocalWord(guess, state._secret);
    state.guesses[playerIdx].push(playerIdx === 0 ? { word: guess, pattern } : { pattern });
    if (guess === state._secret) {
      state.winner = playerIdx;
      state.secretWord = state._secret;
      state.finishedPlayers = [true, true];
      next.status = "finished";
      next.scores[playerIdx] += 1;
      return next;
    }
    if (state.guesses[playerIdx].length >= state.maxAttempts) {
      state.finishedPlayers[playerIdx] = true;
    }
    if (state.finishedPlayers[0] && state.finishedPlayers[1]) {
      state.isDraw = true;
      state.secretWord = state._secret;
      next.status = "finished";
    }
    return next;
  }

  return next;
}

export function pickLocalBotMove(match) {
  const { gameType, state } = match;
  if (gameType === "tictactoe") {
    const empty = state.board
      .map((v, i) => (v === null ? i : -1))
      .filter((i) => i !== -1);
    if (empty.length === 0) return null;
    // Win or block check
    for (const target of [1, 0]) {
      for (const cell of empty) {
        const copy = [...state.board];
        copy[cell] = target;
        if (TTT_LINES.some(([a, b, c]) => copy[a] === target && copy[b] === target && copy[c] === target)) {
          return { cell };
        }
      }
    }
    if (empty.includes(4)) return { cell: 4 };
    return { cell: empty[Math.floor(Math.random() * empty.length)] };
  }

  if (gameType === "connect4") {
    const openCols = [0, 1, 2, 3, 4, 5, 6].filter((c) => state.board[0][c] === null);
    if (openCols.length === 0) return null;
    return { col: openCols[Math.floor(Math.random() * openCols.length)] };
  }

  if (gameType === "wordduel") {
    const word = BOT_WORDS[Math.floor(Math.random() * BOT_WORDS.length)];
    return { guess: word };
  }

  return null;
}
