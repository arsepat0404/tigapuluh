import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { sendChat } from "@/lib/game.functions";
import { getOrCreateSecret } from "@/lib/player";
import { handleSessionError } from "@/lib/session";

export interface ChatMessage {
  id: string;
  created_at: string;
  pesan: string;
  nickname: string;
  player_id: string;
  room_id: string;
}

export function colorForSender(playerId: string, hostId: string | null): string {
  if (hostId && playerId === hostId) return "#d4af37"; // gold
  return "#60c8f0"; // cyan
}

export function useChat(roomId: string | null, me: { id: string; nickname: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const send = useServerFn(sendChat);

  useEffect(() => {
    if (!roomId) return;
    let active = true;
    async function load() {
      const { data } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("room_id", roomId as string)
        .order("created_at", { ascending: true })
        .limit(200);
      if (active) setMessages((data ?? []) as ChatMessage[]);
    }
    void load();
    const ch = supabase
      .channel(`useChat-${roomId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as ChatMessage]);
        },
      )
      .subscribe();
    return () => { active = false; supabase.removeChannel(ch); };
  }, [roomId]);

  const sendMessage = useCallback(
    async (text: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = text.trim();
      if (!roomId || !trimmed || !me.id) return { ok: false, error: "Tidak siap mengirim." };
      try {
        await send({
          data: {
            roomId,
            playerId: me.id,
            secret: getOrCreateSecret(),
            pesan: trimmed.slice(0, 300),
          },
        });
        return { ok: true };
      } catch (e) {
        if (handleSessionError(e)) return { ok: false, error: "Sesi tidak valid." };
        const msg = (e as Error)?.message || "Gagal mengirim pesan.";
        console.error("[chat.send]", e);
        return { ok: false, error: msg };
      }
    },
    [roomId, me.id, send],
  );

  return { messages, send: sendMessage };
}

