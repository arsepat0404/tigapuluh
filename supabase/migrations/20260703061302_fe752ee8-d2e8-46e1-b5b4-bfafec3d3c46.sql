
-- Explicitly grant only safe columns to anon/authenticated; sensitive columns
-- (players.secret_token, player_hands.kartu) are never granted. service_role
-- retains full access for server-side use.

REVOKE ALL ON public.players FROM anon, authenticated;
REVOKE ALL ON public.player_hands FROM anon, authenticated;

GRANT SELECT (
  id, room_id, nickname, poin_total, urutan_giliran, status,
  is_connected, last_seen_at, created_at
) ON public.players TO anon, authenticated;

GRANT SELECT (
  id, round_id, player_id, card_count, total_nilai, poin_ronde,
  kondisi, has_passed
) ON public.player_hands TO anon, authenticated;

GRANT ALL ON public.players TO service_role;
GRANT ALL ON public.player_hands TO service_role;
