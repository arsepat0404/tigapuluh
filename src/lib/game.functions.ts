import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { buildDeck, shuffle, handTotal, type Card } from "@/lib/cardUtils";
import { scoreRound } from "@/lib/gameLogic";

// --- helpers ---
async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const GENERIC_ERR = "Terjadi kesalahan. Coba lagi.";

// Deck size = 52. Initial deal is 3 cards each. Leave headroom for draws.
const MAX_PLAYERS = 15;

// Chat rate limit: max N messages within WINDOW_MS per player.
const CHAT_MAX_PER_WINDOW = 5;
const CHAT_WINDOW_MS = 10_000;

function checkAccessCode(code: string) {
  const expected = process.env.ACCESS_CODE;
  if (!expected) {
    console.error("[game.functions] ACCESS_CODE env var missing");
    throw new Error(GENERIC_ERR);
  }
  if (code.trim().toLowerCase() !== expected.trim().toLowerCase()) {
    throw new Error("Kode akses salah");
  }
}

export const verifyAccessCode = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) =>
    z.object({ code: z.string().min(1).max(64) }).parse(d),
  )
  .handler(async ({ data }) => {
    checkAccessCode(data.code);
    return { ok: true };
  });


/** Log the raw DB error server-side, throw a generic message to the client. */
function dbFail(where: string, error: unknown): Error {
  console.error(`[game.functions:${where}]`, error);
  return new Error(GENERIC_ERR);
}

const secretSchema = z.string().min(16).max(128);

/**
 * Verify that the caller owns `playerId` by matching the stored `secret_token`.
 * On first-ever use (row has no secret), claim it. Returns the player row.
 */
async function verifyPlayer(
  sb: Awaited<ReturnType<typeof admin>>,
  playerId: string,
  secret: string,
): Promise<{ id: string; room_id: string | null; nickname: string }> {
  const { data, error } = await sb
    .from("players")
    .select("id, room_id, nickname, secret_token")
    .eq("id", playerId)
    .maybeSingle();
  if (error) throw dbFail("verifyPlayer.select", error);
  if (!data) throw new Error("Pemain tidak ditemukan");
  if (data.secret_token && data.secret_token !== secret) {
    throw new Error("Sesi tidak valid. Silakan gabung ulang.");
  }
  if (!data.secret_token) {
    const { error: uErr } = await sb
      .from("players")
      .update({ secret_token: secret })
      .eq("id", playerId)
      .is("secret_token", null);
    if (uErr) throw dbFail("verifyPlayer.claim", uErr);
  }
  return { id: data.id, room_id: data.room_id, nickname: data.nickname };
}

// --- Create room ---
export const createRoom = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string; playerId: string; nickname: string; secret: string; accessCode: string }) =>
    z
      .object({
        code: z.string().min(4).max(8),
        playerId: z.string().uuid(),
        nickname: z.string().trim().min(1).max(20),
        secret: secretSchema,
        accessCode: z.string().min(1).max(64),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    checkAccessCode(data.accessCode);
    const sb = await admin();
    // If this playerId already exists with a different secret, reject.
    const { data: existing, error: exErr } = await sb
      .from("players")
      .select("id, secret_token")
      .eq("id", data.playerId)
      .maybeSingle();
    if (exErr) throw dbFail("createRoom.exCheck", exErr);
    if (existing?.secret_token && existing.secret_token !== data.secret) {
      throw new Error("Sesi tidak valid. Silakan gabung ulang.");
    }

    const { data: room, error } = await sb
      .from("rooms")
      .insert({ code: data.code, host_id: data.playerId, status: "waiting" })
      .select()
      .single();
    if (error) throw dbFail("createRoom.insertRoom", error);

    const { error: pErr } = await sb.from("players").upsert({
      id: data.playerId,
      room_id: room.id,
      nickname: data.nickname,
      poin_total: existing ? undefined : 0,
      urutan_giliran: 0,
      status: "active",
      is_connected: true,
      last_seen_at: new Date().toISOString(),
      secret_token: data.secret,
    });
    if (pErr) throw dbFail("createRoom.upsertPlayer", pErr);
    return room;
  });

