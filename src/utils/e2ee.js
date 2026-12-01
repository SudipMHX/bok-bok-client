function toBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Generates a 256-bit random AES-GCM key encoded as base64url. */
export function generateE2eeKey() {
  const raw = new Uint8Array(32);
  crypto.getRandomValues(raw);
  return toBase64Url(raw);
}

/** Extracts #k=<base64url> from a URL hash string without sending it to the server. */
export function extractKeyFromHash(hash = window.location.hash) {
  if (!hash || typeof hash !== "string") return "";
  const cleaned = hash.startsWith("#") ? hash.slice(1) : hash;
  const params = new URLSearchParams(cleaned);
  const k = params.get("k") || "";
  return /^[a-zA-Z0-9_-]{32,64}$/.test(k) ? k : "";
}

async function importAesKey(keyBase64, usage) {
  const rawKey = fromBase64Url(keyBase64);
  return crypto.subtle.importKey("raw", rawKey, { name: "AES-GCM" }, false, [usage]);
}

/** Encrypts plaintext UTF-8 using AES-GCM-256 with a fresh 96-bit random IV. */
export async function encryptMessage(plaintext, keyBase64) {
  const key = await importAesKey(keyBase64, "encrypt");
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuffer = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);
  return {
    ciphertext: toBase64Url(new Uint8Array(cipherBuffer)),
    iv: toBase64Url(iv),
  };
}

/** Decrypts base64url ciphertext + IV using AES-GCM-256. */
export async function decryptMessage(ciphertext, ivBase64, keyBase64) {
  if (!ciphertext || !ivBase64 || !keyBase64) {
    return { ok: false, text: "[Encrypted message — room key missing from URL]" };
  }
  try {
    const key = await importAesKey(keyBase64, "decrypt");
    const iv = fromBase64Url(ivBase64);
    const cipherBytes = fromBase64Url(ciphertext);
    const plainBuffer = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipherBytes);
    return { ok: true, text: new TextDecoder().decode(plainBuffer) };
  } catch {
    return { ok: false, text: "[Unable to decrypt — invalid room key]" };
  }
}
