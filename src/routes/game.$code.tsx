import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArsepatBrand } from "@/components/ArsepatLogo";
import { CardBack } from "@/components/CardBack";
import { CardFace } from "@/components/CardFace";
import { ChatPanel } from "@/components/ChatPanel";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { RevealOverlay } from "@/components/RevealOverlay";
import { getNickname, getOrCreatePlayerId, getOrCreateSecret, isAuthenticated } from "@/lib/player";
import { drawCard, passTurn, startRound, leaveRoom } from "@/lib/game.functions";
import { handleSessionError } from "@/lib/session";
import { handTotal, type Card } from "@/lib/cardUtils";
import { useRoom } from "@/hooks/useRoom";
import { useGame } from "@/hooks/useGame";
import { useReconnect } from "@/hooks/useReconnect";
import { useHeartbeat } from "@/hooks/useHeartbeat";
import { playDrawCard, playPass, playReveal, playWin, playLose } from "@/lib/audioUtils";

export const Route = createFileRoute("/game/$code")({
  head: () => ({ meta: [{ title: "Game · 30" }] }),
  component: GameRoute,
});

type Kondisi = "menang_murni" | "menang_biasa" | "kalah_biasa" | "kobong";

const KONDISI_STYLE: Record<Kondisi, { border: string; bg: string; color: string; emoji: string; label: (poin: number) => string }> = {
  menang_murni: {
    border: "#d4af37",
    bg: "#100e00",
    color: "#d4af37",
    emoji: "🥇",
    label: () => "Menang murni! +5 poin 🎉",
  },
  menang_biasa: {
    border: "var(--color-border-2)",
    bg: "var(--color-surface)",
    color: "#4caf7d",
    emoji: "🥈",
    label: () => "Menang biasa +2 poin",
  },
  kalah_biasa: {
    border: "var(--color-border-2)",
    bg: "var(--color-surface)",
    color: "#6a7090",
    emoji: "🥉",
    label: () => "Kalah biasa · 0 poin",
  },
  kobong: {
    border: "#e05555",
    bg: "#110000",
    color: "#e05555",
    emoji: "💀",
    label: () => "Kobong! 💀 -1 poin · Mulai giliran duluan ronde berikutnya",
  },
};

