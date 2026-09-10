import { useEffect, useState, useRef, useCallback } from "react";
import type { AgentNode, WorldEvent, ServerMessage } from "../types";

export function useWorldEvents(url = "ws://localhost:41097") {
  const [connected, setConnected] = useState(false);
  const [sessions, setSessions] = useState<AgentNode[]>([]);
  const [events, setEvents] = useState<WorldEvent[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  const connect = useCallback(() => {
    try {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
      };

      ws.onmessage = (msg) => {
        try {
          const data: ServerMessage = JSON.parse(msg.data);
          if (data.type === "init" || data.type === "world.event") {
            if (data.sessions) {
              setSessions(data.sessions);
            }
            if (data.event) {
              setEvents((prev) => [data.event!, ...prev].slice(0, 100));
            }
          }
        } catch (e) {
          console.error("Failed to parse WebSocket message:", e);
        }
      };

      ws.onclose = () => {
        setConnected(false);
        // Auto reconnect in 2 seconds
        setTimeout(() => {
          connect();
        }, 2000);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      setConnected(false);
    }
  }, [url]);

  useEffect(() => {
    connect();
    return () => {
      wsRef.current?.close();
    };
  }, [connect]);

  return { connected, sessions, events };
}
