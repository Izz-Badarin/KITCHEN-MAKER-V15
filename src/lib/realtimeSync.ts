import { useCallback, useEffect, useRef, useState } from "react";
import type { Cabinet, RoomConfig, Settings } from "../types";

export interface PresenceUser {
  clientId: string;
  displayName: string;
}

export interface RemoteCabinetMeta {
  senderId?: string;
  senderName: string;
  updatedAt: number;
  baseHash?: string;
}

export function cabinetRevisionHash(cab: Cabinet): string {
  return `${cab.name}|${cab.width}x${cab.height}x${cab.depth}|q${cab.qty ?? 1}|${cab.type}|${cab.rows?.length ?? 0}`;
}

export function useRealtimeSync(
  projectId: string,
  displayName: string,
  onRemoteCabinetUpdate?: (cabinet: Cabinet, meta: RemoteCabinetMeta) => void,
  onRemoteRoomSnap?: (cabinetId: string, plan: { x: number; z: number; rotDeg: number }) => void,
) {
  const wsRef = useRef<WebSocket | null>(null);
  const isRemoteUpdateRef = useRef(false);
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState<PresenceUser[]>([]);
  const [lastSyncMs, setLastSyncMs] = useState<number | null>(null);
  const lastSendTimeRef = useRef<number>(0);
  const onCabRef = useRef(onRemoteCabinetUpdate);
  const onSnapRef = useRef(onRemoteRoomSnap);
  onCabRef.current = onRemoteCabinetUpdate;
  onSnapRef.current = onRemoteRoomSnap;

  useEffect(() => {
    if (typeof window === "undefined" || window.location.protocol === "file:") return;
    let closedByEffect = false;
    let everConnected = false;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const connect = () => {
      if (closedByEffect) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        everConnected = true;
        attempt = 0;
        setConnected(true);
        ws.send(JSON.stringify({ type: "project:join", projectId, displayName }));
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data as string);
          if (msg.type === "presence:update" && Array.isArray(msg.users)) {
            setPresence(msg.users);
          } else if (msg.type === "cabinet:recalculated") {
            if (lastSendTimeRef.current > 0) {
              setLastSyncMs(Math.max(1, Math.round(performance.now() - lastSendTimeRef.current)));
            }
          } else if (msg.type === "cabinet:remote_updated" && msg.cabinet && onCabRef.current) {
            isRemoteUpdateRef.current = true;
            try {
              onCabRef.current(msg.cabinet as Cabinet, {
                senderId: typeof msg.senderId === "string" ? msg.senderId : undefined,
                senderName: typeof msg.senderName === "string" && msg.senderName.trim() ? msg.senderName : "Collaborator",
                updatedAt: typeof msg.updatedAt === "number" ? msg.updatedAt : Date.now(),
                baseHash: typeof msg.baseHash === "string" ? msg.baseHash : undefined,
              });
            } finally {
              isRemoteUpdateRef.current = false;
            }
          } else if (msg.type === "room:snapped" && msg.cabinetId && msg.plan && onSnapRef.current) {
            isRemoteUpdateRef.current = true;
            try {
              onSnapRef.current(msg.cabinetId as string, msg.plan as { x: number; z: number; rotDeg: number });
            } finally {
              isRemoteUpdateRef.current = false;
            }
          }
        } catch {}
      };

      ws.onclose = () => {
        setConnected(false);
        wsRef.current = null;
        if (!closedByEffect && (everConnected || attempt < 4)) {
          const base = Math.min(15000, 600 * Math.pow(1.7, attempt++));
          const jitter = Math.floor(Math.random() * 400);
          reconnectTimer = window.setTimeout(connect, base + jitter);
        }
      };

      ws.onerror = () => {
        // Handled by onclose reconnect backoff
      };
    };

    const scheduleReconnectNow = () => {
      if (closedByEffect) return;
      if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
        return;
      }
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      attempt = 0;
      connect();
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") scheduleReconnectNow();
    };

    connect();
    window.addEventListener("online", scheduleReconnectNow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      closedByEffect = true;
      window.removeEventListener("online", scheduleReconnectNow);
      document.removeEventListener("visibilitychange", onVisibility);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [projectId, displayName]);

  const pendingCabTimersRef = useRef<Map<string, number>>(new Map());
  const pendingRoomTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const cabTimers = pendingCabTimersRef.current;
    const roomTimers = pendingRoomTimersRef.current;
    return () => {
      cabTimers.forEach((t) => window.clearTimeout(t));
      cabTimers.clear();
      roomTimers.forEach((t) => window.clearTimeout(t));
      roomTimers.clear();
    };
  }, [projectId]);

  const emitCabinetParams = useCallback((cabinet: Cabinet, settings?: Partial<Settings>) => {
    if (isRemoteUpdateRef.current) return;
    const prev = pendingCabTimersRef.current.get(cabinet.id);
    if (prev !== undefined) window.clearTimeout(prev);
    const timer = window.setTimeout(() => {
      pendingCabTimersRef.current.delete(cabinet.id);
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      lastSendTimeRef.current = performance.now();
      ws.send(
        JSON.stringify({
          type: "cabinet:update_params",
          requestId: `${cabinet.id}-${Date.now()}`,
          projectId,
          cabinet,
          settings,
          updatedAt: Date.now(),
          baseHash: cabinetRevisionHash(cabinet),
        }),
      );
    }, 120);
    pendingCabTimersRef.current.set(cabinet.id, timer);
  }, [projectId]);

  const emitRoomMove = useCallback((cabinet: Cabinet, room?: RoomConfig) => {
    if (isRemoteUpdateRef.current) return;
    const prev = pendingRoomTimersRef.current.get(cabinet.id);
    if (prev !== undefined) window.clearTimeout(prev);
    const timer = window.setTimeout(() => {
      pendingRoomTimersRef.current.delete(cabinet.id);
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(
        JSON.stringify({
          type: "room:move_cabinet",
          requestId: `${cabinet.id}-${Date.now()}`,
          projectId,
          cabinet,
          room,
        }),
      );
    }, 100);
    pendingRoomTimersRef.current.set(cabinet.id, timer);
  }, [projectId]);

  return { connected, presence, lastSyncMs, emitCabinetParams, emitRoomMove };
}
