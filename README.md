# 🏗️ Antigravity OpenCode Agent World

**Antigravity OpenCode Agent World** is a real-time, interactive 2D Town & Construction World visualization dashboard for **OpenCode multi-agent AI coding sessions**. 

It automatically syncs live session activity, prompts, subagents, and tools directly from OpenCode's local SQLite database (`opencode.db`) and renders all your projects as **2D Skyscraper Headquarters surrounded by pixel-art builders, engineers, and robots**.

---

## ✨ Features

- 🏢 **Multi-Project Town Grid**: Displays all your active and recent OpenCode projects simultaneously as individual 3-story Skyscraper Headquarters.
- 👨‍🏭 **Pixel-Art Workers & Robots**: Renders human builders, engineers, and subagent robots orbiting around their project plaza campus.
- 🔨 **Active Hammer Animations**: Real-time swinging hammer pounding animations and sparkles when agents execute prompts/tools (`[edit]`, `[bash]`, `[read]`).
- 💤 **Sleeping ZZZ Animations**: Drifting floating `Z z z 💤` animations for idle or completed sessions.
- 🔍 **Interactive Zoom & Pan Controls**: Full smooth scroll wheel zoom, `+` / `-` zoom buttons, reset view, and click-and-drag panning.
- ⚡ **Real-Time Database Observer**: High-speed Node.js SQLite observer polling every 250ms with instant WebSocket broadcasts.

---

## 🚀 Quick Start

### 1. Launch Agent World
Run the single PowerShell launcher script from the root directory:

```powershell
.\agent-world\run.ps1
```

This will automatically:
1. Clean up old background processes
2. Start the Observer & WebSocket server (`ws://localhost:41097`)
3. Launch the Vite React Web UI (`http://localhost:5173`)

### 2. View Live Agents
Open `http://localhost:5173` in your browser. Any time you run `opencode` in any terminal, active agents and subagents will instantly appear live on the 2D map!

---

## 📂 Project Structure

```
opencode-agent-world/
├── agent-world/
│   ├── observer/          # Node.js SQLite observer & WebSocket broadcaster
│   ├── web/               # Vite + React + HTML5 Canvas 2D Town renderer
│   ├── assets/            # Pixel-art sprite sheets & tilesets
│   └── run.ps1            # Single-click launcher script
└── README.md
```

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, HTML5 Canvas 2D Matrix Rendering, Vite, Lucide Icons.
- **Backend / Observer**: Node.js (`node:sqlite`), WebSocket Server (`ws`).
- **Data Source**: Live OpenCode SQLite DB (`~/.local/share/opencode/opencode.db`).
