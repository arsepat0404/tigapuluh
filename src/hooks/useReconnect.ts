import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ConnectionStatus = "connected" | "disconnected" | "reconnecting";

export function useReconnect(graceSeconds = 60) {
  const [status, setStatus] = useState<ConnectionStatus>("connected");
  const [remaining, setRemaining] = useState<number>(graceSeconds);
  const [justReconnected, setJustReconnected] = useState(false);
  const wasDown = useRef(false);

  useEffect(() => {
    const ch = supabase.channel("reconnect-probe");
    ch.subscribe((s) => {
      if (s === "SUBSCRIBED") {
        setStatus((prev) => {
          if (prev !== "connected" && wasDown.current) {
            setJustReconnected(true);
            wasDown.current = false;
          }
          return "connected";
        });
        setRemaining(graceSeconds);
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") {
        setStatus((prev) => {
          if (prev === "connected") { wasDown.current = true; return "reconnecting"; }
          return prev;
        });
      }
    });

    const onOnline = () => { wasDown.current = true; setStatus("reconnecting"); };
    const onOffline = () => { wasDown.current = true; setStatus("disconnected"); };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      wasDown.current = true;
      setStatus("disconnected");
    }

    return () => {
      supabase.removeChannel(ch);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [graceSeconds]);

  useEffect(() => {
    if (status === "connected") { setRemaining(graceSeconds); return; }
    const t = setInterval(() => setRemaining((r) => (r > 0 ? r - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [status, graceSeconds]);

  useEffect(() => {
    if (!justReconnected) return;
    const t = setTimeout(() => setJustReconnected(false), 2000);
    return () => clearTimeout(t);
  }, [justReconnected]);

  return { status, remaining, justReconnected };
}
