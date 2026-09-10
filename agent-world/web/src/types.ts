export type AgentStatus = "working" | "idle" | "error" | "done";

export interface AgentNode {
  id: string;
  parentID?: string;
  title?: string;
  directory?: string;
  status: AgentStatus;
  currentTool?: string;
  lastTool?: string;
  lastActivity: number;
}

export interface WorldEvent {
  name: "agent.spawned" | "agent.working" | "agent.idle" | "agent.error" | "tool.started" | "tool.finished";
  sessionID: string;
  parentID?: string;
  title?: string;
  tool?: string;
  error?: any;
  timestamp: number;
}

export interface ServerMessage {
  type: "init" | "world.event";
  sessions: AgentNode[];
  event?: WorldEvent;
}
