import React from "react";
import type { AgentNode } from "../types";
import { Users, Activity, CheckCircle, AlertCircle } from "lucide-react";

interface StatsCardsProps {
  sessions: AgentNode[];
}

export const StatsCards: React.FC<StatsCardsProps> = ({ sessions }) => {
  const total = sessions.length;
  const working = sessions.filter((s) => s.status === "working").length;
  const done = sessions.filter((s) => s.status === "done").length;
  const error = sessions.filter((s) => s.status === "error").length;

  const cardStyle = {
    padding: "16px 20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flex: 1,
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "24px" }}>
      <div className="glass-panel" style={cardStyle}>
        <div>
          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Total Agents</p>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "700", marginTop: "4px" }}>{total}</h2>
        </div>
        <Users size={24} color="var(--primary)" />
      </div>

      <div className="glass-panel" style={cardStyle}>
        <div>
          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Working Now</p>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "700", marginTop: "4px", color: "var(--accent-cyan)" }}>{working}</h2>
        </div>
        <Activity size={24} color="var(--accent-cyan)" />
      </div>

      <div className="glass-panel" style={cardStyle}>
        <div>
          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Completed Tasks</p>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "700", marginTop: "4px", color: "var(--accent-emerald)" }}>{done}</h2>
        </div>
        <CheckCircle size={24} color="var(--accent-emerald)" />
      </div>

      <div className="glass-panel" style={cardStyle}>
        <div>
          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Errors</p>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "700", marginTop: "4px", color: "var(--accent-rose)" }}>{error}</h2>
        </div>
        <AlertCircle size={24} color="var(--accent-rose)" />
      </div>
    </div>
  );
};
