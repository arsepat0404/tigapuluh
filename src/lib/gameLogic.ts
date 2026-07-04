import type { Card } from "./cardUtils";
import { handTotal } from "./cardUtils";

export type Kondisi = "menang_murni" | "menang_biasa" | "kalah_biasa" | "kobong";

export interface HandResult {
  playerId: string;
  hand: Card[];
  total: number;
  kondisi: Kondisi;
  poin: number;
  rank: number; // 1 = top
}

/**
 * Score rules:
 *  - Menang murni: total === 30, OR (>=5 cards AND total < 20)  → +5
 *  - Menang biasa: total <= 30, highest total among non-kobong  → +2
 *  - Kalah biasa : total <= 30, lower total                     →  0
 *  - Kobong      : total > 30                                   → −1
 */
export function isMurni(hand: Card[]): boolean {
  const total = handTotal(hand);
  if (total === 30) return true;
  if (hand.length >= 5 && total < 20) return true;
  return false;
}

export function scoreRound(
  hands: Array<{ playerId: string; hand: Card[] }>,
): HandResult[] {
  const enriched = hands.map((h) => {
    const total = handTotal(h.hand);
    const kobong = total > 30;
    const murni = !kobong && isMurni(h.hand);
    return { ...h, total, kobong, murni };
  });

  // Determine winners among non-kobong, non-murni (murni handled separately).
  const alive = enriched.filter((e) => !e.kobong && !e.murni);
  let maxTotal = -Infinity;
  for (const e of alive) if (e.total > maxTotal) maxTotal = e.total;
  const topCount = alive.filter((e) => e.total === maxTotal).length;
  // Tie share: split +2 evenly among co-winners, rounded down.
  const tieShare = topCount > 0 ? Math.floor(2 / topCount) : 0;

  const results: HandResult[] = enriched.map((e) => {
    let kondisi: Kondisi;
    let poin = 0;
    if (e.kobong) {
      kondisi = "kobong";
      poin = -1;
    } else if (e.murni) {
      kondisi = "menang_murni";
      poin = 5;
    } else if (e.total === maxTotal && alive.length > 0) {
      kondisi = "menang_biasa";
      poin = tieShare;
    } else {
      kondisi = "kalah_biasa";
      poin = 0;
    }
    return {
      playerId: e.playerId,
      hand: e.hand,
      total: e.total,
      kondisi,
      poin,
      rank: 0,
    };
  });

  // Ranking: murni first (by total desc), then menang_biasa, then kalah_biasa (total desc), then kobong (total asc — less over 30 is "less bad").
  const order = (r: HandResult): number => {
    switch (r.kondisi) {
      case "menang_murni":
        return 0;
      case "menang_biasa":
        return 1;
      case "kalah_biasa":
        return 2;
      case "kobong":
        return 3;
    }
  };
  results.sort((a, b) => {
    const o = order(a) - order(b);
    if (o !== 0) return o;
    if (a.kondisi === "kobong") return a.total - b.total;
    return b.total - a.total;
  });
  results.forEach((r, i) => (r.rank = i + 1));
  return results;
}

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no confusing 0/O/1/I
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}
