"use client";

import { useEffect, useState } from "react";

export function useHouseholdStream(enabled: boolean, onEvent: () => void) {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setConnected(false);
      return;
    }

    const source = new EventSource("/api/v1/stream");

    source.onopen = () => {
      setConnected(true);
    };

    source.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data) as { type?: string };
        if (parsed.type === "connected") {
          setConnected(true);
        } else if (parsed.type) {
          onEvent();
        }
      } catch {
        // Ignore malformed keepalive frames
      }
    };

    source.onerror = () => {
      setConnected(false);
    };

    return () => {
      source.close();
      setConnected(false);
    };
  }, [enabled, onEvent]);

  return connected;
}
