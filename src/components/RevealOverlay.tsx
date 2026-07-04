import { useEffect, useState } from "react";

interface Props {
  reason: "all_passed" | "deck_empty";
  onDone: () => void;
}

const STEPS = ["3", "2", "1", "BUKA!"] as const;

export function RevealOverlay({ reason, onDone }: Props) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (step >= STEPS.length) {
      const t = setTimeout(onDone, 250);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setStep((s) => s + 1), step === STEPS.length - 1 ? 700 : 800);
    return () => clearTimeout(t);
  }, [step, onDone]);

  const label = STEPS[step] ?? "";

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center"
      style={{ background: "rgba(0,0,0,0.85)" }}
      role="dialog"
      aria-live="assertive"
    >
      {reason === "deck_empty" && (
        <div
          className="banner-slide absolute top-6 left-1/2 -translate-x-1/2 rounded-full border px-4 py-2 text-xs font-extrabold"
          style={{ borderColor: "#d4af37", color: "#d4af37", background: "rgba(212,175,55,0.08)" }}
        >
          Deck habis — semua kartu dibuka!
        </div>
      )}
      <div
        key={step}
        className="countdown-pop font-black"
        style={{
          color: "#d4af37",
          fontSize: label === "BUKA!" ? "5rem" : "8rem",
          textShadow: "0 4px 24px rgba(212,175,55,0.4)",
          lineHeight: 1,
        }}
      >
        {label}
      </div>
    </div>
  );
}
