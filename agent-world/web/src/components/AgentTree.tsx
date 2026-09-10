import React from "react";
import type { AgentNode } from "../types";
import { Bot, Wrench, ChevronRight, CornerDownRight } from "lucide-react";

interface AgentTreeProps {
  sessions: AgentNode[];
}

const NodeItem: React.FC<{ node: AgentNode; allNodes: AgentNode[]; depth: number }> = ({ node, allNodes, depth }) => {
  const children = allNodes.filter((n) => n.parentID === node.id);
  const isChild = Boolean(node.parentID);

  return (
    <div style={{ marginLeft: depth > 0 ? "24px" : "0px", marginTop: "10px" }}>
      <div
        className="glass-panel"
        style={{
          padding: "12px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderLeft: isChild ? "3px solid var(--accent-cyan)" : "3px solid var(--primary)",
          background: node.status === "working" ? "rgba(6, 182, 212, 0.08)" : "var(--bg-card)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {isChild ? <CornerDownRight size={16} color="var(--accent-cyan)" /> : <Bot size={20} color="var(--primary)" />}
          
          <span className={`status-dot ${node.status}`} />

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontWeight: "600", fontSize: "0.95rem" }}>
                {node.title || node.id.slice(0, 10)}
              </span>
              {isChild && <span className="badge badge-subagent">subagent</span>}
            </div>

            <p style={{ fontSize: "0.75rem", color: "var(--text-dim)", fontFamily: "var(--font-mono)", marginTop: "2px" }}>
              ID: {node.id.slice(0, 12)}...
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {node.currentTool && (
            <span className="badge badge-tool">
              <Wrench size={12} /> {node.currentTool}
            </span>
          )}

          <span
            style={{
              fontSize: "0.75rem",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              fontWeight: "600",
              color:
                node.status === "working"
                  ? "var(--accent-cyan)"
                  : node.status === "done"
                  ? "var(--accent-emerald)"
                  : node.status === "error"
                  ? "var(--accent-rose)"
                  : "var(--text-dim)",
            }}
          >
            {node.status}
          </span>
        </div>
      </div>

      {children.map((child) => (
        <NodeItem key={child.id} node={child} allNodes={allNodes} depth={depth + 1} />
      ))}
    </div>
  );
};

export const AgentTree: React.FC<AgentTreeProps> = ({ sessions }) => {
  const rootNodes = sessions.filter((s) => !s.parentID);

  return (
    <div className="glass-panel" style={{ padding: "20px", flex: 1, minHeight: "400px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
        <h3 style={{ fontSize: "1rem", fontWeight: "600", display: "flex", alignItems: "center", gap: "8px" }}>
          <ChevronRight size={18} color="var(--primary)" /> Live Agent Tree
        </h3>
        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
          {sessions.length} node(s)
        </span>
      </div>

      {rootNodes.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 20px", color: "var(--text-dim)" }}>
          <Bot size={40} style={{ opacity: 0.3, marginBottom: "12px" }} />
          <p>No active OpenCode sessions detected yet.</p>
          <p style={{ fontSize: "0.8rem", marginTop: "4px" }}>
            Run <code style={{ color: "var(--accent-cyan)" }}>node observer/src/trigger.mjs</code> to simulate activity.
          </p>
        </div>
      ) : (
        rootNodes.map((root) => <NodeItem key={root.id} node={root} allNodes={sessions} depth={0} />)
      )}
    </div>
  );
};
