const ADJECTIVES = [
  "Neon",
  "Velvet",
  "Solar",
  "Quiet",
  "Swift",
  "Pixel",
  "Amber",
  "Frost",
  "Shadow",
  "Cobalt",
  "Cosmic",
  "Misty",
  "Crisp",
  "Lucky",
  "Turbo",
  "Echo",
];

const NOUNS = [
  "Otter",
  "Crow",
  "Panda",
  "Fox",
  "Lynx",
  "Falcon",
  "Gecko",
  "Koala",
  "Raven",
  "Tiger",
  "Badger",
  "Finch",
  "Wolf",
  "Owl",
  "Moth",
  "Crane",
];

/** Generates a random 2-word anonymous alias <= 30 chars. */
export function generateMysteryAlias() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 90);
  return `${adj} ${noun} ${num}`.slice(0, 30);
}

/**
 * Generates or reads a tab-scoped ephemeral participantId from sessionStorage.
 * Never persisted to localStorage and never tied to any user account.
 */
export function getOrCreateParticipantId(roomId) {
  const key = `bokbok_pid_${roomId}`;
  try {
    const existing = sessionStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const id = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    sessionStorage.setItem(key, id);
    return id;
  } catch {
    return `pid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

/** Reads stored nickname from sessionStorage (disposable) or localStorage. */
export function readStoredSessionName(roomId) {
  try {
    const sessionName = sessionStorage.getItem(`bokbok_name_${roomId}`);
    if (sessionName && typeof sessionName === "string") {
      return { name: sessionName.trim().slice(0, 30), disposable: true };
    }
  } catch {
    // ignore storage errors
  }
  try {
    const localName = localStorage.getItem(`bokbok_name_${roomId}`);
    if (localName && typeof localName === "string") {
      return { name: localName.trim().slice(0, 30), disposable: false };
    }
  } catch {
    // ignore storage errors
  }
  return { name: "", disposable: false };
}

/** Saves nickname either in sessionStorage (disposable) or localStorage. */
export function saveSessionName(roomId, name, disposable = false) {
  const clean = name.trim().slice(0, 30);
  try {
    if (disposable) {
      sessionStorage.setItem(`bokbok_name_${roomId}`, clean);
      localStorage.removeItem(`bokbok_name_${roomId}`);
    } else {
      localStorage.setItem(`bokbok_name_${roomId}`, clean);
      sessionStorage.removeItem(`bokbok_name_${roomId}`);
    }
  } catch {
    // ignore storage errors
  }
}

/** Removes all local BokBok traces across localStorage and sessionStorage. */
export function wipeAllLocalBokBokTraces() {
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      const keys = [];
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (k && k.startsWith("bokbok_")) keys.push(k);
      }
      for (const k of keys) storage.removeItem(k);
    } catch {
      // ignore storage errors
    }
  }
}

export function saveAdminToken(roomId, token) {
  if (!token) return;
  try {
    sessionStorage.setItem(`bokbok_admin_${roomId}`, token);
  } catch {
    // ignore
  }
}

export function readAdminToken(roomId) {
  try {
    return sessionStorage.getItem(`bokbok_admin_${roomId}`) || "";
  } catch {
    return "";
  }
}

export function saveAccessTicket(roomId, ticket) {
  if (!ticket) return;
  try {
    sessionStorage.setItem(`bokbok_ticket_${roomId}`, ticket);
  } catch {
    // ignore
  }
}

export function readAccessTicket(roomId) {
  try {
    return sessionStorage.getItem(`bokbok_ticket_${roomId}`) || "";
  } catch {
    return "";
  }
}
