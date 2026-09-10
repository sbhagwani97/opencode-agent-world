import { WebSocketServer } from "ws";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import os from "node:os";

// Agent World — Observer & WebSocket Server
// Connects to a headless OpenCode server's SSE stream AND polls local SQLite database
// (opencode.db) to reconstruct real-time agent hierarchy & stream World Events over WebSockets.

const SERVER = process.env.OPENCODE_URL ?? "http://127.0.0.1:4096";
const WS_PORT = Number(process.env.WS_PORT ?? 41097);

// ---------------------------------------------------------------- WebSocket Server

const wss = new WebSocketServer({ port: WS_PORT });
console.log(`[observer] WebSocket server listening on ws://localhost:${WS_PORT}`);

wss.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`[observer] Error: Port ${WS_PORT} is already in use by an old process.`);
    console.error(`[observer] Please terminate existing background node processes or re-run .\\run.ps1`);
    process.exit(1);
  }
});

wss.on("connection", (ws) => {
  log(`[ws] Client connected (${wss.clients.size} total)`);
  // Send full tree snapshot upon initial connection
  ws.send(JSON.stringify({ type: "init", sessions: [...sessions.values()] }));
  ws.on("close", () => {
    log(`[ws] Client disconnected (${wss.clients.size} remaining)`);
  });
});

function broadcast(normalizedEvent) {
  const payload = JSON.stringify({
    type: "world.event",
    event: normalizedEvent,
    sessions: [...sessions.values()],
  });
  for (const client of wss.clients) {
    if (client.readyState === 1) { // OPEN
      client.send(payload);
    }
  }
}

// ---------------------------------------------------------------- agent tree

const sessions = new Map(); // sessionId -> AgentNode

function getNode(id) {
  let node = sessions.get(id);
  if (!node) {
    node = {
      id,
      parentID: undefined,
      title: "",
      directory: "",
      status: "idle", // working | idle | error | done
      currentTool: undefined,
      lastTool: undefined,
      lastActivity: Date.now(),
    };
    sessions.set(id, node);
  }
  return node;
}

function isChild(node) {
  return Boolean(node.parentID);
}

function renderTree() {
  const roots = [...sessions.values()].filter((n) => !n.parentID);
  const lines = [];
  for (const root of roots) {
    drawNode(root, 0, lines);
  }
  return lines;
}

function drawNode(node, depth, lines) {
  const icon =
    node.status === "working" ? "⚙" : node.status === "error" ? "✖" : node.status === "done" ? "✔" : "·";
  const tool = node.currentTool ? ` [${node.currentTool}]` : "";
  const label = node.title || node.id.slice(0, 8);
  const kind = isChild(node) ? " (subagent)" : "";
  lines.push(`${"  ".repeat(depth)}${icon} ${label}${kind}${tool}`);
  for (const child of [...sessions.values()].filter((n) => n.parentID === node.id)) {
    drawNode(child, depth + 1, lines);
  }
}

function printTree() {
  process.stdout.write("\x1Bc"); // clear
  const lines = renderTree();
  console.log(`agent world — observer (${SERVER}) | WS port ${WS_PORT}  ${new Date().toLocaleTimeString()}`);
  console.log("=".repeat(60));
  if (lines.length === 0) console.log("(no sessions observed yet)");
  for (const line of lines) console.log(line);
  console.log("=".repeat(60));
  for (const entry of logBuffer.slice(-8)) console.log(entry);
}

// --------------------------------------------------------------- event logic