// --- Join room ---
export const joinRoom = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string; playerId: string; nickname: string; secret: string; accessCode: string }) =>
    z
      .object({
        code: z.string().min(4).max(8),
        playerId: z.string().uuid(),
        nickname: z.string().trim().min(1).max(20),
        secret: secretSchema,
        accessCode: z.string().min(1).max(64),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    checkAccessCode(data.accessCode);
    const sb = await admin();
    const { data: room, error } = await sb
      .from("rooms")
      .select()
      .eq("code", data.code.toUpperCase())
      .maybeSingle();
    if (error) throw dbFail("joinRoom.selectRoom", error);
    if (!room) throw new Error("Room tidak ditemukan");
    if (room.status === "finished") throw new Error("Room sudah selesai");

    const { data: existing, error: exErr } = await sb
      .from("players")
      .select("id, room_id, secret_token")
      .eq("id", data.playerId)
      .maybeSingle();
    if (exErr) throw dbFail("joinRoom.exCheck", exErr);
    if (existing?.secret_token && existing.secret_token !== data.secret) {
      throw new Error("Sesi tidak valid. Silakan gabung ulang.");
    }

    const { count, error: cErr } = await sb
      .from("players")
      .select("id", { count: "exact", head: true })
      .eq("room_id", room.id);
    if (cErr) throw dbFail("joinRoom.count", cErr);
    // Deck has 52 cards; initial deal is 3/player → hard cap ≈ 17.
    // Keep some slack for draws.
    if ((count ?? 0) >= MAX_PLAYERS && !existing) throw new Error("Room penuh");


    const { error: pErr } = await sb.from("players").upsert({
      id: data.playerId,
      room_id: room.id,
      nickname: data.nickname,
      status: "active",
      is_connected: true,
      last_seen_at: new Date().toISOString(),
      secret_token: data.secret,
    });
    if (pErr) throw dbFail("joinRoom.upsertPlayer", pErr);
    return room;
  });

