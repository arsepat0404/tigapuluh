import { describe, it, expect } from "vitest";
import { cardValue, type Card, type Rank, type Suit } from "./cardUtils";
import { scoreRound, isMurni } from "./gameLogic";

const c = (rank: Rank, suit: Suit = "S"): Card => ({ rank, suit });

describe("cardValue", () => {
  it("A = 1", () => expect(cardValue(c("A"))).toBe(1));
  it("J/Q/K = 10", () => {
    expect(cardValue(c("J"))).toBe(10);
    expect(cardValue(c("Q"))).toBe(10);
    expect(cardValue(c("K"))).toBe(10);
  });
  it("number cards = face value", () => {
    for (const r of ["2", "3", "4", "5", "6", "7", "8", "9", "10"] as Rank[]) {
      expect(cardValue(c(r))).toBe(parseInt(r, 10));
    }
  });
});

describe("scoreRound", () => {
  it("total tepat 30 → menang_murni +5", () => {
    const hand = [c("K"), c("K"), c("10")]; // 30
    expect(isMurni(hand)).toBe(true);
    const r = scoreRound([
      { playerId: "a", hand },
      { playerId: "b", hand: [c("5"), c("5")] },
    ]);
    const a = r.find((x) => x.playerId === "a")!;
    expect(a.kondisi).toBe("menang_murni");
    expect(a.poin).toBe(5);
  });

  it("5 kartu total 18 (<20) → menang_murni +5", () => {
    const hand = [c("2"), c("3"), c("4"), c("4"), c("5")]; // 18, 5 kartu
    const r = scoreRound([
      { playerId: "a", hand },
      { playerId: "b", hand: [c("K"), c("9")] }, // 19
    ]);
    const a = r.find((x) => x.playerId === "a")!;
    expect(a.kondisi).toBe("menang_murni");
    expect(a.poin).toBe(5);
  });

  it("total 27 tertinggi → menang_biasa +2", () => {
    const r = scoreRound([
      { playerId: "a", hand: [c("K"), c("K"), c("7")] }, // 27
      { playerId: "b", hand: [c("K"), c("9")] }, // 19
    ]);
    const a = r.find((x) => x.playerId === "a")!;
    expect(a.kondisi).toBe("menang_biasa");
    expect(a.poin).toBe(2);
  });

  it("total 19 bukan tertinggi → kalah_biasa 0", () => {
    const r = scoreRound([
      { playerId: "a", hand: [c("K"), c("K"), c("7")] }, // 27
      { playerId: "b", hand: [c("K"), c("9")] }, // 19
    ]);
    const b = r.find((x) => x.playerId === "b")!;
    expect(b.kondisi).toBe("kalah_biasa");
    expect(b.poin).toBe(0);
  });

  it("total 33 → kobong -1", () => {
    const r = scoreRound([
      { playerId: "a", hand: [c("K"), c("K"), c("K"), c("3")] }, // 33
      { playerId: "b", hand: [c("5"), c("5")] },
    ]);
    const a = r.find((x) => x.playerId === "a")!;
    expect(a.kondisi).toBe("kobong");
    expect(a.poin).toBe(-1);
  });

  it("seri total tertinggi → poin dibagi rata, floor", () => {
    const r = scoreRound([
      { playerId: "a", hand: [c("K"), c("K"), c("7")] }, // 27
      { playerId: "b", hand: [c("K"), c("K"), c("7", "H")] }, // 27
      { playerId: "c", hand: [c("5"), c("5")] },
    ]);
    const a = r.find((x) => x.playerId === "a")!;
    const b = r.find((x) => x.playerId === "b")!;
    expect(a.kondisi).toBe("menang_biasa");
    expect(b.kondisi).toBe("menang_biasa");
    // floor(2/2) = 1 each
    expect(a.poin).toBe(1);
    expect(b.poin).toBe(1);
  });
});
