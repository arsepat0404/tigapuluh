/**
 * Integration tests for security invariants against the real backend.
 *
 * These tests use the browser-facing anon key (the same one the client
 * bundle ships) to confirm that:
 *
 *   1. `player_hands.kartu` cannot be selected by anonymous readers
 *      before the round is revealed — the column-level GRANT was
 *      revoked in migration 20260701131202.
 *
 *   2. Anonymous callers cannot INSERT into `chat_messages` directly
 *      (impersonation would require going through the RLS bypass).
 *      The insert policy was dropped and INSERT was revoked in the
 *      same migration; the only valid path is the `sendChat` server
 *      function, which stamps the row with the caller's real nickname.
 */
import { describe, it, expect } from "vitest";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://xxklhoicalskbgsqfkyi.supabase.co";
const ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh4a2xob2ljYWxza2Jnc3Fma3lpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI0OTE1NjEsImV4cCI6MjA5ODA2NzU2MX0.YNhS2vtM_L28Khk6_qKxxNQdAyT0bx2Vd_sBrOecz-Q";

const anon = createClient(SUPABASE_URL, ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

describe("security: player_hands.kartu is not readable by anon", () => {
  it("selecting `kartu` explicitly is rejected", async () => {
    const { data, error } = await anon.from("player_hands").select("kartu").limit(1);
    expect(data).toBeNull();
    expect(error).not.toBeNull();
    // Postgres reports 42501 (insufficient privilege) via PostgREST.
    expect(error?.code === "42501" || /permission/i.test(error?.message ?? "")).toBe(true);
  });

  it("selecting `*` never returns the `kartu` column", async () => {
    const { data, error } = await anon.from("player_hands").select("*").limit(5);
    // Either PostgREST refuses `*` (because kartu is denied) or it returns
    // rows stripped of the sensitive column. Both outcomes prove exposure
    // is blocked.
    if (error) {
      expect(error.code === "42501" || /permission/i.test(error.message)).toBe(true);
    } else {
      for (const row of data ?? []) {
        expect(row).not.toHaveProperty("kartu");
      }
    }
  });

  it("safe metadata columns are still readable (card_count, has_passed)", async () => {
    const { error } = await anon
      .from("player_hands")
      .select("card_count, has_passed")
      .limit(1);
    expect(error).toBeNull();
  });
});

describe("security: players.secret_token is not readable by anon", () => {
  it("selecting `secret_token` explicitly is rejected", async () => {
    const { data, error } = await anon.from("players").select("secret_token").limit(1);
    expect(data).toBeNull();
    expect(error).not.toBeNull();
    expect(error?.code === "42501" || /permission/i.test(error?.message ?? "")).toBe(true);
  });
});

describe("security: anon cannot INSERT into chat_messages (impersonation blocked)", () => {
  it("direct insert with a fabricated nickname is rejected by policy", async () => {
    const { data, error } = await anon
      .from("chat_messages")
      .insert({
        room_id: "00000000-0000-0000-0000-000000000000",
        player_id: "00000000-0000-0000-0000-000000000000",
        nickname: "IMPERSONATOR",
        pesan: "spoofed",
      })
      .select();
    expect(data).toBeNull();
    expect(error).not.toBeNull();
    // PostgREST returns 42501 (permission denied) or a policy violation.
    const code = error?.code ?? "";
    const msg = error?.message ?? "";
    expect(
      code === "42501" ||
        code === "42P01" ||
        /permission|policy|denied/i.test(msg),
    ).toBe(true);
  });
});
