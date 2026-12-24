import crypto from "crypto";
import type { Server as HttpServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import type { Cabinet, Settings } from "../../src/types.ts";
import { DEFAULT_SETTINGS, migrateCabinet, migrateSettings } from "../../src/lib/defaults.ts";
import { allParts, validateCabinet } from "../../src/lib/model.ts";
import { getRoomDimensions } from "../../src/lib/roomPlanner.ts";
import type { RoomConfig } from "../../src/types.ts";

const MAX_WS_PAYLOAD_BYTES = 2 * 1024 * 1024;
const MAX_ROOM_MEMBERS = 100;
const HEARTBEAT_INTERVAL_MS = 30_000;
const RATE_LIMIT_WINDOW_MS = 5_000;
const RATE_LIMIT_MAX_MSGS = 40;

function isAllowedUpgradeOrigin(req: { headers: Record<string, string | string[] | undefined> }): boolean {
  const originHeader = req.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  if (!origin) return true; // Non-browser / local desktop clients send no Origin header
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const fwdHost = req.headers["x-forwarded-host"];
    const expectedRaw = (Array.isArray(fwdHost) ? fwdHost[0] : fwdHost) || (Array.isArray(req.headers.host) ? req.headers.host[0] : req.headers.host) || "";
    const expectedHost = expectedRaw.split(",")[0].trim().toLowerCase();
    if (!expectedHost) return false;
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

interface ClientSession {
  ws: WebSocket;
  clientId: string;
  projectId: string;
  displayName: string;
}

export type WsIncoming =
  | { type: "project:join"; projectId: string; displayName?: string }
  | {
      type: "cabinet:update_params";
      requestId: string;
      projectId: string;
      cabinet: Cabinet;
      settings?: Partial<Settings>;
      updatedAt?: number;
      baseHash?: string;
    }
  | {
      type: "room:move_cabinet";
      requestId: string;
      projectId: string;
      cabinet: Cabinet;
      room?: RoomConfig;
      snapThresholdMm?: number;
    };

export function attachWebSocketSyncHub(httpServer: HttpServer) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_WS_PAYLOAD_BYTES });
  const rooms = new Map<string, Set<ClientSession>>();

  const broadcastRoom = (projectId: string, payload: unknown, exclude?: WebSocket) => {
    const members = rooms.get(projectId);
    if (!members) return;
    const raw = JSON.stringify(payload);
    for (const m of members) {
      if (m.ws !== exclude && m.ws.readyState === WebSocket.OPEN) {
        m.ws.send(raw);
      }
    }
  };

  const broadcastPresence = (projectId: string) => {
    const members = rooms.get(projectId);
    const list = members
      ? Array.from(members).map((m) => ({ clientId: m.clientId, displayName: m.displayName }))
      : [];
    broadcastRoom(projectId, { type: "presence:update", projectId, users: list });
  };

  wss.on("error", (err) => {
    console.error("[CNC-PRO] WebSocket server error:", err);
  });

  const aliveSockets = new WeakMap<WebSocket, boolean>();
  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (aliveSockets.get(client) === false) {
        client.terminate();
        continue;
      }
      aliveSockets.set(client, false);
      if (client.readyState === WebSocket.OPEN) client.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeat.unref();
  wss.on("close", () => clearInterval(heartbeat));

  httpServer.on("upgrade", (req, socket, head) => {
    socket.on("error", () => {});
    const urlPath = req.url?.split("?")[0] ?? "";
    if (urlPath !== "/ws") {
      // Do not hijack other upgrade paths (such as Vite dev channels)
      return;
    }
    if (!isAllowedUpgradeOrigin(req)) {
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    try {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", (ws) => {
    ws.on("error", () => {});
    aliveSockets.set(ws, true);
    ws.on("pong", () => aliveSockets.set(ws, true));
    let msgWindowStart = Date.now();
    let msgWindowCount = 0;
    const session: ClientSession = {
      ws,
      clientId: crypto.randomUUID().slice(0, 12),
      projectId: "default",
      displayName: "Designer",
    };

    const sendError = (error: string) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "session:error", error }));
      }
    };

    const joinRoom = (rawProjectId: string, displayName?: string) => {
      const targetRoomId = rawProjectId.trim().replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120) || "default";
      let nextSet = rooms.get(targetRoomId);
      if (nextSet && !nextSet.has(session) && nextSet.size >= MAX_ROOM_MEMBERS) {
        sendError("Project collaboration room is at full capacity");
        return false;
      }

      const prevSet = rooms.get(session.projectId);
      if (prevSet && session.projectId !== targetRoomId) {
        prevSet.delete(session);
        if (prevSet.size === 0) rooms.delete(session.projectId);
        else broadcastPresence(session.projectId);
      }

      session.projectId = targetRoomId;
      if (typeof displayName === "string" && displayName.trim()) {
        session.displayName = displayName.trim().slice(0, 60);
      }
      if (!nextSet) {
        nextSet = new Set();
        rooms.set(session.projectId, nextSet);
      }
      nextSet.add(session);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "session:ack", clientId: session.clientId, projectId: session.projectId }));
      }
      broadcastPresence(session.projectId);
      return true;
    };

    if (!joinRoom("default")) {
      ws.close(1013, "Server room capacity reached");
      return;
    }

    ws.on("message", (buf) => {
      try {
        const now = Date.now();
        if (now - msgWindowStart > RATE_LIMIT_WINDOW_MS) {
          msgWindowStart = now;
          msgWindowCount = 0;
        }
        if (++msgWindowCount > RATE_LIMIT_MAX_MSGS) {
          sendError("Rate limit exceeded — slowing down sync messages");
          return;
        }
        const byteSize = Buffer.isBuffer(buf)
          ? buf.byteLength
          : Array.isArray(buf)
            ? buf.reduce((s, b) => s + b.byteLength, 0)
            : (buf as ArrayBuffer).byteLength;
        if (byteSize > MAX_WS_PAYLOAD_BYTES) {
          sendError("Message payload exceeds 2MB limit");
          return;
        }

        const msg = JSON.parse(buf.toString()) as WsIncoming;
        if (!msg || typeof msg !== "object" || typeof msg.type !== "string") {
          sendError("Invalid message structure");
          return;
        }

        if (msg.type === "project:join" && typeof msg.projectId === "string") {
          joinRoom(msg.projectId, msg.displayName);
          return;
        }

        if (msg.type === "cabinet:update_params" && msg.cabinet && typeof msg.cabinet === "object") {
          const cab = migrateCabinet(msg.cabinet);
          const settings = msg.settings ? migrateSettings(msg.settings) : DEFAULT_SETTINGS;
          const parts = allParts([cab], settings);
          const issues = validateCabinet(cab, settings);
          const response = {
            type: "cabinet:recalculated",
            requestId: msg.requestId ?? "",
            projectId: session.projectId,
            senderId: session.clientId,
            senderName: session.displayName,
            updatedAt: typeof msg.updatedAt === "number" ? msg.updatedAt : Date.now(),
            baseHash: typeof msg.baseHash === "string" ? msg.baseHash.slice(0, 64) : undefined,
            cabinet: cab,
            partCount: parts.reduce((acc, p) => acc + p.qty, 0),
            holeCount: parts.reduce((acc, p) => acc + p.qty * p.holes.length, 0),
            issues,
          };
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(response));
          broadcastRoom(session.projectId, { ...response, type: "cabinet:remote_updated" }, ws);
          return;
        }

        if (msg.type === "room:move_cabinet" && msg.cabinet && typeof msg.cabinet === "object") {
          const cab = migrateCabinet(msg.cabinet);
          const snap = Math.max(5, Math.min(200, Number(msg.snapThresholdMm ?? 35) || 35));
          const dims = msg.room ? getRoomDimensions(msg.room) : { width: 3600, depth: 3000, height: 2400 };
          let x = cab.plan?.x ?? cab.layout?.x ?? 0;
          let z = cab.plan?.z ?? 0;
          const rotDeg = cab.plan?.rotDeg ?? 0;
          const swapped = Math.round(((rotDeg % 360 + 360) % 360) / 90) % 2 !== 0;
          const fw = swapped ? cab.depth : cab.width;
          const fd = swapped ? cab.width : cab.depth;

          if (Math.abs(x) <= snap) x = 0;
          if (Math.abs(z) <= snap) z = 0;
          if (Math.abs(dims.width - (x + fw)) <= snap) x = Math.max(0, dims.width - fw);
          if (Math.abs(dims.depth - (z + fd)) <= snap) z = Math.max(0, dims.depth - fd);

          const snapped = {
            type: "room:snapped",
            requestId: msg.requestId ?? "",
            projectId: session.projectId,
            senderId: session.clientId,
            cabinetId: cab.id,
            plan: { x: Math.round(x), z: Math.round(z), rotDeg },
          };
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(snapped));
          broadcastRoom(session.projectId, snapped, ws);
        }
      } catch {
        sendError("Invalid JSON message format");
      }
    });

    ws.on("close", () => {
      const set = rooms.get(session.projectId);
      if (set) {
        set.delete(session);
        if (set.size === 0) rooms.delete(session.projectId);
        else broadcastPresence(session.projectId);
      }
    });
  });

  return wss;
}
