import React from "react";
import type { WorldEvent } from "../types";
import { Terminal, Zap, Play, CheckCircle2, AlertOctagon } from "lucide-react";

interface ActivityFeedProps {
  events: WorldEvent[];
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ events }) => {
  const getEventIcon = (name: WorldEvent["name"]) => {
    switch (name) {
      case "agent.spawned":
        return <Zap size={14} color="var(--accent-cyan)" />;
      case "tool.started":
        return <Play size={14} color="var(--primary)" />;
      case "tool.finished":
      case "agent.idle":
        return <CheckCircle2 size={14} color="var(--accent-emerald)" />;
      case "agent.error":
        return <AlertOctagon size={14} color="var(--accent-rose)" />;
      default:
        return <Terminal size={14} color="var(--text-muted)" />;
    }
  };

  return (
    <div className="glass-panel" style={{ padding: "20px", width: "360px", minWidth: "320px", display: "flex", flexDirection: "column" }}>
      <h3 style={{ fontSize: "1rem", fontWeight: "600", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
        <Terminal size={18} color="var(--accent-cyan)" /> World Event Stream
      </h3>

      <div style={{ flex: 1, overflowY: "auto", maxHeight: "500px", display: "flex", flexDirection: "column", gap: "10px", paddingRight: "4px" }}>
        {events.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 10px", color: "var(--text-dim)", fontSize: "0.85rem" }}>
            Waiting for live events...
          </div>
        ) : (
          events.map((ev, index) => (
            <div
              key={index}
              style={{
                background: "rgba(255, 255, 255, 0.03)",
                border: "1px solid var(--border-color)",
                borderRadius: "8px",
                padding: "10px 12px",
                fontSize: "0.8rem",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "600", fontFamily: "var(--font-mono)", color: "var(--text-main)" }}>
                  {getEventIcon(ev.name)} {ev.name}
                </span>
                <span style={{ fontSize: "0.7rem", color: "var(--text-dim)", fontFamily: "var(--font-mono)" }}>
                  {new Date(ev.timestamp).toLocaleTimeString()}
                </span>
              </div>

              <div style={{ color: "var(--text-muted)", fontSize: "0.75rem", fontFamily: "var(--font-mono)" }}>
                Session: {ev.sessionID.slice(0, 8)}
                {ev.tool && <span style={{ color: "var(--accent-cyan)", marginLeft: "8px" }}>[{ev.tool}]</span>}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
