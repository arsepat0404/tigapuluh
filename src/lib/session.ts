// Detect and handle "invalid session" errors coming back from server functions.
// The server throws `Sesi tidak valid. Silakan gabung ulang.` when the caller's
// stored secret does not match the row's `secret_token`. When that happens, we
// clear the local identity and bounce the user back to the entry screen with a
// clear message.

const SESSION_ERR_MARKERS = [
  "Sesi tidak valid",
  "Pemain tidak ditemukan",
];

export function isSessionError(err: unknown): boolean {
  const msg = (err as { message?: string })?.message ?? String(err ?? "");
  return SESSION_ERR_MARKERS.some((m) => msg.includes(m));
}

export function clearLocalIdentity() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem("arsepat_player_id");
    localStorage.removeItem("arsepat_player_secret");
    localStorage.removeItem("arsepat_authenticated");
  } catch {
    /* ignore */
  }
}

/**
 * If `err` looks like a session/identity mismatch, wipe local identity and
 * redirect to the entry screen with a friendly notice, and return `true`.
 * Callers should surface non-session errors themselves.
 */
export function handleSessionError(err: unknown): boolean {
  if (!isSessionError(err)) return false;
  clearLocalIdentity();
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(
        "arsepat_session_notice",
        "Sesi kamu tidak valid lagi. Silakan masuk ulang.",
      );
    } catch {
      /* ignore */
    }
    // Hard replace so React state is fully reset.
    window.location.replace("/");
  }
  return true;
}

export function consumeSessionNotice(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const v = sessionStorage.getItem("arsepat_session_notice");
    if (v) sessionStorage.removeItem("arsepat_session_notice");
    return v;
  } catch {
    return null;
  }
}
