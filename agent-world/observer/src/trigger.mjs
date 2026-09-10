// Test harness for Phase 1: drives a real session (with a subagent) against
// the headless server so the observer has something to watch.

const SERVER = process.env.OPENCODE_URL ?? "http://127.0.0.1:41096";

// Parse provider/model from env vars or CLI flags if specified; otherwise omit to let OpenCode use user's default model
const providerID = process.env.OPENCODE_PROVIDER_ID;
const modelID = process.env.OPENCODE_MODEL_ID;
const MODEL = providerID && modelID ? { providerID, modelID } : undefined;

const post = async (path, body) => {
  const res = await fetch(`${SERVER}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status}: ${await res.text()}`);
  return res.json();
};

console.log("creating session...");
const session = await post("/session", { title: "agent-world phase-1 test" });
console.log(`session ${session.id}`);

console.log("sending prompt (forces a subagent via the task tool)...");
const messageBody = {
  parts: [
    {
      type: "text",
      text:
        "Use the task tool to spawn an explore subagent that lists which files exist in the current " +
        "project directory. Wait for it, then summarize what it found in one sentence.",
    },
  ],
  agent: "build",
};

if (MODEL) {
  messageBody.model = MODEL;
  console.log(`using specified model: ${providerID}/${modelID}`);
} else {
  console.log("using OpenCode's default configured model");
}

await post(`/session/${session.id}/message`, messageBody);

console.log("prompt accepted; watch the observer for agent tree activity.");