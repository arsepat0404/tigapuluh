import { SUIT_SYMBOL, isRedSuit, type Card } from "@/lib/cardUtils";

interface Props {
  card: Card;
  size?: "sm" | "md" | "lg";
  flipIn?: boolean;
}

const sizeMap = {
  sm: { w: 36, h: 52, rank: 14, suit: 12 },
  md: { w: 44, h: 62, rank: 16, suit: 14 },
  lg: { w: 54, h: 76, rank: 20, suit: 18 },
};

export function CardFace({ card, size = "md", flipIn = false }: Props) {
  const s = sizeMap[size];
  const red = isRedSuit(card.suit);
  const color = red ? "#ef4444" : "#0a0a0a";
  return (
    <div
      className={`relative flex flex-col items-center justify-between rounded-md border bg-white shadow-sm${flipIn ? " card-flip" : ""}`}
      style={{
        width: s.w,
        height: s.h,
        borderColor: "#d4d4d4",
        padding: "4px 5px",
        color,
        flexShrink: 0,
      }}
    >
      <div className="self-start font-extrabold leading-none" style={{ fontSize: s.rank }}>
        {card.rank}
      </div>
      <div className="font-bold leading-none" style={{ fontSize: s.suit * 1.6 }}>
        {SUIT_SYMBOL[card.suit]}
      </div>
      <div
        className="self-end font-extrabold leading-none"
        style={{ fontSize: s.rank, transform: "rotate(180deg)" }}
      >
        {card.rank}
      </div>
    </div>
  );
}
