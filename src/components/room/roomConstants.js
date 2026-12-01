export const GHOST_OPTIONS = [
  { label: "Off", seconds: null },
  { label: "10s", seconds: 10 },
  { label: "30s", seconds: 30 },
  { label: "1m", seconds: 60 },
  { label: "5m", seconds: 300 },
];

export const REACTION_EMOJIS = ["👍", "😂", "🔥", "❤️", "👀", "💯"];

export const ROOM_MOODS = [
  { name: "Chill", bg: "bg-[#4CAF50]" },
  { name: "Chaotic", bg: "bg-[#FF5252]" },
  { name: "Deep Talk", bg: "bg-[#2196F3]" },
  { name: "Confessions", bg: "bg-[#FF9800]" },
  { name: "Focus", bg: "bg-white" },
];

export const ICEBREAKER_CATEGORIES = ["Fun", "Deep", "Quick", "Compliment"];

export const CHALLENGE_KINDS = ["Truth", "Dare", "60s Challenge"];

export const ROOM_TEMPLATES = [
  {
    id: "standard",
    label: "Standard",
    desc: "Open ephemeral chat",
    bg: "bg-white",
  },
  {
    id: "confession",
    label: "Confession Wall",
    desc: "Masked Confessor #01 aliases",
    bg: "bg-[#FF9800]",
  },
  {
    id: "qa",
    label: "Q&A Stage",
    desc: "Questions with upvotes",
    bg: "bg-[#2196F3]",
  },
  {
    id: "game",
    label: "Game Night",
    desc: "Battles & Truth/Dare",
    bg: "bg-[#FFEB3B]",
  },
];

export const MAX_CHARS = 500;
