interface Props {
  size?: "sm" | "md" | "lg";
  offsetIndex?: number;
}

const sizeMap = {
  sm: { w: 36, h: 52 },
  md: { w: 44, h: 62 },
  lg: { w: 54, h: 76 },
};

export function CardBack({ size = "md", offsetIndex = 0 }: Props) {
  const s = sizeMap[size];
  return (
    <div
      className="relative overflow-hidden rounded-md border"
      style={{
        width: s.w,
        height: s.h,
        background: "linear-gradient(135deg, #141828 0%, #161b2e 100%)",
        borderColor: "#252d4a",
        boxShadow: offsetIndex
          ? `${-offsetIndex * 2}px ${-offsetIndex * 2}px 0 0 #141828, ${-offsetIndex * 2}px ${-offsetIndex * 2}px 0 1px #252d4a`
          : undefined,
        flexShrink: 0,
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${s.w} ${s.h}`}
        style={{ position: "absolute", inset: 0 }}
      >
        <text
          x={s.w / 2}
          y={s.h / 2}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#2a3560"
          fontFamily="Inter, system-ui, sans-serif"
          fontWeight="900"
          fontSize={Math.max(7, s.w * 0.18)}
          transform={`rotate(-35 ${s.w / 2} ${s.h / 2})`}
          style={{ letterSpacing: "0.15em" }}
        >
          ARSEPAT
        </text>
      </svg>
    </div>
  );
}
