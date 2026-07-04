import { useEffect, useRef, useState } from "react";
import { useChat, colorForSender } from "@/hooks/useChat";

const EMOJI = ["🃏", "🔥", "💀", "😤", "😂", "🤔", "👀", "🎉", "😭", "🙏", "⚡", "🎴"];

export function ChatPanel({
  roomId,
  hostId,
  me,
}: {
  roomId: string | null;
  hostId: string | null;
  me: { id: string; nickname: string };
}) {
  const { messages, send } = useChat(roomId, me);
  const [text, setText] = useState("");
  const [sendErr, setSendErr] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages.length]);

  useEffect(() => {
    if (!sendErr) return;
    const t = setTimeout(() => setSendErr(null), 3000);
    return () => clearTimeout(t);
  }, [sendErr]);

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!text.trim()) return;
    const t = text;
    setText("");
    const res = await send(t);
    if (!res.ok && res.error) setSendErr(res.error);
  }

  async function sendEmoji(emoji: string) {
    const res = await send(emoji);
    if (!res.ok && res.error) setSendErr(res.error);
  }


  return (
    <section className="surface-card flex flex-col gap-2" aria-label="Chat room">
      <div className="flex items-center justify-between">
        <h3 className="font-extrabold">💬 Chat</h3>
        <span className="text-[10px] text-muted-foreground">
          Tidak disimpan permanen
        </span>
      </div>

      <div
        ref={scrollRef}
        className="h-48 overflow-y-auto rounded-md bg-[var(--color-background-2)] px-2 py-2 text-sm"
      >
        {messages.length === 0 ? (
          <p className="text-xs text-muted-foreground">Belum ada pesan. Sapa dulu yuk!</p>
        ) : (
          <ul className="space-y-1">
            {messages.map((m) => (
              <li key={m.id} className="break-words">
                <span className="font-bold" style={{ color: colorForSender(m.player_id, hostId) }}>
                  {m.nickname}
                </span>
                <span className="mx-1 text-muted-foreground">·</span>
                <span>{m.pesan}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap gap-1">
        {EMOJI.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => void sendEmoji(e)}
            className="rounded border border-[var(--color-border-2)] px-2 py-1 text-base hover:bg-[var(--color-background-2)]"
            aria-label={`Kirim ${e}`}
          >

            {e}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          placeholder="Tulis pesan..."
          className="text-input flex-1"
        />
        <button
          type="submit"
          className="rounded-md px-4 font-extrabold"
          style={{ background: "#d4af37", color: "#111" }}
        >
          Kirim
        </button>
      </form>
      {sendErr && (
        <p role="alert" className="text-xs text-destructive">
          {sendErr}
        </p>
      )}
    </section>
  );
}

