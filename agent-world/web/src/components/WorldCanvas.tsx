import React, { useEffect, useRef, useState } from "react";
import type { AgentNode } from "../types";
import { RobotManager, type VirtualRobot, type ProjectHubInfo } from "../utils/RobotManager";
import { Building2, ZoomIn, ZoomOut, RotateCcw, Move } from "lucide-react";

const CANVAS_W = 1400;
const CANVAS_H = 900;

// Spritesheet constants (16px tile × 3x scale = 48px)
const TILE_SIZE = 16;
const TILE_SPACING = 1;
const TILEMAP_COLS = 12;

function tileSrc(index: number): { sx: number; sy: number } {
  const col = index % TILEMAP_COLS;
  const row = Math.floor(index / TILEMAP_COLS);
  return {
    sx: col * (TILE_SIZE + TILE_SPACING),
    sy: row * (TILE_SIZE + TILE_SPACING),
  };
}

// Key tile indices from tilemap_packed.png
const T = {
  GRASS_A: 0,
  GRASS_B: 1,
  CONVEYOR_H: 17,
  CONVEYOR_V: 36,
  WALL_DARK: 10,
  WALL_WINDOW: 11,
  ROOF_TOP: 8,
  ROOF_MID: 9,
  DOOR: 62,
  COMPUTER: 64,
  TOOLBOX: 82,
  CAUTION: 83,
  BARREL: 80,
  WORKER_HUMAN: 108,
  WORKER_ENGINEER: 109,
  WORKER_TECH: 110,
  ROBOT: 120,
};

interface WorldCanvasProps {
  sessions: AgentNode[];
}

