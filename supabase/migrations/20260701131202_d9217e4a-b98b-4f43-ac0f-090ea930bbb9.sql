
-- 1) Per-player secret token (never exposed to Data API readers)
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS secret_token text;

-- Strip default table SELECT and grant only non-sensitive columns to public roles.
-- Server functions using service_role bypass this and continue to read secret_token.
REVOKE SELECT ON public.players FROM anon, authenticated;
GRANT SELECT (id, room_id, nickname, poin_total, urutan_giliran, status,
              is_connected, last_seen_at, created_at)
  ON public.players TO anon, authenticated;

-- 2) Hide `kartu` from public readers on player_hands (only service_role can read it)
REVOKE SELECT ON public.player_hands FROM anon, authenticated;
GRANT SELECT (id, round_id, player_id, card_count, has_passed,
              total_nilai, kondisi, poin_ronde)
  ON public.player_hands TO anon, authenticated;

-- 3) Lock down chat_messages: send via server function only
DROP POLICY IF EXISTS "chat insert" ON public.chat_messages;
REVOKE INSERT ON public.chat_messages FROM anon, authenticated;
