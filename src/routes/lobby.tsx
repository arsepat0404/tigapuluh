import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArsepatBrand } from "@/components/ArsepatLogo";
import { GameHubCard } from "@/components/GameHubCard";
import { supabase } from "@/integrations/supabase/client";
import {
  getAccessCode,
  getNickname,
  getOrCreatePlayerId,
  getOrCreateSecret,
  isAuthenticated,
  setNickname as saveNick,
} from "@/lib/player";
import { generateRoomCode } from "@/lib/gameLogic";
import { createRoom, joinRoom } from "@/lib/game.functions";
import { handleSessionError, isSessionError } from "@/lib/session";

export const Route = createFileRoute("/lobby")({
  head: () => ({
    meta: [{ title: "Lobby · 30 — Tiga Puluhan" }],
  }),
  component: Lobby,
});

interface LeaderRow {
  id: string;
  nickname: string;
  poin_total: number;
}

function Lobby() {
  const navigate = useNavigate();
  const create = useServerFn(createRoom);
  const join = useServerFn(joinRoom);

  const [mounted, setMounted] = useState(false);
  const [nick, setNick] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [board, setBoard] = useState<LeaderRow[]>([]);

  useEffect(() => {
    setMounted(true);
    if (!isAuthenticated()) {
      navigate({ to: "/", replace: true });
      return;
    }
    setNick(getNickname());
    // Prefill join-code from ?join= query param (shared invite link).
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const invited = params.get("join");
      if (invited) setJoinCode(invited.toUpperCase());
    }
    const loadBoard = () => {
      void supabase
        .from("players")
        .select("id, nickname, poin_total")
        .order("poin_total", { ascending: false })
        .limit(5)
        .then(({ data }) => setBoard((data as LeaderRow[]) ?? []));
    };
    loadBoard();
    const channel = supabase
      .channel("leaderboard")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players" },
        () => loadBoard(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [navigate]);

  if (!mounted) return null;

  async function handleCreate() {
    setErr(null);
    const n = nick.trim();
    if (!n) return setErr("Isi nickname dulu");
    setBusy(true);
    try {
      saveNick(n);
      const code = generateRoomCode();
      await create({ data: { code, playerId: getOrCreatePlayerId(), nickname: n, secret: getOrCreateSecret(), accessCode: getAccessCode() } });
      navigate({ to: "/room/$code", params: { code } });
    } catch (e) {
      if (isSessionError(e)) return handleSessionError(e), undefined;
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin() {
    setErr(null);
    const n = nick.trim();
    const c = joinCode.trim().toUpperCase();
    if (!n) return setErr("Isi nickname dulu");
    if (c.length < 4) return setErr("Kode room tidak valid");
    setBusy(true);
    try {
      saveNick(n);
      await join({ data: { code: c, playerId: getOrCreatePlayerId(), nickname: n, secret: getOrCreateSecret(), accessCode: getAccessCode() } });
      navigate({ to: "/room/$code", params: { code: c } });
    } catch (e) {
      if (isSessionError(e)) return handleSessionError(e), undefined;
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }

  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-5 flex flex-col gap-4">
      <header className="flex items-center justify-between">
        <ArsepatBrand />
      </header>

      <div className="text-center">
        <h1 className="font-black leading-none" style={{ fontSize: 64, letterSpacing: "-0.06em" }}>
          3<span style={{ color: "#d4af37" }}>0</span>
        </h1>
        <p className="mt-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Tiga Puluhan
        </p>
      </div>

      {err && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {err}
        </div>
      )}

      <section className="surface-card flex flex-col gap-3">
        <div className="section-label">♠ Buat Room</div>
        <input
          className="text-input"
          placeholder="Nama panggilan"
          maxLength={20}
          value={nick}
          onChange={(e) => setNick(e.target.value)}
        />
        <button onClick={handleCreate} disabled={busy} className="btn-primary">
          + Buat Room
        </button>
      </section>

      <section className="surface-card flex flex-col gap-3">
        <div className="section-label-cyan">♦ Gabung Room</div>
        <input
          className="text-input text-center font-extrabold tracking-[0.4em] uppercase"
          placeholder="KODE"
          maxLength={8}
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
        />
        <button onClick={handleJoin} disabled={busy} className="btn-outline-cyan">
          Gabung →
        </button>
      </section>

      <section className="surface-card">
        <h2 className="mb-2 font-extrabold">🏆 Leaderboard</h2>
        {board.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada pemain.</p>
        ) : (
          <ol className="space-y-1.5">
            {board.map((p, i) => {
              const medal = ["🥇", "🥈", "🥉"][i];
              return (
                <li key={p.id} className="flex items-center justify-between text-sm">
                  <span className={medal ? "" : "text-muted-foreground"}>
                    <span className="mr-2 inline-block w-6">
                      {medal ?? `${i + 1}.`}
                    </span>
                    {p.nickname}
                  </span>
                  <span className="font-bold" style={{ color: "#d4af37" }}>
                    {p.poin_total}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <GameHubCard />

      <p className="text-center text-xs text-muted-foreground">
        <Link to="/" className="underline">
          Ganti kode akses
        </Link>
      </p>
    </div>
  );
}
