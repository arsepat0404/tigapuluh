import { useState } from "react";

// Small header bar shown in a room page: quick "copy code" and "share link"
// actions so the host can invite friends without leaving the screen.
// Uses the Web Share API when available and falls back to clipboard.
export function ShareRoomBar({ code }: { code: string }) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const joinUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/lobby?join=${encodeURIComponent(code)}`
      : `/lobby?join=${encodeURIComponent(code)}`;

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1500);
    } catch {
      // ignore
    }
  }

  async function shareLink() {
    const shareData = {
      title: "Ayo main 30 (Tiga Puluhan)!",
      text: `Gabung room ${code} yuk 👉`,
      url: joinUrl,
    };
    try {
      if (typeof navigator !== "undefined" && "share" in navigator) {
        await (navigator as Navigator & { share: (d: ShareData) => Promise<void> }).share(shareData);
        return;
      }
    } catch {
      // user cancelled or share failed — fall back to clipboard
    }
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1500);
    } catch {
      // ignore
    }
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={copyCode}
        className="flex-1 rounded-md border border-[var(--color-border-2)] bg-[var(--color-background-2)] px-3 py-2 text-sm font-bold hover:bg-[var(--color-background-3)]"
      >
        {copiedCode ? "✓ Kode disalin" : "📋 Copy kode"}
      </button>
      <button
        type="button"
        onClick={shareLink}
        className="flex-1 rounded-md border border-[var(--color-border-2)] bg-[var(--color-background-2)] px-3 py-2 text-sm font-bold hover:bg-[var(--color-background-3)]"
      >
        {copiedLink ? "✓ Link disalin" : "🔗 Share link"}
      </button>
    </div>
  );
}