function onEvent(event) {
  const { type, properties } = event;
  const info = properties?.info;
  let normalizedEvent = null;

  switch (type) {
    case "session.created": {
      const id = info?.id || properties?.sessionID;
      if (!id) break;
      const node = getNode(id);
      node.parentID = info?.parentID;
      node.title = info?.title ?? node.title;
      node.directory = info?.directory || properties?.directory || node.directory;
      node.status = "working";
      log(`session.created  ${node.title || node.id}${node.parentID ? ` (parent ${node.parentID.slice(0, 8)})` : ""}`);
      normalizedEvent = {
        name: "agent.spawned",
        sessionID: node.id,
        parentID: node.parentID,
        title: node.title,
        timestamp: Date.now(),
      };
      break;
    }
    case "session.updated": {
      const id = info?.id || properties?.sessionID;
      if (!id) break;
      const node = getNode(id);
      node.parentID = info?.parentID ?? node.parentID;
      node.title = info?.title ?? node.title;
      node.directory = info?.directory || properties?.directory || node.directory;
      break;
    }
    case "session.status": {
      const id = properties?.sessionID || info?.id;
      if (!id) break;
      const node = getNode(id);
      node.status = properties.status?.type === "busy" ? "working" : node.status;
      normalizedEvent = {
        name: "agent.working",
        sessionID: node.id,
        timestamp: Date.now(),
      };
      break;
    }
    case "session.idle": {
      const id = properties?.sessionID || info?.id;
      if (!id) break;
      const node = getNode(id);
      node.status = "done";
      node.currentTool = undefined;
      log(`session.idle     ${node.title || node.id.slice(0, 8)} → finished`);
      normalizedEvent = {
        name: "agent.idle",
        sessionID: node.id,
        timestamp: Date.now(),
      };
      break;
    }
    case "session.error": {
      const id = info?.sessionID ?? properties?.sessionID ?? info?.id;
      if (!id) break;
      const node = getNode(id);
      node.status = "error";
      log(`session.error    ${node.id.slice(0, 8)}: ${JSON.stringify(properties.error).slice(0, 120)}`);
      normalizedEvent = {
        name: "agent.error",
        sessionID: node.id,
        error: properties.error,
        timestamp: Date.now(),
      };
      break;
    }
    case "session.deleted": {
      const id = info?.id || properties?.sessionID;
      if (id) sessions.delete(id);
      break;
    }
    case "message.updated": {
      const id = info?.sessionID || properties?.sessionID;
      if (!id) break;
      const node = getNode(id);
      if (info?.role === "assistant") {
        if (info.time?.completed) {
          node.status = "done";
          node.currentTool = undefined;
          log(`session.completed ${node.title || node.id.slice(0, 8)} → finished`);
          normalizedEvent = {
            name: "agent.idle",
            sessionID: node.id,
            timestamp: Date.now(),
          };
        } else {
          node.status = "working";
          normalizedEvent = {
            name: "agent.working",
            sessionID: node.id,
            timestamp: Date.now(),
          };
        }
      }
      break;
    }
    case "message.part.updated": {
      const part = properties.part;
      if (!part || part.type === "step-start" || part.type === "step-finish") break;
      const id = part.sessionID || properties?.sessionID || info?.sessionID;
      if (!id) break;
      const node = getNode(id);
      node.lastActivity = Date.now();
      node.status = "working";
      if (part.type === "tool") {
        if (part.tool) node.lastTool = part.tool;
        if (part.state?.status === "running") {
          node.currentTool = part.tool;
          log(`tool.started     ${part.tool}  (${node.title || node.id.slice(0, 8)})`);
          if (part.tool === "task") log(`  ↳ spawning subagent via task tool`);
          normalizedEvent = {
            name: "tool.started",
            sessionID: node.id,
            tool: part.tool,
            timestamp: Date.now(),
          };
        } else if (part.state?.status === "completed") {
          log(`tool.finished    ${part.tool}  (${node.title || node.id.slice(0, 8)})`);
          node.currentTool = undefined;
          normalizedEvent = {
            name: "tool.finished",
            sessionID: node.id,
            tool: part.tool,
            timestamp: Date.now(),
          };
        }
      }
      break;
    }
    default:
      return; // uninteresting event types stay silent
  }

  if (normalizedEvent) {
    broadcast(normalizedEvent);
  }
  printTree();
}

