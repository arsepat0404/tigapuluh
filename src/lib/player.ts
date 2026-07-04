// Local player identity (no auth — persisted in localStorage).
// `arsepat_player_secret` binds this browser to its player row on the server;
// it's checked by mutating server functions so someone else can't spoof a
// player_id they saw in realtime payloads.

const KEY_ID = "arsepat_player_id";
const KEY_NICK = "arsepat_player_nick";
const KEY_AUTH = "arsepat_authenticated";
const KEY_SECRET = "arsepat_player_secret";

function randomSecret(): string {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint8Array(24);
    crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

export function getOrCreatePlayerId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem(KEY_ID);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY_ID, id);
  }
  return id;
}

export function getOrCreateSecret(): string {
  if (typeof window === "undefined") return "";
  let s = localStorage.getItem(KEY_SECRET);
  if (!s) {
    s = randomSecret();
    localStorage.setItem(KEY_SECRET, s);
  }
  return s;
}

export function getSecret(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(KEY_SECRET) ?? "";
}

export function setSecret(s: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY_SECRET, s);
}

export function getNickname(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(KEY_NICK) ?? "";
}
export function setNickname(n: string) {
  localStorage.setItem(KEY_NICK, n);
}

const KEY_CODE = "arsepat_access_code";

export function isAuthenticated(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(KEY_AUTH) === "true";
}
export function setAuthenticated(code: string) {
  localStorage.setItem(KEY_AUTH, "true");
  localStorage.setItem(KEY_CODE, code);
}
export function clearAuthenticated() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY_AUTH);
  localStorage.removeItem(KEY_CODE);
}
export function getAccessCode(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(KEY_CODE) ?? "";
}
