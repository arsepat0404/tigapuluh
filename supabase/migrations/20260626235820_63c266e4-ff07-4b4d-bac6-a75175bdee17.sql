
-- Game "30" schema (no auth; client identifies via player_id stored in localStorage)
CREATE TABLE public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  host_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'waiting', -- waiting | playing | finished
  current_round_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms TO anon, authenticated;
GRANT ALL ON public.rooms TO service_role;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rooms anon all" ON public.rooms FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.players (
  id uuid PRIMARY KEY, -- client-generated, persisted in localStorage
  room_id uuid REFERENCES public.rooms(id) ON DELETE CASCADE,
  nickname text NOT NULL,
  poin_total integer NOT NULL DEFAULT 0,
  urutan_giliran integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active', -- active | passed | kobong | disconnected
  is_connected boolean NOT NULL DEFAULT true,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX players_room_idx ON public.players(room_id);
CREATE INDEX players_poin_idx ON public.players(poin_total DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.players TO anon, authenticated;
GRANT ALL ON public.players TO service_role;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "players anon all" ON public.players FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.game_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  ronde_ke integer NOT NULL,
  status text NOT NULL DEFAULT 'playing', -- playing | revealing | finished
  deck jsonb NOT NULL DEFAULT '[]'::jsonb, -- remaining cards (server-only state, RLS open for simplicity)
  turn_order jsonb NOT NULL DEFAULT '[]'::jsonb, -- array of player_ids
  current_turn_index integer NOT NULL DEFAULT 0,
  turn_deadline timestamptz,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX rounds_room_idx ON public.game_rounds(room_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.game_rounds TO anon, authenticated;
GRANT ALL ON public.game_rounds TO service_role;
ALTER TABLE public.game_rounds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rounds anon all" ON public.game_rounds FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.player_hands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id uuid NOT NULL REFERENCES public.game_rounds(id) ON DELETE CASCADE,
  player_id uuid NOT NULL,
  kartu jsonb NOT NULL DEFAULT '[]'::jsonb,
  card_count integer NOT NULL DEFAULT 0,
  total_nilai integer NOT NULL DEFAULT 0,
  kondisi text, -- menang_murni | menang_biasa | kalah_biasa | kobong
  poin_ronde integer NOT NULL DEFAULT 0,
  has_passed boolean NOT NULL DEFAULT false,
  UNIQUE(round_id, player_id)
);
CREATE INDEX hands_round_idx ON public.player_hands(round_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.player_hands TO anon, authenticated;
GRANT ALL ON public.player_hands TO service_role;
ALTER TABLE public.player_hands ENABLE ROW LEVEL SECURITY;
CREATE POLICY "hands anon all" ON public.player_hands FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  player_id uuid NOT NULL,
  nickname text NOT NULL,
  pesan text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chat_room_idx ON public.chat_messages(room_id, created_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_messages TO anon, authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "chat anon all" ON public.chat_messages FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.players;
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_rounds;
ALTER PUBLICATION supabase_realtime ADD TABLE public.player_hands;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER TABLE public.rooms REPLICA IDENTITY FULL;
ALTER TABLE public.players REPLICA IDENTITY FULL;
ALTER TABLE public.game_rounds REPLICA IDENTITY FULL;
ALTER TABLE public.player_hands REPLICA IDENTITY FULL;
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;
