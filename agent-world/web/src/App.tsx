import { useState } from "react";
import { useWorldEvents } from "./hooks/useWorldEvents";
import { Header } from "./components/Header";
import { StatsCards } from "./components/StatsCards";
import { WorldCanvas } from "./components/WorldCanvas";
import { AgentTree } from "./components/AgentTree";
import { ActivityFeed } from "./components/ActivityFeed";
import { Gamepad2, ListFilter } from "lucide-react";

export function App() {
  const { connected, sessions, events } = useWorldEvents();
  const [activeTab, setActiveTab] = useState<"world" | "tree">("world");
  const activeCount = sessions.filter((s) => s.status === "working").length;

  return (
    <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "24px" }}>
      <Header connected={connected} activeAgentsCount={activeCount} />
      <StatsCards sessions={sessions} />

      {/* Mode Selector Tabs */}
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
        <button
          onClick={() => setActiveTab("world")}
          className="glass-panel"
          style={{
            padding: "10px 18px",
            border: activeTab === "world" ? "1px solid var(--primary)" : "1px solid var(--border-color)",
            background: activeTab === "world" ? "rgba(99, 102, 241, 0.2)" : "var(--bg-card)",
            color: activeTab === "world" ? "#ffffff" : "var(--text-muted)",
            fontWeight: "600",
            cursor: "pointer",
            borderRadius: "10px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Gamepad2 size={18} color={activeTab === "world" ? "var(--primary)" : "var(--text-muted)"} />
          2D Construction World
        </button>

        <button
          onClick={() => setActiveTab("tree")}
          className="glass-panel"
          style={{
            padding: "10px 18px",
            border: activeTab === "tree" ? "1px solid var(--accent-cyan)" : "1px solid var(--border-color)",
            background: activeTab === "tree" ? "rgba(6, 182, 212, 0.2)" : "var(--bg-card)",
            color: activeTab === "tree" ? "#ffffff" : "var(--text-muted)",
            fontWeight: "600",
            cursor: "pointer",
            borderRadius: "10px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <ListFilter size={18} color={activeTab === "tree" ? "var(--accent-cyan)" : "var(--text-muted)"} />
          Agent Hierarchy Tree
        </button>
      </div>

      {activeTab === "world" ? (
        <>
          <WorldCanvas sessions={sessions} />
          <div style={{ display: "flex", gap: "24px", flexWrap: "wrap" }}>
            <AgentTree sessions={sessions} />
            <ActivityFeed events={events} />
          </div>
        </>
      ) : (
        <div style={{ display: "flex", gap: "24px", flexWrap: "wrap" }}>
          <AgentTree sessions={sessions} />
          <ActivityFeed events={events} />
        </div>
      )}
    </div>
  );
}

export default App;
