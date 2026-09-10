import type { AgentNode } from "../types";

export interface VirtualRobot {
  id: string;
  parentID?: string;
  title: string;
  directory?: string;
  projectKey: string;
  isSubagent: boolean;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  status: AgentNode["status"];
  currentTool?: string;
  color: string;
  bounce: number;
  angle: number;
  hubCX: number;
  hubCY: number;
  spriteIndex: number;
}

export interface ProjectHubInfo {
  projectKey: string;
  projectName: string;
  sessionTitle: string;
  cx: number;
  cy: number;
  radius: number;
  width: number;
  height: number;
  activeBotCount: number;
  color: string;
}

export function getProjectName(directory?: string): string {
  if (!directory) return "opencode-agent-world";
  const parts = directory.split(/[/\\]/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : "opencode-agent-world";
}

const PROJECT_COLORS = ["#6366f1", "#06b6d4", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6"];
const WORKER_SPRITES = [108, 109, 110, 120, 121]; // Human builders, Engineers, Robots from tilemap_packed.png

export class RobotManager {
  private robots: Map<string, VirtualRobot> = new Map();
  private projectHubs: ProjectHubInfo[] = [];

  public syncWithSessions(sessions: AgentNode[]): { robots: VirtualRobot[]; hubs: ProjectHubInfo[] } {
    const currentIds = new Set(sessions.map((s) => s.id));

    // Remove deleted agents
    for (const [id] of this.robots) {
      if (!currentIds.has(id)) {
        this.robots.delete(id);
      }
    }

    const CANVAS_W = 1400;
    const CANVAS_H = 900;

    // Group sessions by projectKey
    const projectGroups = new Map<string, AgentNode[]>();
    sessions.forEach((s) => {
      const key = getProjectName(s.directory);
      if (!projectGroups.has(key)) {
        projectGroups.set(key, []);
      }
      projectGroups.get(key)!.push(s);
    });

    const projectKeys = Array.from(projectGroups.keys());
    const projectCount = Math.max(1, projectKeys.length);

    // Calculate layout for Project Building Hubs with spacious layout
    const hubs: ProjectHubInfo[] = [];
    projectKeys.forEach((key, pIdx) => {
      let cx = CANVAS_W / 2;
      let cy = CANVAS_H / 2;
      let radius = 180;
      let width = 270;
      let height = 210;

      if (projectCount === 1) {
        cx = CANVAS_W / 2;
        cy = CANVAS_H / 2;
        radius = 190;
        width = 280;
        height = 220;
      } else if (projectCount === 2) {
        cx = pIdx === 0 ? 380 : 1020;
        cy = CANVAS_H / 2;
        radius = 175;
        width = 265;
        height = 205;
      } else if (projectCount === 3) {
        if (pIdx === 0) { cx = 360; cy = 280; }
        else if (pIdx === 1) { cx = 1040; cy = 280; }
        else { cx = 700; cy = 640; }
        radius = 165;
        width = 250;
        height = 195;
      } else if (projectCount === 4) {
        cx = pIdx % 2 === 0 ? 380 : 1020;
        cy = Math.floor(pIdx / 2) === 0 ? 260 : 640;
        radius = 160;
        width = 250;
        height = 195;
      } else {
        const colIdx = pIdx % 3;
        const rowIdx = Math.floor(pIdx / 3);
        cx = 280 + colIdx * 420;
        cy = 260 + rowIdx * 380;
        radius = 150;
        width = 240;
        height = 185;
      }

      const pSessions = projectGroups.get(key) || [];
      const activeSession = pSessions.find((s) => s.status === "working") || pSessions[0];
      const sessionTitle = activeSession?.title || "Active Session";
      const activeBotCount = pSessions.length;
      const color = PROJECT_COLORS[pIdx % PROJECT_COLORS.length];

      hubs.push({
        projectKey: key,
        projectName: key,
        sessionTitle,
        cx,
        cy,
        radius,
        width,
        height,
        activeBotCount,
        color,
      });

      // Arrange human & robot builders around this project building
      const roots = pSessions.filter((s) => !s.parentID);
      const rootCount = Math.max(1, roots.length);

      pSessions.forEach((session, sIdx) => {
        let robot = this.robots.get(session.id);
        const isSub = Boolean(session.parentID);

        let destX = cx;
        let destY = cy;
        let angle = 0;

        if (!isSub) {
          const rootIndex = roots.findIndex((r) => r.id === session.id);
          const idx = rootIndex >= 0 ? rootIndex : 0;
          angle = (2 * Math.PI * idx) / rootCount - Math.PI / 2;
          destX = cx + radius * Math.cos(angle);
          destY = cy + radius * Math.sin(angle);
        } else {
          const parentRobot = this.robots.get(session.parentID!);
          const parentAngle = parentRobot ? parentRobot.angle : 0;
          const subIndex = pSessions.filter((s) => s.parentID === session.parentID).findIndex((s) => s.id === session.id);
          const subAngle = parentAngle + (subIndex + 1) * 0.45 - 0.22;
          const subRadius = radius + 45;
          destX = cx + subRadius * Math.cos(subAngle);
          destY = cy + subRadius * Math.sin(subAngle);
          angle = subAngle;
        }

        const spriteIndex = isSub ? 120 : WORKER_SPRITES[sIdx % WORKER_SPRITES.length];

        if (!robot) {
          robot = {
            id: session.id,
            parentID: session.parentID,
            title: session.title || session.id.slice(0, 8),
            directory: session.directory,
            projectKey: key,
            isSubagent: isSub,
            x: cx,
            y: cy,
            targetX: destX,
            targetY: destY,
            status: session.status,
            currentTool: session.currentTool || session.lastTool,
            color: isSub ? "#67e8f9" : color,
            bounce: 0,
            angle,
            hubCX: cx,
            hubCY: cy,
            spriteIndex,
          };
          this.robots.set(session.id, robot);
        } else {
          robot.title = session.title || robot.title;
          robot.directory = session.directory || robot.directory;
          robot.projectKey = key;
          robot.status = session.status;
          robot.currentTool = session.currentTool || session.lastTool;
          robot.targetX = destX;
          robot.targetY = destY;
          robot.angle = angle;
          robot.hubCX = cx;
          robot.hubCY = cy;
          robot.color = isSub ? "#67e8f9" : color;
          robot.spriteIndex = spriteIndex;
        }
      });
    });

    this.projectHubs = hubs;
    return { robots: Array.from(this.robots.values()), hubs };
  }

  public updateMovement(): VirtualRobot[] {
    for (const robot of this.robots.values()) {
      const dx = robot.targetX - robot.x;
      const dy = robot.targetY - robot.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 1) {
        robot.x += dx * 0.12;
        robot.y += dy * 0.12;
        robot.bounce = (robot.bounce + 0.18) % (Math.PI * 2);
      } else {
        robot.x = robot.targetX;
        robot.y = robot.targetY;
        robot.bounce = 0;
      }
    }
    return Array.from(this.robots.values());
  }

  public getHubs(): ProjectHubInfo[] {
    return this.projectHubs;
  }
}
