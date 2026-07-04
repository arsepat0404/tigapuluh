import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface RoomInfo {
  id: string;
  code: string;
  host_id: string;
  status: string;
  current_round_id: string | null;
}
export interface PlayerInfo {
  id: string;
  nickname: string;
  status: string;
  is_connected: boolean;
  poin_total: number;
  created_at: string;
}

export function useRoom(code: string) {
  const [room, setRoom] = useState<RoomInfo | null>(null);
  const [players, setPlayers] = useState<PlayerInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    let active = true;

    async function load() {
      const { data: r } = await supabase
        .from("rooms")
        .select("id, code, host_id, status, current_round_id")
        .eq("code", code.toUpperCase())
        .maybeSingle();
      if (!active) return;
      if (!r) {
        setError("Room tidak ditemukan");
        return;
      }
      setError(null);
      setRoom(r as RoomInfo);
      const { data: ps } = await supabase
        .from("players")
        .select("id, nickname, status, is_connected, poin_total, created_at")
        .eq("room_id", r.id)
        .order("created_at", { ascending: true });
      if (active) setPlayers((ps ?? []) as PlayerInfo[]);
    }
    void load();

    const ch = supabase
      .channel(`useRoom-${code}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "players" }, load)
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, [code]);

  return { room, players, error, hostId: room?.host_id ?? null };
}