const logBuffer = [];
function log(line) {
  logBuffer.push(`${new Date().toLocaleTimeString()}  ${line}`);
  if (logBuffer.length > 100) logBuffer.shift();
}

// ------------------------------------------------------------------ SSE wire

function connectSSE(baseUrl, onData) {
  const abort = new AbortController();
  let buffer = "";
  const candidatePorts = [4096, 41096, 4097];
  let currentPortIdx = 0;

  (async () => {
    while (!abort.signal.aborted) {
      let targetUrl = baseUrl;
      if (!process.env.OPENCODE_URL && currentPortIdx < candidatePorts.length) {
        targetUrl = `http://127.0.0.1:${candidatePorts[currentPortIdx]}`;
      }

      try {
        const res = await fetch(`${targetUrl}/event`, { signal: abort.signal, headers: { accept: "text/event-stream" } });
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        log(`[observer] Connected to OpenCode SSE stream at ${targetUrl}/event`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let idx;
          while ((idx = buffer.indexOf("\n")) !== -1) {
            const line = buffer.slice(0, idx).trimEnd();
            buffer = buffer.slice(idx + 1);
            if (line.startsWith("data:")) {
              const payload = line.slice(5).trim();
              if (payload) {
                try {
                  onData(JSON.parse(payload));
                } catch {
                  /* partial frame */
                }
              }
            }
          }
        }
      } catch (err) {
        if (abort.signal.aborted) return;
        currentPortIdx = (currentPortIdx + 1) % candidatePorts.length;
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
  })();

  return () => abort.abort();
}

// ------------------------------------------------------------------ SQLite Poller

function startSqlitePoller(onData) {
  const dbPath = path.join(os.homedir(), ".local", "share", "opencode", "opencode.db");
  let lastSessionTime = Date.now() - 5 * 60 * 1000;
  let lastPartTime = Date.now() - 5 * 60 * 1000;
  let lastSeq = 0;
  let db = null;

  try {
    db = new DatabaseSync(dbPath, { readOnly: true, open: true });
    const maxRow = db.prepare("SELECT MAX(seq) as maxSeq FROM event").get();
    if (maxRow && maxRow.maxSeq) {
      lastSeq = Math.max(0, maxRow.maxSeq - 100);
    }

    // Hydrate all recent sessions across all user projects
    try {
      const allSessions = db.prepare(
        "SELECT id, parent_id as parentID, title, directory, time_updated FROM session WHERE time_archived IS NULL ORDER BY time_updated DESC LIMIT 15"
      ).all();
      for (const s of allSessions) {
        const node = getNode(s.id);
        node.parentID = s.parentID || undefined;
        node.title = s.title || "";
        node.directory = s.directory || "";
        const isRecent = (Date.now() - s.time_updated) < 30 * 60 * 1000;
        node.status = isRecent ? "working" : "done";
      }
    } catch {}

    // Hydrate last tool state from recent part table
    try {
      const recentParts = db.prepare(
        "SELECT session_id as sessionID, data, time_updated FROM part ORDER BY time_updated DESC LIMIT 50"
      ).all();
      for (const p of recentParts) {
        try {
          const d = JSON.parse(p.data);
          if (p.sessionID && d.type === "tool" && d.tool) {
            const node = getNode(p.sessionID);
            if (!node.lastTool) {
              node.lastTool = d.tool;
              if (d.state?.status === "running") {
                node.currentTool = d.tool;
              }
            }
          }
        } catch {}
      }
    } catch {}

    log(`[observer] Watching OpenCode SQLite database at ${dbPath}`);
    printTree();
  } catch (err) {
    log(`[observer] SQLite watch unavailable (${err.message}). Using SSE stream.`);
    return () => {};
  }

  const interval = setInterval(() => {
    try {
      // 1. Poll session table updates
      const sessionRows = db.prepare(
        "SELECT id, parent_id as parentID, title, directory, time_updated FROM session WHERE time_updated > ? ORDER BY time_updated ASC"
      ).all(lastSessionTime);

      for (const s of sessionRows) {
        lastSessionTime = Math.max(lastSessionTime, s.time_updated);
        const node = getNode(s.id);
        node.parentID = s.parentID || undefined;
        node.title = s.title || node.title;
        node.directory = s.directory || node.directory;
        node.status = "working";
        node.lastActivity = s.time_updated;

        broadcast({
          name: "agent.working",
          sessionID: node.id,
          title: node.title,
          timestamp: Date.now(),
        });
      }

      // 2. Poll part table updates (tools, prompts, assistant steps)
      const partRows = db.prepare(
        "SELECT id, session_id as sessionID, data, time_updated FROM part WHERE time_updated > ? ORDER BY time_updated ASC"
      ).all(lastPartTime);

      for (const p of partRows) {
        lastPartTime = Math.max(lastPartTime, p.time_updated);
        if (!p.sessionID) continue;
        const node = getNode(p.sessionID);
        node.lastActivity = p.time_updated;
        node.status = "working";

        try {
          const d = JSON.parse(p.data);
          if (d.type === "tool" && d.tool) {
            node.lastTool = d.tool;
            if (d.state?.status === "running" || !d.state?.status) {
              node.currentTool = d.tool;
              log(`tool.started     ${d.tool}  (${node.title || node.id.slice(0, 8)})`);
              broadcast({
                name: "tool.started",
                sessionID: node.id,
                tool: d.tool,
                timestamp: Date.now(),
              });
            } else if (d.state?.status === "completed") {
              log(`tool.finished    ${d.tool}  (${node.title || node.id.slice(0, 8)})`);
              node.currentTool = undefined;
              broadcast({
                name: "tool.finished",
                sessionID: node.id,
                tool: d.tool,
                timestamp: Date.now(),
              });
            }
          } else if (d.type === "step-finish" || d.reason === "stop") {
            node.status = "done";
            node.currentTool = undefined;
            log(`session.completed ${node.title || node.id.slice(0, 8)} → finished`);
            broadcast({
              name: "agent.idle",
              sessionID: node.id,
              timestamp: Date.now(),
            });
          }
        } catch {}
      }

      // 3. Poll event table updates
      const eventRows = db.prepare("SELECT seq, type, data FROM event WHERE seq > ? ORDER BY seq ASC").all(lastSeq);
      for (const r of eventRows) {
        lastSeq = r.seq;
        const cleanType = r.type.replace(/\.\d+$/, "");
        let parsedData = {};
        try { parsedData = JSON.parse(r.data); } catch {}

        onData({
          type: cleanType,
          properties: parsedData,
          info: parsedData.info ?? parsedData.properties?.info,
          part: parsedData.part ?? parsedData.properties?.part,
        });
      }

      if (sessionRows.length > 0 || partRows.length > 0) {
        printTree();
      }
    } catch (err) {
      // transient WAL lock or busy
    }
  }, 250);

  return () => {
    clearInterval(interval);
    try { db.close(); } catch {}
  };
}

// --------------------------------------------------------------------- start

console.log(`[observer] connecting to ${SERVER}/event ...`);
const stopSSE = connectSSE(SERVER, onEvent);
const stopDB = startSqlitePoller(onEvent);

// periodic redraw & auto-prune old completed sessions
setInterval(() => {
  const now = Date.now();
  for (const [id, node] of sessions) {
    if ((node.status === "done" || node.status === "idle") && (now - node.lastActivity > 3 * 60 * 1000)) {
      sessions.delete(id);
    }
  }
  printTree();
}, 5000).unref?.();

process.on("SIGINT", () => {
  stopSSE();
  stopDB();
  wss.close();
  process.exit(0);
});