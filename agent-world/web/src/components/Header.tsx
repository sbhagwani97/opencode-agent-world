import React from "react";
import { Bot, Wifi, WifiOff, Cpu } from "lucide-react";

interface HeaderProps {
  connected: boolean;
  activeAgentsCount: number;
}

export const Header: React.FC<HeaderProps> = ({ connected, activeAgentsCount }) => {
  return (
    <header className="glass-panel" style={{ padding: "16px 24px", marginBottom: "24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <div style={{ background: "linear-gradient(135deg, #6366f1, #06b6d4)", padding: "10px", borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Bot size={24} color="#fff" />
        </div>
        <div>
          <h1 style={{ fontSize: "1.25rem", fontWeight: "700", letterSpacing: "-0.02em" }}>Agent World</h1>
          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "2px" }}>
            OpenCode Real-Time Event Observer
          </p>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.85rem", background: "rgba(255, 255, 255, 0.05)", padding: "6px 12px", borderRadius: "20px", border: "1px solid var(--border-color)" }}>
          <Cpu size={14} color="var(--primary)" />
          <span style={{ color: "var(--text-muted)" }}>Active:</span>
          <strong style={{ color: "var(--text-main)" }}>{activeAgentsCount}</strong>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.85rem", padding: "6px 14px", borderRadius: "20px", background: connected ? "rgba(16, 185, 129, 0.1)" : "rgba(244, 63, 94, 0.1)", border: connected ? "1px solid rgba(16, 185, 129, 0.3)" : "1px solid rgba(244, 63, 94, 0.3)" }}>
          {connected ? (
            <>
              <Wifi size={14} color="var(--accent-emerald)" />
              <span style={{ color: "var(--accent-emerald)", fontWeight: "500" }}>Live Connected (ws://41097)</span>
            </>
          ) : (
            <>
              <WifiOff size={14} color="var(--accent-rose)" />
              <span style={{ color: "var(--accent-rose)", fontWeight: "500" }}>Disconnected</span>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