export const WorldCanvas: React.FC<WorldCanvasProps> = ({ sessions }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const managerRef = useRef<RobotManager>(new RobotManager());
  const [robots, setRobots] = useState<VirtualRobot[]>([]);
  const [hubs, setHubs] = useState<ProjectHubInfo[]>([]);
  const tilemapRef = useRef<HTMLImageElement | null>(null);
  const [assetsLoaded, setAssetsLoaded] = useState(false);

  // Zoom & Pan state
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(1.0);
  const panRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    panRef.current = pan;
  }, [pan]);

  // Load tilemap image
  useEffect(() => {
    const img = new Image();
    img.src = "/assets/factory/tilemap_packed.png";
    img.onload = () => {
      tilemapRef.current = img;
      setAssetsLoaded(true);
    };
    img.onerror = () => {
      setAssetsLoaded(true);
    };
  }, []);

  useEffect(() => {
    const { hubs: updatedHubs } = managerRef.current.syncWithSessions(sessions);
    setHubs(updatedHubs);
  }, [sessions]);

  // Zoom handlers
  const handleZoomIn = () => setZoom((z) => Math.min(+(z + 0.25).toFixed(2), 3.0));
  const handleZoomOut = () => setZoom((z) => Math.max(+(z - 0.25).toFixed(2), 0.4));
  const handleResetZoom = () => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    setZoom((z) => Math.min(Math.max(+(z + delta).toFixed(2), 0.4), 3.0));
  };

  // Mouse pan handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX - panRef.current.x, y: e.clientY - panRef.current.y };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    setPan({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  // 60fps render loop
  useEffect(() => {
    let animId: number;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) { animId = requestAnimationFrame(render); return; }
      const ctx = canvas.getContext("2d");
      if (!ctx) { animId = requestAnimationFrame(render); return; }

      const currentRobots = managerRef.current.updateMovement();
      const currentHubs = managerRef.current.getHubs();
      const now = Date.now();
      const tilemap = tilemapRef.current;

      ctx.imageSmoothingEnabled = false;

      // Fill seamless terrain background color to prevent blank borders when zoomed out
      ctx.fillStyle = "#0a1710";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Save transform state & apply Zoom & Pan centered on canvas
      ctx.save();
      const curZoom = zoomRef.current;
      const curPan = panRef.current;
      ctx.translate(CANVAS_W / 2 + curPan.x, CANVAS_H / 2 + curPan.y);
      ctx.scale(curZoom, curZoom);
      ctx.translate(-CANVAS_W / 2, -CANVAS_H / 2);

      // Fill canvas space with dark grass background
      ctx.fillStyle = "#0a1710";
      ctx.fillRect(-2000, -2000, 6000, 6000);

      // === 1. Draw Town Ground (Grass & Cobblestone tiles) ===
      if (tilemap) {
        for (let r = -30; r < 50; r++) {
          for (let c = -30; c < 70; c++) {
            const tileIdx = (Math.abs(r) + Math.abs(c)) % 2 === 0 ? T.GRASS_A : T.GRASS_B;
            const { sx, sy } = tileSrc(tileIdx);
            ctx.drawImage(tilemap, sx, sy, TILE_SIZE, TILE_SIZE, c * 48, r * 48, 48, 48);
          }
        }
      } else {
        ctx.fillStyle = "#0c1322";
        ctx.fillRect(-500, -500, CANVAS_W + 1000, CANVAS_H + 1000);
      }

      // === 2. Draw Industrial Conveyor Roads Connecting Buildings ===
      if (currentHubs.length > 1 && tilemap) {
        for (let i = 0; i < currentHubs.length - 1; i++) {
          const h1 = currentHubs[i];
          const h2 = currentHubs[i + 1];

          // Draw connecting road line
          ctx.strokeStyle = "rgba(245, 158, 11, 0.4)";
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.moveTo(h1.cx, h1.cy);
          ctx.lineTo(h2.cx, h2.cy);
          ctx.stroke();

          ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(h1.cx, h1.cy);
          ctx.lineTo(h2.cx, h2.cy);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // === 3. Draw Each Big Project Headquarters Building Structure ===
      currentHubs.forEach((hub) => {
        const bw = hub.width;
        const bh = hub.height;
        const bx = hub.cx - bw / 2;
        const by = hub.cy - bh / 2;

        // 3.1 Draw Surrounding Agent Plaza (Paved Concrete Platform Pad)
        const plazaRadius = hub.radius + 8;
        ctx.fillStyle = "rgba(15, 23, 42, 0.5)";
        ctx.beginPath();
        ctx.arc(hub.cx, hub.cy, plazaRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = hub.color + "44";
        ctx.lineWidth = 3;
        ctx.stroke();

        // 3.2 Draw Rooftop Antenna Tower & Smoke Vents
        // Antenna Mast
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(hub.cx, by);
        ctx.lineTo(hub.cx, by - 32);
        ctx.stroke();

        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(hub.cx - 10, by - 20);
        ctx.lineTo(hub.cx + 10, by - 20);
        ctx.moveTo(hub.cx - 6, by - 26);
        ctx.lineTo(hub.cx + 6, by - 26);
        ctx.stroke();

        // Blinking Red LED Light on Antenna
        const blink = Math.sin(now / 200) > 0;
        ctx.fillStyle = blink ? "#ef4444" : "#7f1d1d";
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = blink ? 10 : 0;
        ctx.beginPath();
        ctx.arc(hub.cx, by - 32, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Rooftop Smoke Vent Pipe
        ctx.fillStyle = "#334155";
        ctx.fillRect(bx + 30, by - 14, 12, 14);
        const smokeOffset = (now / 150) % 24;
        ctx.fillStyle = "rgba(203, 213, 225, " + Math.max(0, 0.6 - smokeOffset / 40) + ")";
        ctx.beginPath();
        ctx.arc(bx + 36 + Math.sin(now / 300) * 4, by - 18 - smokeOffset, 5 + smokeOffset / 3, 0, Math.PI * 2);
        ctx.fill();

        // 3.3 Shadow Behind Main Skyscraper Facade
        ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
        ctx.beginPath();
        ctx.roundRect(bx + 10, by + 14, bw, bh, 14);
        ctx.fill();

        // 3.4 Multi-Story Skyscraper Facade Gradient
        const bGradient = ctx.createLinearGradient(bx, by - 10, bx, by + bh);
        bGradient.addColorStop(0, "#1e293b");
        bGradient.addColorStop(0.3, "#0f172a");
        bGradient.addColorStop(0.7, "#111827");
        bGradient.addColorStop(1, "#030712");

        ctx.shadowColor = hub.color;
        ctx.shadowBlur = 22;

        ctx.fillStyle = bGradient;
        ctx.strokeStyle = hub.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 14);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;

        // Decorative Floor Separator Lines (3 Floors Building)
        const floorHeight = bh / 3;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + 8, by + floorHeight);
        ctx.lineTo(bx + bw - 8, by + floorHeight);
        ctx.moveTo(bx + 8, by + floorHeight * 2);
        ctx.lineTo(bx + bw - 8, by + floorHeight * 2);
        ctx.stroke();

        // 3.5 Top Floor: Grand Neon Signboard & Executive Windows
        const marqueeY = by + 14;
        ctx.fillStyle = "rgba(10, 13, 20, 0.9)";
        ctx.beginPath();
        ctx.roundRect(bx + 20, marqueeY, bw - 40, 42, 8);
        ctx.fill();
        ctx.strokeStyle = hub.color;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = hub.color;
        ctx.font = "bold 10px Inter, sans-serif";
        ctx.fillText("🏢 PROJECT HEADQUARTERS", hub.cx, marqueeY + 15);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 14px Inter, sans-serif";
        const truncatedProj = hub.projectName.length > 18 ? hub.projectName.slice(0, 16) + "…" : hub.projectName;
        ctx.fillText(truncatedProj, hub.cx, marqueeY + 32);

        // 3.6 Middle Floor: Engineering Lab Glass Windows & Computer Terminals
        const midY = by + floorHeight + 8;
        if (tilemap) {
          // Glass Windows on Left & Right
          const win = tileSrc(T.WALL_WINDOW);
          ctx.drawImage(tilemap, win.sx, win.sy, TILE_SIZE, TILE_SIZE, bx + 24, midY, 36, 36);
          ctx.drawImage(tilemap, win.sx, win.sy, TILE_SIZE, TILE_SIZE, bx + bw - 60, midY, 36, 36);

          // Center Server Station Computer
          const comp = tileSrc(T.COMPUTER);
          ctx.drawImage(tilemap, comp.sx, comp.sy, TILE_SIZE, TILE_SIZE, hub.cx - 18, midY, 36, 36);
        }

        // Active Session Banner on Middle Floor
        ctx.fillStyle = "#94a3b8";
        ctx.font = "11px Inter, sans-serif";
        const truncatedTitle = hub.sessionTitle.length > 22 ? hub.sessionTitle.slice(0, 20) + "…" : hub.sessionTitle;
        ctx.fillText(`📌 ${truncatedTitle}`, hub.cx, midY + 48);

        // 3.7 Ground Floor: Main Gate Entrance & Tool Stations
        const groundY = by + floorHeight * 2 + 8;
        if (tilemap) {
          // Door / Main Gate Entrance
          const door = tileSrc(T.DOOR);
          ctx.drawImage(tilemap, door.sx, door.sy, TILE_SIZE, TILE_SIZE, hub.cx - 18, groundY, 36, 36);

          // Side Industrial Accessories
          const tool = tileSrc(T.TOOLBOX);
          const caution = tileSrc(T.CAUTION);
          const barrel = tileSrc(T.BARREL);
          ctx.drawImage(tilemap, tool.sx, tool.sy, TILE_SIZE, TILE_SIZE, bx + 20, groundY + 8, 28, 28);
          ctx.drawImage(tilemap, caution.sx, caution.sy, TILE_SIZE, TILE_SIZE, bx + bw - 48, groundY + 8, 28, 28);
          ctx.drawImage(tilemap, barrel.sx, barrel.sy, TILE_SIZE, TILE_SIZE, bx + 56, groundY + 8, 24, 24);
        }

        // Surrounding Agent Count Badge below building
        ctx.fillStyle = "rgba(16, 185, 129, 0.25)";
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(hub.cx - 60, by + bh + 10, 120, 22, 11);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#34d399";
        ctx.font = "bold 11px 'JetBrains Mono', monospace";
        ctx.fillText(`👨‍🏭 ${hub.activeBotCount} AGENTS ACTIVE`, hub.cx, by + bh + 25);

        // 3.8 Perimeter Orbit Path around Plaza
        const pulse = Math.sin(now / 500) * 4;
        ctx.strokeStyle = hub.color + "55";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(hub.cx, hub.cy, hub.radius + pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      });

      // === 4. Draw Human Builders & Robot Workers ===
      ctx.textAlign = "left";
      currentRobots.forEach((robot) => {
        const bounceY = robot.y - Math.abs(Math.sin(robot.bounce)) * 7;
        const renderSize = robot.isSubagent ? 28 : 36;

        const isWorking = robot.status === "working";

        // Shadow under worker
        ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
        ctx.beginPath();
        ctx.ellipse(robot.x, robot.y + renderSize * 0.45, renderSize * 0.45, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Glow Aura for active workers
        if (isWorking) {
          ctx.shadowColor = robot.color;
          ctx.shadowBlur = 18;
        }

        // Draw Tilemap Pixel Sprite (Human Builder / Engineer / Robot)
        ctx.save();
        if (!isWorking) {
          ctx.globalAlpha = 0.75;
        }

        if (tilemap) {
          const { sx, sy } = tileSrc(robot.spriteIndex);
          ctx.drawImage(
            tilemap,
            sx, sy, TILE_SIZE, TILE_SIZE,
            robot.x - renderSize / 2, bounceY - renderSize / 2, renderSize, renderSize
          );
        } else {
          // Fallback Body
          ctx.fillStyle = robot.color;
          ctx.beginPath();
          ctx.roundRect(robot.x - 14, bounceY - 14, 28, 28, 6);
          ctx.fill();
        }
        ctx.restore();
        ctx.shadowBlur = 0;

        // Active Worker: Swinging Hammer 🔨 & Sparkles ✨
        if (isWorking) {
          const hammerAngle = Math.sin(now / 100) * 0.75;
          ctx.save();
          ctx.translate(robot.x + renderSize * 0.35, bounceY - renderSize * 0.15);
          ctx.rotate(hammerAngle);
          ctx.fillStyle = "#f59e0b";
          ctx.font = "16px sans-serif";
          ctx.fillText("🔨", 0, 0);
          ctx.restore();

          // Sparkle pop when hammer hits bottom of swing
          if (Math.sin(now / 100) > 0.8) {
            ctx.fillStyle = "#fbbf24";
            ctx.font = "10px sans-serif";
            ctx.fillText("✨", robot.x + renderSize * 0.5, bounceY + 4);
          }
        } else {
          // Inactive Worker: Drifting Floating ZZZ 💤 Sleeping Animation
          ctx.save();
          ctx.fillStyle = "#c084fc";
          const t = now / 400;

          const z1Y = bounceY - renderSize / 2 - 18 - ((t * 15) % 20);
          const z1X = robot.x + 10 + Math.sin(t * 3) * 4;
          const alpha1 = Math.max(0, 1 - ((t * 15) % 20) / 20);

          const z2Y = bounceY - renderSize / 2 - 10 - (((t + 0.33) * 15) % 20);
          const z2X = robot.x + 6 + Math.cos(t * 3) * 4;
          const alpha2 = Math.max(0, 1 - (((t + 0.33) * 15) % 20) / 20);

          const z3Y = bounceY - renderSize / 2 - 2 - (((t + 0.66) * 15) % 20);
          const z3X = robot.x + 2 + Math.sin(t * 2) * 3;
          const alpha3 = Math.max(0, 1 - (((t + 0.66) * 15) % 20) / 20);

          ctx.globalAlpha = alpha1 * 0.9;
          ctx.font = "bold 13px sans-serif";
          ctx.fillText("Z", z1X, z1Y);

          ctx.globalAlpha = alpha2 * 0.8;
          ctx.font = "bold 10px sans-serif";
          ctx.fillText("z", z2X, z2Y);

          ctx.globalAlpha = alpha3 * 0.7;
          ctx.font = "bold 8px sans-serif";
          ctx.fillText("z", z3X, z3Y);

          ctx.restore();
        }

        // Tool / Action Speech Bubble
        const labelText = isWorking
          ? (robot.currentTool ? `[${robot.currentTool}]` : robot.title)
          : `💤 ${robot.title.length > 12 ? robot.title.slice(0, 10) + '…' : robot.title}`;

        ctx.font = "bold 10px 'JetBrains Mono', monospace";
        const tw = ctx.measureText(labelText).width;
        const bubbleX = robot.x - tw / 2 - 6;
        const bubbleY = bounceY - renderSize / 2 - (isWorking ? 26 : 30);
        const bubbleW = tw + 12;
        const bubbleH = 16;

        ctx.fillStyle = isWorking ? "rgba(10, 13, 20, 0.95)" : "rgba(15, 23, 42, 0.85)";
        ctx.strokeStyle = isWorking
          ? (robot.isSubagent ? "#06b6d4" : robot.color)
          : "rgba(148, 163, 184, 0.4)";
        ctx.lineWidth = isWorking ? 1.5 : 1;
        ctx.beginPath();
        ctx.roundRect(bubbleX, bubbleY, bubbleW, bubbleH, 4);
        ctx.fill();
        ctx.stroke();

        // Bubble Pointer
        ctx.fillStyle = isWorking ? "rgba(10, 13, 20, 0.95)" : "rgba(15, 23, 42, 0.85)";
        ctx.beginPath();
        ctx.moveTo(robot.x - 3, bubbleY + bubbleH);
        ctx.lineTo(robot.x + 3, bubbleY + bubbleH);
        ctx.lineTo(robot.x, bubbleY + bubbleH + 5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = isWorking
          ? (robot.isSubagent ? "#67e8f9" : "#ffffff")
          : "#94a3b8";
        ctx.fillText(labelText, bubbleX + 6, bubbleY + 12);
      });

      // Restore transform state
      ctx.restore();

      setRobots([...currentRobots]);
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [assetsLoaded]);

  return (
    <div className="glass-panel" style={{ padding: "20px", marginBottom: "24px", position: "relative" }}>
      {/* Header bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Building2 size={20} color="var(--accent-cyan)" />
          <h2 style={{ fontSize: "1.1rem", fontWeight: "700" }}>2D Project Town & Construction World</h2>
          <span className="badge badge-tool" style={{ marginLeft: "8px" }}>
            {hubs.length} Active Factories
          </span>
          <span className="badge" style={{ background: "rgba(99, 102, 241, 0.2)", color: "#818cf8" }}>
            {robots.length} Builders & Robots
          </span>
        </div>

        {/* Zoom & Pan Controls toolbar */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "4px",
              background: "rgba(15, 23, 42, 0.8)",
              padding: "4px 8px",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <button
              onClick={handleZoomOut}
              title="Zoom Out (-)"
              style={{
                background: "transparent",
                border: "none",
                color: "#94a3b8",
                cursor: "pointer",
                padding: "4px",
                display: "flex",
                alignItems: "center",
                borderRadius: "4px",
              }}
            >
              <ZoomOut size={16} />
            </button>
            <span
              style={{
                fontSize: "0.8rem",
                fontFamily: "monospace",
                color: "#06b6d4",
                fontWeight: "bold",
                minWidth: "48px",
                textAlign: "center",
              }}
            >
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={handleZoomIn}
              title="Zoom In (+)"
              style={{
                background: "transparent",
                border: "none",
                color: "#94a3b8",
                cursor: "pointer",
                padding: "4px",
                display: "flex",
                alignItems: "center",
                borderRadius: "4px",
              }}
            >
              <ZoomIn size={16} />
            </button>
            <button
              onClick={handleResetZoom}
              title="Reset View"
              style={{
                background: "transparent",
                border: "none",
                color: "#94a3b8",
                cursor: "pointer",
                padding: "4px",
                display: "flex",
                alignItems: "center",
                borderRadius: "4px",
                marginLeft: "4px",
              }}
            >
              <RotateCcw size={14} />
            </button>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "0.75rem",
              color: "#64748b",
              background: "rgba(15, 23, 42, 0.5)",
              padding: "6px 10px",
              borderRadius: "8px",
            }}
          >
            <Move size={12} /> Drag to Pan | Scroll to Zoom
          </div>
        </div>
      </div>

      {/* Canvas wrapper */}
      <div
        style={{
          width: "100%",
          overflow: "hidden",
          borderRadius: "12px",
          border: "1px solid var(--border-color)",
          background: "#090d16",
          position: "relative",
        }}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          style={{
            width: "100%",
            height: "auto",
            display: "block",
            imageRendering: "pixelated",
            cursor: isDraggingRef.current ? "grabbing" : "grab",
          }}
        />
      </div>
    </div>
  );
};