// --- Start round (host only) ---
export const startRound = createServerFn({ method: "POST" })
  .inputValidator((d: { roomId: string; playerId: string; secret: string }) =>
    z.object({
      roomId: z.string().uuid(),
      playerId: z.string().uuid(),
      secret: secretSchema,
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    await verifyPlayer(sb, data.playerId, data.secret);

    const { data: room, error: rErr0 } = await sb.from("rooms").select().eq("id", data.roomId).single();
    if (rErr0) throw dbFail("startRound.selectRoom", rErr0);
    if (!room) throw new Error("Room tidak ditemukan");
    if (room.host_id !== data.playerId) throw new Error("Hanya host yang bisa memulai");

    const { data: players, error: pErr } = await sb
      .from("players")
      .select()
      .eq("room_id", data.roomId)
      .order("created_at", { ascending: true });
    if (pErr) throw dbFail("startRound.players", pErr);
    if (!players || players.length < 2) throw new Error("Minimal 2 pemain");
    if (players.length > MAX_PLAYERS) throw new Error(`Terlalu banyak pemain (maks ${MAX_PLAYERS})`);


    // Determine turn order. Round 1 = random. Else: kobong-first; otherwise keep previous order.
    const { data: lastRound } = await sb
      .from("game_rounds")
      .select("id, ronde_ke, turn_order")
      .eq("room_id", data.roomId)
      .order("ronde_ke", { ascending: false })
      .limit(1)
      .maybeSingle();

    const activeIds = new Set(players.map((p) => p.id));
    let order: string[];
    if (!lastRound) {
      order = shuffle(players.map((p) => p.id));
    } else {
      const { data: lastHands } = await sb
        .from("player_hands")
        .select("player_id, kondisi")
        .eq("round_id", lastRound.id);
      const kobongIds = (lastHands ?? [])
        .filter((h) => h.kondisi === "kobong")
        .map((h) => h.player_id)
        .filter((id) => activeIds.has(id));
      const prevOrder = ((lastRound.turn_order as string[]) ?? []).filter((id) => activeIds.has(id));
      for (const id of activeIds) if (!prevOrder.includes(id)) prevOrder.push(id);
      if (kobongIds.length > 0) {
        const others = prevOrder.filter((id) => !kobongIds.includes(id));
        order = [...shuffle(kobongIds), ...others];
      } else {
        order = prevOrder;
      }
      if (order.length === 0) order = shuffle(players.map((p) => p.id));
    }

    const deck = shuffle(buildDeck());
    const hands: Record<string, Card[]> = {};
    for (const pid of order) hands[pid] = [];
    for (let i = 0; i < 3; i++) {
      for (const pid of order) {
        const c = deck.shift();
        if (c) hands[pid].push(c);
      }
    }

    const ronde_ke = (lastRound?.ronde_ke ?? 0) + 1;
    const { data: round, error: rErr } = await sb
      .from("game_rounds")
      .insert({
        room_id: data.roomId,
        ronde_ke,
        status: "playing",
        deck: deck as unknown as never,
        turn_order: order,
        current_turn_index: 0,
        turn_deadline: new Date(Date.now() + 30_000).toISOString(),
      })
      .select()
      .single();
    if (rErr) throw dbFail("startRound.insertRound", rErr);

    const handsRows = order.map((pid) => ({
      round_id: round.id,
      player_id: pid,
      kartu: hands[pid] as unknown as never,
      card_count: hands[pid].length,
      total_nilai: 0,
      has_passed: false,
    }));
    const { error: hErr } = await sb.from("player_hands").insert(handsRows);
    if (hErr) throw dbFail("startRound.insertHands", hErr);

    await sb
      .from("rooms")
      .update({ status: "playing", current_round_id: round.id, updated_at: new Date().toISOString() })
      .eq("id", data.roomId);

    await sb
      .from("players")
      .update({ status: "active" })
      .eq("room_id", data.roomId);

    return { roundId: round.id };
  });

// --- Draw a card on your turn ---
export const drawCard = createServerFn({ method: "POST" })
  .inputValidator((d: { roundId: string; playerId: string; secret: string }) =>
    z.object({
      roundId: z.string().uuid(),
      playerId: z.string().uuid(),
      secret: secretSchema,
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    await verifyPlayer(sb, data.playerId, data.secret);

    const { data: round, error: rErr } = await sb.from("game_rounds").select().eq("id", data.roundId).single();
    if (rErr) throw dbFail("drawCard.round", rErr);
    if (!round) throw new Error("Round tidak ditemukan");
    if (round.status !== "playing") throw new Error("Round sudah selesai");

    const order = round.turn_order as string[];
    const current = order[round.current_turn_index];
    if (current !== data.playerId) throw new Error("Bukan giliran kamu");

    const { data: hand, error: hErr } = await sb
      .from("player_hands")
      .select()
      .eq("round_id", data.roundId)
      .eq("player_id", data.playerId)
      .single();
    if (hErr) throw dbFail("drawCard.hand", hErr);
    if (!hand) throw new Error("Hand tidak ada");
    if (hand.has_passed) throw new Error("Kamu sudah Cukup, tidak bisa ambil kartu");

    const deck = round.deck as unknown as Card[];
    if (deck.length === 0) {
      await triggerReveal(data.roundId);
      return { dealt: null, revealed: true };
    }
    const card = deck.shift()!;
    const kartu = [...(hand.kartu as unknown as Card[]), card];
    const newTotal = handTotal(kartu);
    const kobong = newTotal > 30;

    await sb
      .from("player_hands")
      .update({
        kartu: kartu as unknown as never,
        card_count: kartu.length,
        total_nilai: newTotal,
        has_passed: kobong ? true : false,
      })
      .eq("id", hand.id);

    await sb
      .from("game_rounds")
      .update({ deck: deck as unknown as never })
      .eq("id", data.roundId);

    if (kobong) {
      // Auto-pass on kobong; move to next player.
      await sb.from("players").update({ status: "kobong" }).eq("id", data.playerId);
      await advanceTurn(data.roundId);
    }
    // Otherwise the same player keeps drawing until they press "Cukup".
    return { dealt: card, revealed: false, autoPassed: kobong };
  });

// --- Pass (Cukup) ---
export const passTurn = createServerFn({ method: "POST" })
  .inputValidator((d: { roundId: string; playerId: string; secret: string }) =>
    z.object({
      roundId: z.string().uuid(),
      playerId: z.string().uuid(),
      secret: secretSchema,
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    await verifyPlayer(sb, data.playerId, data.secret);

    const { data: round, error: rErr } = await sb.from("game_rounds").select().eq("id", data.roundId).single();
    if (rErr) throw dbFail("passTurn.round", rErr);
    if (!round) throw new Error("Round tidak ditemukan");
    if (round.status !== "playing") throw new Error("Round sudah selesai");

    const order = round.turn_order as string[];
    const current = order[round.current_turn_index];
    if (current !== data.playerId) throw new Error("Bukan giliran kamu");

    const { data: hand, error: hErr } = await sb
      .from("player_hands")
      .select("id, has_passed")
      .eq("round_id", data.roundId)
      .eq("player_id", data.playerId)
      .single();
    if (hErr) throw dbFail("passTurn.hand", hErr);
    if (!hand) throw new Error("Hand tidak ada");
    if (hand.has_passed) throw new Error("Kamu sudah Cukup");

    await sb.from("player_hands").update({ has_passed: true }).eq("id", hand.id);
    await sb.from("players").update({ status: "passed" }).eq("id", data.playerId);

    await advanceTurn(data.roundId);
    return { ok: true };
  });

// --- Get my own hand (server-authoritative; opponent kartu hidden from client) ---
export const getMyHand = createServerFn({ method: "POST" })
  .inputValidator((d: { roundId: string; playerId: string; secret: string }) =>
    z.object({
      roundId: z.string().uuid(),
      playerId: z.string().uuid(),
      secret: secretSchema,
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    await verifyPlayer(sb, data.playerId, data.secret);
    const { data: hand, error } = await sb
      .from("player_hands")
      .select("id, kartu, card_count, has_passed")
      .eq("round_id", data.roundId)
      .eq("player_id", data.playerId)
      .maybeSingle();
    if (error) throw dbFail("getMyHand", error);
    if (!hand) return { kartu: [] as Card[], card_count: 0, has_passed: false };
    return {
      kartu: hand.kartu as unknown as Card[],
      card_count: hand.card_count,
      has_passed: hand.has_passed,
    };
  });

// --- Get all revealed hands (only allowed after round is finished) ---
export const getRevealedHands = createServerFn({ method: "POST" })
  .inputValidator((d: { roundId: string }) =>
    z.object({ roundId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const { data: round, error: rErr } = await sb
      .from("game_rounds")
      .select("status, deck")
      .eq("id", data.roundId)
      .single();
    if (rErr) throw dbFail("getRevealedHands.round", rErr);
    if (!round) throw new Error("Round tidak ditemukan");
    if (round.status !== "finished") throw new Error("Ronde belum selesai");
    const deckLen = Array.isArray(round.deck) ? (round.deck as unknown as Card[]).length : 0;
    const { data: hands, error: hErr } = await sb
      .from("player_hands")
      .select("player_id, kartu, total_nilai, kondisi, poin_ronde")
      .eq("round_id", data.roundId);
    if (hErr) throw dbFail("getRevealedHands.hands", hErr);
    return {
      reveal_reason: deckLen === 0 ? "deck_empty" : "all_passed",
      hands: (hands ?? []).map((h) => ({
        player_id: h.player_id,
        kartu: h.kartu as unknown as Card[],
        total_nilai: h.total_nilai,
        kondisi: h.kondisi,
        poin_ronde: h.poin_ronde,
      })),
    };
  });

// --- Heartbeat: mark this player connected & update last_seen_at ---
export const heartbeat = createServerFn({ method: "POST" })
  .inputValidator((d: { playerId: string; secret: string }) =>
    z.object({
      playerId: z.string().uuid(),
      secret: secretSchema,
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    await verifyPlayer(sb, data.playerId, data.secret);
    const { error } = await sb
      .from("players")
      .update({ is_connected: true, last_seen_at: new Date().toISOString() })
      .eq("id", data.playerId);
    if (error) throw dbFail("heartbeat", error);
    return { ok: true };
  });

// --- Send chat (identity bound server-side; nickname pulled from DB) ---
export const sendChat = createServerFn({ method: "POST" })
  .inputValidator((d: { roomId: string; playerId: string; secret: string; pesan: string }) =>
    z.object({
      roomId: z.string().uuid(),
      playerId: z.string().uuid(),
      secret: secretSchema,
      pesan: z.string().trim().min(1).max(300),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const player = await verifyPlayer(sb, data.playerId, data.secret);
    if (player.room_id !== data.roomId) {
      throw new Error("Kamu tidak berada di room ini");
    }

    // Rate limit: max CHAT_MAX_PER_WINDOW messages per CHAT_WINDOW_MS per player.
    const since = new Date(Date.now() - CHAT_WINDOW_MS).toISOString();
    const { count, error: rlErr } = await sb
      .from("chat_messages")
      .select("id", { count: "exact", head: true })
      .eq("player_id", data.playerId)
      .gte("created_at", since);
    if (rlErr) throw dbFail("sendChat.rate", rlErr);
    if ((count ?? 0) >= CHAT_MAX_PER_WINDOW) {
      throw new Error("Terlalu banyak pesan. Tunggu sebentar sebelum mengirim lagi.");
    }

    const nickname = (player.nickname ?? "Pemain").slice(0, 30);
    const { error } = await sb.from("chat_messages").insert({
      room_id: data.roomId,
      player_id: data.playerId,
      nickname,
      pesan: data.pesan.slice(0, 300),
    });
    if (error) throw dbFail("sendChat", error);
    return { ok: true };
  });


// --- Sweep stale players ---
// Two thresholds:
//   * DISCONNECT_MS (90s): mark is_connected=false so UI shows "📡" indicator;
//     during an active round they are auto-passed so game doesn't stall.
//   * EVICT_MS (15 min): assume the player really left; remove their player row.
//     Long grace keeps genuine reconnects safe (tab put to sleep, network drop).
// Also deletes rooms that end up empty (kept tidy without manual cleanup).
export const sweepStale = createServerFn({ method: "POST" })
  .inputValidator((d: { roomId: string }) =>
    z.object({ roomId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    const DISCONNECT_MS = 90_000;
    const EVICT_MS = 15 * 60_000;
    const now = Date.now();
    const discCutoff = new Date(now - DISCONNECT_MS).toISOString();
    const evictCutoff = new Date(now - EVICT_MS).toISOString();

    const { data: players, error } = await sb
      .from("players")
      .select("id, last_seen_at, is_connected, created_at")
      .eq("room_id", data.roomId)
      .order("created_at", { ascending: true });
    if (error) throw dbFail("sweepStale.players", error);
    if (!players) return { ok: true };

    const stale = players.filter((p) => p.last_seen_at < discCutoff);
    const evict = players.filter((p) => p.last_seen_at < evictCutoff);
    const fresh = players.filter((p) => p.last_seen_at >= discCutoff);

    // Mark disconnected (soft signal, keeps player row).
    for (const p of stale) {
      if (p.is_connected) {
        await sb.from("players").update({ is_connected: false }).eq("id", p.id);
      }
    }

    // Evict truly gone players (removes row entirely).
    for (const p of evict) {
      await sb.from("players").delete().eq("id", p.id);
    }

    const { data: room } = await sb
      .from("rooms")
      .select("current_round_id, host_id, status")
      .eq("id", data.roomId)
      .maybeSingle();
    if (!room) return { ok: true };

    // In an active round: auto-pass stale hands so turn doesn't stall.
    if (room.current_round_id && room.status === "playing" && stale.length) {
      const { data: rnd } = await sb
        .from("game_rounds")
        .select("id, status")
        .eq("id", room.current_round_id)
        .maybeSingle();
      if (rnd?.status === "playing") {
        for (const p of stale) {
          await sb
            .from("player_hands")
            .update({ has_passed: true })
            .eq("round_id", rnd.id)
            .eq("player_id", p.id);
        }
        await advanceTurn(rnd.id);
      }
    }

    // Migrate host if the current host was evicted.
    const evictedIds = new Set(evict.map((p) => p.id));
    if (evictedIds.has(room.host_id)) {
      const newHost = fresh.find((p) => !evictedIds.has(p.id));
      if (newHost) {
        await sb.from("rooms").update({ host_id: newHost.id }).eq("id", data.roomId);
      }
    }

    // Delete room if empty after eviction.
    const { count: remaining } = await sb
      .from("players")
      .select("id", { count: "exact", head: true })
      .eq("room_id", data.roomId);
    if ((remaining ?? 0) === 0) {
      await sb.from("rooms").delete().eq("id", data.roomId);
    }

    return { ok: true };
  });


// --- Internal: advance turn ---
async function advanceTurn(roundId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sb = supabaseAdmin;
  const { data: round } = await sb.from("game_rounds").select().eq("id", roundId).single();
  if (!round) return;
  const order = round.turn_order as string[];

  // If <2 players still exist in the room, end the round (someone left).
  const { data: roomRow } = await sb.from("rooms").select("id").eq("id", round.room_id).maybeSingle();
  if (!roomRow) return;
  const { count: activeCount } = await sb
    .from("players")
    .select("id", { count: "exact", head: true })
    .eq("room_id", round.room_id);
  if ((activeCount ?? 0) < 2) {
    await triggerReveal(roundId);
    return;
  }

  const { data: hands } = await sb
    .from("player_hands")
    .select("player_id, has_passed")
    .eq("round_id", roundId);
  const passedIds = new Set((hands ?? []).filter((h) => h.has_passed).map((h) => h.player_id));

  // Also treat players who left the room as "passed" for turn-advance purposes.
  const { data: stillHere } = await sb
    .from("players")
    .select("id")
    .eq("room_id", round.room_id);
  const stillHereIds = new Set((stillHere ?? []).map((p) => p.id));
  for (const pid of order) if (!stillHereIds.has(pid)) passedIds.add(pid);

  if (passedIds.size >= order.length) {
    await triggerReveal(roundId);
    return;
  }

  let idx = round.current_turn_index;
  for (let i = 0; i < order.length; i++) {
    idx = (idx + 1) % order.length;
    if (!passedIds.has(order[idx])) break;
  }
  await sb
    .from("game_rounds")
    .update({
      current_turn_index: idx,
      turn_deadline: new Date(Date.now() + 30_000).toISOString(),
    })
    .eq("id", roundId);
}

// --- Internal: trigger reveal + scoring + leaderboard update ---
async function triggerReveal(roundId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sb = supabaseAdmin;
  const { data: hands } = await sb
    .from("player_hands")
    .select()
    .eq("round_id", roundId);
  if (!hands) return;
  for (const h of hands) {
    if (!h.has_passed) {
      await sb.from("player_hands").update({ has_passed: true }).eq("id", h.id);
    }
  }
  const results = scoreRound(
    hands.map((h) => ({ playerId: h.player_id, hand: h.kartu as unknown as Card[] })),
  );
  for (const r of results) {
    await sb
      .from("player_hands")
      .update({
        total_nilai: r.total,
        kondisi: r.kondisi,
        poin_ronde: r.poin,
      })
      .eq("round_id", roundId)
      .eq("player_id", r.playerId);
    const { data: p } = await sb
      .from("players")
      .select("poin_total")
      .eq("id", r.playerId)
      .single();
    await sb
      .from("players")
      .update({
        poin_total: (p?.poin_total ?? 0) + r.poin,
        status: r.kondisi === "kobong" ? "kobong" : "passed",
      })
      .eq("id", r.playerId);
  }
  await sb
    .from("game_rounds")
    .update({ status: "finished", finished_at: new Date().toISOString() })
    .eq("id", roundId);
  await sb
    .from("rooms")
    .update({ status: "waiting", updated_at: new Date().toISOString() })
    .eq("id", (await sb.from("game_rounds").select("room_id").eq("id", roundId).single()).data!.room_id);
}

// --- Leave room ---
export const leaveRoom = createServerFn({ method: "POST" })
  .inputValidator((d: { playerId: string; secret: string }) =>
    z.object({
      playerId: z.string().uuid(),
      secret: secretSchema,
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const sb = await admin();
    await verifyPlayer(sb, data.playerId, data.secret);
    const { data: p } = await sb
      .from("players")
      .select("room_id")
      .eq("id", data.playerId)
      .maybeSingle();
    if (!p?.room_id) return { ok: true };
    const roomId = p.room_id;
    await sb.from("players").delete().eq("id", data.playerId);
    const { data: room } = await sb.from("rooms").select().eq("id", roomId).single();
    if (room && room.host_id === data.playerId) {
      const { data: remaining } = await sb
        .from("players")
        .select("id")
        .eq("room_id", roomId)
        .order("created_at", { ascending: true })
        .limit(1);
      if (remaining && remaining.length > 0) {
        await sb.from("rooms").update({ host_id: remaining[0].id }).eq("id", roomId);
      } else {
        await sb.from("rooms").delete().eq("id", roomId);
      }
    }
    return { ok: true };
  });
