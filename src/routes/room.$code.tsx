import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArsepatBrand } from "@/components/ArsepatLogo";
import { GameHubCard } from "@/components/GameHubCard";
import { ChatPanel } from "@/components/ChatPanel";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ShareRoomBar } from "@/components/ShareRoomBar";
import { getNickname, getOrCreatePlayerId, getOrCreateSecret, isAuthenticated } from "@/lib/player";
import { startRound, leaveRoom } from "@/lib/game.functions";
import { useRoom } from "@/hooks/useRoom";
import { handleSessionError } from "@/lib/session";
import { useReconnect } from "@/hooks/useReconnect";
import { useHeartbeat } from "@/hooks/useHeartbeat";
import { ConnectionBanner } from "@/components/ConnectionBanner";

export const Route = createFileRoute("/room/$code")({
  head: () => ({ meta: [{ title: "Room · 30" }] }),
  component: RoomWaiting,
});

function RoomWaiting() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const start = useServerFn(startRound);
  const leave = useServerFn(leaveRoom);
  const me = getOrCreatePlayerId();
  const myNick = getNickname();

  const { room, players, error } = useRoom(code);
  const { status: connStatus, remaining, justReconnected } = useReconnect();
  useHeartbeat(me, room?.id ?? null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  useEffect(() => {
    if (!isAuthenticated()) navigate({ to: "/", replace: true });
  }, [navigate]);

  useEffect(() => {
    if (room?.status === "playing" && room.current_round_id) {
      navigate({ to: "/game/$code", params: { code } });
    }
  }, [room?.status, room?.current_round_id, code, navigate]);

  const isHost = room?.host_id === me;
  const canStart = isHost && players.length >= 2;

  async function handleStart() {
    if (!room) return;
    try {
      await start({ data: { roomId: room.id, playerId: me, secret: getOrCreateSecret() } });
      navigate({ to: "/game/$code", params: { code } });
    } catch (e) {
      if (handleSessionError(e)) return;
      alert((e as Error).message || "Terjadi kesalahan. Coba lagi.");
    }
  }

  async function confirmedLeave() {
    setConfirmLeave(false);
    try {
      await leave({ data: { playerId: me, secret: getOrCreateSecret() } });
    } catch (e) {
      if (handleSessionError(e)) return;
    }
    navigate({ to: "/lobby" });
  }


  return (
    <div className="mx-auto w-full max-w-md px-4 py-4 flex flex-col gap-4">
      <header className="flex items-center justify-between">
        <button onClick={() => setConfirmLeave(true)} className="text-muted-foreground hover:text-foreground">
          ← Lobby
        </button>
        <ArsepatBrand size={18} />
      </header>

      <ConnectionBanner status={connStatus} remaining={remaining} justReconnected={justReconnected} />

      <div className="flex items-center justify-between">
        <h1 className="text-lg font-extrabold">Room</h1>
        <span
          className="rounded-md border px-3 py-1 font-extrabold tracking-[0.2em]"
          style={{ borderColor: "#d4af37", color: "#d4af37", background: "rgba(212,175,55,0.08)" }}
        >
          {code}
        </span>
      </div>

      <ShareRoomBar code={code} />


      {error && <div className="text-sm text-destructive">{error}</div>}

      <section className="surface-card">
        <div className="section-label mb-3">Pemain ({players.length})</div>
        <ul className="space-y-2">
          {players.map((p) => {
            const isThisHost = p.id === room?.host_id;
            return (
              <li key={p.id} className="flex items-center gap-3 rounded-md bg-[var(--color-background-2)] px-3 py-2">
                <div
                  className="h-8 w-8 rounded-full"
                  style={{ background: `hsl(${(parseInt(p.id.slice(0, 4), 16) || 0) % 360} 60% 40%)` }}
                />
                <span className="flex-1 truncate font-bold">{p.nickname}</span>
                {isThisHost && (
                  <span className="rounded px-2 py-0.5 text-xs font-extrabold" style={{ background: "#d4af37", color: "#111" }}>
                    TUAN RUMAH
                  </span>
                )}
              </li>
            );
          })}
          {players.length < 2 && (
            <li className="flex items-center gap-3 rounded-md border border-dashed border-[var(--color-border-2)] px-3 py-2">
              <div className="h-8 w-8 rounded-full bg-[var(--color-background-2)]" />
              <span className="text-sm text-muted-foreground">
                Menunggu pemain<span className="blink">...</span>
              </span>
            </li>
          )}
        </ul>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Minimal 2 pemain · maksimal 15 (batas dek kartu)
        </p>
        {isHost ? (
          <button onClick={handleStart} disabled={!canStart} className="btn-primary mt-4 w-full">
            ▶ Mulai Game ({players.length} pemain)
          </button>
        ) : (
          <p className="mt-4 text-center text-sm text-muted-foreground">Menunggu tuan rumah memulai...</p>
        )}
      </section>


      <ChatPanel roomId={room?.id ?? null} hostId={room?.host_id ?? null} me={{ id: me, nickname: myNick || "Pemain" }} />

      <GameHubCard compact />

      <p className="text-center text-xs text-muted-foreground">
        Bagikan kode <span style={{ color: "#d4af37" }}>{code}</span> ke teman ·{" "}
        <Link to="/lobby" className="underline">Lobby</Link>
      </p>
      <ConfirmDialog
        open={confirmLeave}
        title="Yakin mau keluar dari room?"
        message="Kamu akan kembali ke lobby. Tuan rumah akan otomatis berpindah ke pemain berikutnya."
        confirmLabel="Ya, Keluar"
        cancelLabel="Batal"
        onConfirm={confirmedLeave}
        onCancel={() => setConfirmLeave(false)}
      />
    </div>
  );
}