function GameRoute() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const me = getOrCreatePlayerId();
  const myNick = getNickname();
  const draw = useServerFn(drawCard);
  const pass = useServerFn(passTurn);
  const start = useServerFn(startRound);
  const leave = useServerFn(leaveRoom);

  const { room, players } = useRoom(code);
  const { round, hands, myCards, myPassed, revealed, revealReason, currentPlayerId, isMyTurn, isRevealed } = useGame(
    room?.current_round_id ?? null,
    me,
  );
  const { status: connStatus, remaining, justReconnected } = useReconnect();
  useHeartbeat(me, room?.id ?? null);

  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const [revealPhase, setRevealPhase] = useState<"playing" | "countdown" | "revealed">("playing");
  const [flipKey, setFlipKey] = useState(0);
  const currentRoundId = round?.id ?? null;
  useEffect(() => {
    if (isRevealed) {
      setRevealPhase((p) => (p === "playing" ? "countdown" : p));
    } else {
      setRevealPhase("playing");
    }
  }, [isRevealed, currentRoundId]);

  useEffect(() => {
    if (!isAuthenticated()) navigate({ to: "/", replace: true });
  }, [navigate]);

  // If only 1 player remains in the room during play, we can't continue —
  // send everyone back to the lobby. Server-side triggerReveal is also called
  // via advanceTurn, but this ensures the UI reacts even if no action fires.
  useEffect(() => {
    if (!room) return;
    if (room.status === "playing" && players.length > 0 && players.length < 2) {
      const t = setTimeout(() => {
        navigate({ to: "/lobby" });
      }, 1500);
      return () => clearTimeout(t);
    }
  }, [room, players.length, navigate]);

  const playerById = useMemo(
    () => Object.fromEntries(players.map((p) => [p.id, p])),
    [players],
  );
  const myTotal = handTotal(myCards);
  const isHost = room?.host_id === me;
  const opponents = hands.filter((h) => h.player_id !== me);
  const revealedById = useMemo(
    () => Object.fromEntries((revealed ?? []).map((r) => [r.player_id, r])),
    [revealed],
  );
  const showCards = revealPhase === "revealed";

  async function handleDraw() {
    if (!round) return;
    setBusy(true); setErr(null);
    try { playDrawCard(); await draw({ data: { roundId: round.id, playerId: me, secret: getOrCreateSecret() } }); }
    catch (e) { if (handleSessionError(e)) return; setErr((e as Error).message || "Terjadi kesalahan. Coba lagi."); }
    finally { setBusy(false); }
  }
  async function handlePass() {
    if (!round) return;
    setBusy(true); setErr(null);
    try { playPass(); await pass({ data: { roundId: round.id, playerId: me, secret: getOrCreateSecret() } }); }
    catch (e) { if (handleSessionError(e)) return; setErr((e as Error).message || "Terjadi kesalahan. Coba lagi."); }
    finally { setBusy(false); }
  }
  async function handlePlayAgain() {
    if (!room) return;
    setBusy(true); setErr(null);
    try { await start({ data: { roomId: room.id, playerId: me, secret: getOrCreateSecret() } }); }
    catch (e) { if (handleSessionError(e)) return; setErr((e as Error).message || "Terjadi kesalahan. Coba lagi."); }
    finally { setBusy(false); }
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


  // Keyboard shortcut: Space = draw (desktop only via matchMedia)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code !== "Space") return;
      if (typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches) return;
      const tgt = e.target as HTMLElement | null;
      if (tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA" || tgt.isContentEditable)) return;
      if (!isMyTurn || busy || myPassed || isRevealed) return;
      e.preventDefault();
      void handleDraw();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMyTurn, busy, myPassed, isRevealed, round?.id]);

  // Sound on reveal countdown end & result
  const playedResultRef = useRef<string | null>(null);
  useEffect(() => {
    if (revealPhase === "revealed" && revealed) {
      const key = `${round?.id}`;
      if (playedResultRef.current !== key) {
        playedResultRef.current = key;
        const mine = revealed.find((r) => r.player_id === me);
        if (mine?.kondisi === "menang_murni" || mine?.kondisi === "menang_biasa") playWin();
        else if (mine?.kondisi === "kobong") playLose();
      }
    }
    if (revealPhase === "playing") playedResultRef.current = null;
  }, [revealPhase, revealed, round?.id, me]);

  if (!round) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <p className="text-muted-foreground">Memuat game...</p>
      </div>
    );
  }

  const order = (k: string | null) =>
    k === "menang_murni" ? 0 : k === "menang_biasa" ? 1 : k === "kalah_biasa" ? 2 : 3;
  const revealedSorted = (revealed ?? []).slice().sort((a, b) => {
    const o = order(a.kondisi) - order(b.kondisi);
    if (o !== 0) return o;
    return b.total_nilai - a.total_nilai;
  });

  const chat = (
    <ChatPanel roomId={room?.id ?? null} hostId={room?.host_id ?? null} me={{ id: me, nickname: myNick || "Pemain" }} />
  );

  const gameColumn = (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-extrabold">
            3<span style={{ color: "#d4af37" }}>0</span>
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              Ronde {round.ronde_ke}
            </span>
          </h1>
          <p className="text-xs text-muted-foreground">
            Giliran: <span className="font-bold text-foreground">{playerById[currentPlayerId ?? ""]?.nickname ?? "—"}</span>
          </p>
          {round.turn_order?.length > 0 && (
            <p className="mt-1 text-[10px] text-muted-foreground">
              Urutan:{" "}
              {round.turn_order.map((pid, i) => {
                const isCur = i === round.current_turn_index;
                return (
                  <span key={pid}>
                    {i > 0 && " → "}
                    <span
                      className={isCur ? "font-extrabold" : ""}
                      style={isCur ? { color: "#d4af37" } : undefined}
                    >
                      {playerById[pid]?.nickname ?? "?"}
                    </span>
                  </span>
                );
              })}
            </p>
          )}
        </div>
      </div>

      {err && <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{err}</div>}

      <section className="flex flex-wrap gap-3 surface-card">
        {opponents.map((h) => {
          const p = playerById[h.player_id];
          const rev = revealedById[h.player_id];
          const cards: Card[] | null = showCards && rev ? rev.kartu : null;
          const isDisc = p && !p.is_connected;
          return (
            <div key={h.player_id} className="flex flex-col items-center gap-1">
              <div className={`text-xs font-bold truncate max-w-[80px] ${isDisc ? "opacity-50" : ""}`}>
                {p?.nickname ?? "?"} {isDisc && "📡"}
              </div>
              <div className="flex">
                {(cards ?? Array.from({ length: h.card_count })).map((c, i) => (
                  <div key={`${flipKey}-${i}`} style={{ marginLeft: i === 0 ? 0 : -18 }}>
                    {cards ? <CardFace card={c as Card} size="sm" flipIn /> : <CardBack size="sm" />}
                  </div>
                ))}
              </div>
              <div className="text-[10px]">
                {h.has_passed ? <span className="text-success">✓ Cukup</span> : <span style={{ color: "#d4af37" }}>🤔</span>}
                {showCards && rev && (
                  <span className="ml-1 font-bold">
                    {rev.total_nilai}{rev.kondisi === "kobong" && " 💀"}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </section>

      <section className="flex items-center justify-center gap-3 py-2">
        <div className="relative">
          <CardBack offsetIndex={2} />
          <div style={{ position: "absolute", inset: 0 }}><CardBack offsetIndex={1} /></div>
          <div style={{ position: "absolute", inset: 0 }}><CardBack /></div>
        </div>
        <p className="text-xs text-muted-foreground">Deck tertutup</p>
      </section>

      <section className="surface-card">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-extrabold">Kartu kamu</h2>
          {isMyTurn && (
            <span className="rounded px-2 py-0.5 text-xs font-extrabold" style={{ background: "#d4af37", color: "#111" }}>
              Giliran kamu!
            </span>
          )}
        </div>
        {/* Mobile cards */}
        <div className="flex flex-wrap gap-2 md:hidden">
          {myCards.map((c, i) => (
            <CardFace key={`${flipKey}-m-${i}`} card={c} size="md" flipIn={showCards} />
          ))}
        </div>
        {/* Desktop cards with hover lift */}
        <div className="hidden flex-wrap gap-2 md:flex">
          {myCards.map((c, i) => (
            <div key={`${flipKey}-d-${i}`} className="card-hover-lift">
              <CardFace card={c} size="lg" flipIn={showCards} />
            </div>
          ))}
        </div>
        <p className={`mt-3 text-sm ${myTotal > 30 ? "text-destructive font-bold" : ""}`}>
          Total sementara: <span className="font-extrabold">{myTotal}</span>
          {myTotal > 30 && " · 💀 Kobong!"}
        </p>
        {!isRevealed && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={handleDraw} disabled={!isMyTurn || busy || myPassed} className="btn-primary">
              + Ambil Kartu<span className="kbd-hint">SPASI</span>
            </button>
            <button onClick={handlePass} disabled={!isMyTurn || busy || myPassed} className="btn-outline-cyan">
              {myPassed ? "✓ Sudah Cukup" : "Cukup ✓"}
            </button>
          </div>
        )}
      </section>

      {showCards && revealed && (
        <section className="surface-card">
          <h2 className="mb-3 font-extrabold">Hasil Ronde</h2>
          <ul className="space-y-3">
            {revealedSorted.map((h) => {
              const p = playerById[h.player_id];
              const k = (h.kondisi ?? "kalah_biasa") as Kondisi;
              const s = KONDISI_STYLE[k];
              return (
                <li
                  key={h.player_id}
                  className="rounded-lg border-2 p-3"
                  style={{ borderColor: s.border, background: s.bg }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base font-extrabold" style={{ color: s.color }}>
                      {s.emoji} {p?.nickname ?? "?"}
                    </span>
                    <span className="text-2xl font-black" style={{ color: s.color }}>
                      {h.total_nilai}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {h.kartu.map((c, i) => (
                      <CardFace key={`rev-${h.player_id}-${i}`} card={c} size="sm" />
                    ))}
                  </div>
                  <p className="mt-2 text-xs font-bold" style={{ color: s.color }}>
                    {s.label(h.poin_ronde)}
                  </p>
                </li>
              );
            })}
          </ul>
          {isHost ? (
            <button onClick={handlePlayAgain} disabled={busy} className="btn-primary mt-4 w-full">
              Main Lagi →
            </button>
          ) : (
            <p className="mt-4 text-center text-sm text-muted-foreground">Menunggu tuan rumah...</p>
          )}
        </section>
      )}
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 py-3 md:max-w-6xl">
      <header className="flex items-center justify-between">
        <button onClick={() => setConfirmLeave(true)} className="text-sm text-muted-foreground">← Keluar</button>
        <ArsepatBrand size={18} />
        <button
          onClick={() => setChatOpen(true)}
          className="rounded-md border border-[var(--color-border-2)] px-3 py-1 text-sm md:hidden"
          aria-label="Buka chat"
        >
          💬
        </button>
        <span className="hidden md:inline w-16" />
      </header>

      <ConnectionBanner status={connStatus} remaining={remaining} justReconnected={justReconnected} />

      {/* Desktop: 2-column layout */}
      <div className="flex flex-1 flex-col gap-4 md:flex-row md:items-start">
        {gameColumn}
        <aside className="hidden md:block md:w-[320px] md:shrink-0 md:sticky md:top-3">
          {chat}
        </aside>
      </div>

      {/* Mobile chat drawer */}
      {chatOpen && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-label="Chat">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setChatOpen(false)}
          />
          <div className="slide-up-drawer absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-xl border-t border-[var(--color-border-2)] bg-[var(--color-background)] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-extrabold">💬 Obrolan</span>
              <button onClick={() => setChatOpen(false)} className="text-sm text-muted-foreground">Tutup ✕</button>
            </div>
            {chat}
          </div>
        </div>
      )}

      {revealPhase === "countdown" && (
        <RevealOverlay
          reason={revealReason === "deck_empty" ? "deck_empty" : "all_passed"}
          onDone={() => {
            playReveal();
            setFlipKey((k) => k + 1);
            setRevealPhase("revealed");
          }}
        />
      )}

      <ConfirmDialog
        open={confirmLeave}
        title="Yakin mau keluar dari room?"
        message={isRevealed ? "Kamu akan kembali ke lobby." : "Ronde sedang berjalan. Kamu akan keluar dan kehilangan poin ronde ini."}
        confirmLabel="Ya, Keluar"
        cancelLabel="Batal"
        onConfirm={confirmedLeave}
        onCancel={() => setConfirmLeave(false)}
      />
    </div>
  );
}
