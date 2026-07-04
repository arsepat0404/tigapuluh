import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getMyHand, getRevealedHands } from "@/lib/game.functions";
import { getOrCreateSecret } from "@/lib/player";
import { handleSessionError } from "@/lib/session";
import type { Card } from "@/lib/cardUtils";

export interface RoundInfo {
  id: string;
  ronde_ke: number;
  status: string;
  turn_order: string[];
  current_turn_index: number;
  turn_deadline: string | null;
}
export interface OpponentHand {
  player_id: string;
  card_count: number;
  has_passed: boolean;
  total_nilai: number;
  kondisi: string | null;
  poin_ronde: number;
}
export interface RevealedHand {
  player_id: string;
  kartu: Card[];
  total_nilai: number;
  kondisi: string | null;
  poin_ronde: number;
}
export type RevealReason = "all_passed" | "deck_empty";

export function useGame(roundId: string | null, myPlayerId: string) {
  const [round, setRound] = useState<RoundInfo | null>(null);
  const [hands, setHands] = useState<OpponentHand[]>([]);
  const [myCards, setMyCards] = useState<Card[]>([]);
  const [myPassed, setMyPassed] = useState(false);
  const [revealed, setRevealed] = useState<RevealedHand[] | null>(null);
  const [revealReason, setRevealReason] = useState<RevealReason | null>(null);

  const fetchMine = useServerFn(getMyHand);
  const fetchReveal = useServerFn(getRevealedHands);

  const refresh = useCallback(async () => {
    if (!roundId) return;
    const { data: r } = await supabase
      .from("game_rounds")
      .select("id, ronde_ke, status, turn_order, current_turn_index, turn_deadline")
      .eq("id", roundId)
      .maybeSingle();
    setRound((r as unknown as RoundInfo) ?? null);

    const { data: hs } = await supabase
      .from("player_hands")
      .select("player_id, card_count, has_passed, total_nilai, kondisi, poin_ronde")
      .eq("round_id", roundId);
    setHands((hs ?? []) as OpponentHand[]);

    if (myPlayerId) {
      try {
        const mine = await fetchMine({ data: { roundId, playerId: myPlayerId, secret: getOrCreateSecret() } });
        setMyCards(mine.kartu);
        setMyPassed(mine.has_passed);
      } catch (e) {
        if (handleSessionError(e)) return;
        console.error("[useGame.fetchMine]", e);
      }
    }


    if (r && (r as { status: string }).status === "finished") {
      const rev = await fetchReveal({ data: { roundId } });
      setRevealed(rev.hands as RevealedHand[]);
      setRevealReason(rev.reveal_reason as RevealReason);
    } else {
      setRevealed(null);
      setRevealReason(null);
    }
  }, [roundId, myPlayerId, fetchMine, fetchReveal]);

  useEffect(() => {
    if (!roundId) return;
    void refresh();
    const ch = supabase
      .channel(`useGame-${roundId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "game_rounds", filter: `id=eq.${roundId}` }, () => void refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "player_hands", filter: `round_id=eq.${roundId}` }, () => void refresh())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [roundId, refresh]);

  const currentPlayerId = round ? round.turn_order[round.current_turn_index] : null;
  const isMyTurn = currentPlayerId === myPlayerId && round?.status === "playing";
  const isRevealed = round?.status === "finished";

  return { round, hands, myCards, myPassed, revealed, revealReason, currentPlayerId, isMyTurn, isRevealed, refresh };
}
