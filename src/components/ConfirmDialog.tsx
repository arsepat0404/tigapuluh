import { useEffect } from "react";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Ya",
  cancelLabel = "Batal",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        className="surface-card w-full max-w-sm"
        onClick={(e) => e.stopPropagation()}
        style={{ borderColor: "#d4af37" }}
      >
        <h3 className="text-base font-extrabold">{title}</h3>
        {message && <p className="mt-2 text-sm text-muted-foreground">{message}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={onCancel} className="btn-outline-cyan">
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className="rounded-md px-4 py-2 font-extrabold"
            style={{ background: "#d4af37", color: "#111" }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
