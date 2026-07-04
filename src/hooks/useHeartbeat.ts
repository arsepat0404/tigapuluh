import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { heartbeat, sweepStale } from "@/lib/game.functions";
import { getOrCreateSecret } from "@/lib/player";
import { handleSessionError } from "@/lib/session";

/**
 * Heartbeat ping so the server can mark this player as connected.
 * Frequency adapts to Page Visibility:
 *  - tab visible (active): every 30s (connection assumed stable)
 *  - tab hidden (background): every 15s (catch background disconnects sooner)
 * Also sweeps stale players in the room every 20s.
 */
export function useHeartbeat(playerId: string, roomId: string | null) {
  const beat = useServerFn(heartbeat);
  const sweep = useServerFn(sweepStale);

  useEffect(() => {
    if (!playerId) return;
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | null = null;
    const ping = () => {
      if (!cancelled) void beat({ data: { playerId, secret: getOrCreateSecret() } }).catch((e) => { handleSessionError(e); });
    };
    const schedule = () => {
      if (interval) clearInterval(interval);
      const ms = document.hidden ? 15_000 : 30_000;
      interval = setInterval(ping, ms);
    };
    ping();
    schedule();
    const onVis = () => { ping(); schedule(); };
    const onFocus = () => ping();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
    };
  }, [playerId, beat]);

  useEffect(() => {
    if (!roomId) return;
    let cancelled = false;
    const tick = () => { if (!cancelled) void sweep({ data: { roomId } }).catch(() => {}); };
    const i = setInterval(tick, 20_000);
    return () => { cancelled = true; clearInterval(i); };
  }, [roomId, sweep]);
}
