
-- Lock down writes on game tables; only service_role (server fns) can mutate.
-- Reads stay open so Realtime works. The "kartu" column on player_hands is
-- revoked from anon/authenticated so opponent cards never leave the server.

-- Drop existing permissive policies
DROP POLICY IF EXISTS "rooms anon all" ON public.rooms;
DROP POLICY IF EXISTS "players anon all" ON public.players;
DROP POLICY IF EXISTS "rounds anon all" ON public.game_rounds;
DROP POLICY IF EXISTS "hands anon all" ON public.player_hands;
DROP POLICY IF EXISTS "chat anon all" ON public.chat_messages;

-- Read-only policies for client (Realtime needs SELECT)
CREATE POLICY "rooms read all" ON public.rooms FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "players read all" ON public.players FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "rounds read all" ON public.game_rounds FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "hands read all" ON public.player_hands FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "chat read all" ON public.chat_messages FOR SELECT TO anon, authenticated USING (true);

-- Chat: clients may insert their own messages (length-capped)
CREATE POLICY "chat insert" ON public.chat_messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (char_length(pesan) BETWEEN 1 AND 300 AND char_length(nickname) BETWEEN 1 AND 30);

-- Revoke write privileges on game tables from client roles
REVOKE INSERT, UPDATE, DELETE ON public.rooms FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.players FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.game_rounds FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.player_hands FROM anon, authenticated;
REVOKE UPDATE, DELETE ON public.chat_messages FROM anon, authenticated;

-- CRITICAL: hide opponent hand cards. Revoke SELECT on the "kartu" column.
-- Server functions (service_role) still read it to return the player's own cards
-- and to reveal everyone's cards when the round status is 'finished'.
REVOKE SELECT (kartu) ON public.player_hands FROM anon, authenticated;
-- Also hide the deck contents (cards still to be drawn must not be predictable)
REVOKE SELECT (deck) ON public.game_rounds FROM anon, authenticated;

-- Ensure service_role keeps full access
GRANT ALL ON public.rooms TO service_role;
GRANT ALL ON public.players TO service_role;
GRANT ALL ON public.game_rounds TO service_role;
GRANT ALL ON public.player_hands TO service_role;
GRANT ALL ON public.chat_messages TO service_role;
