"use client";

import { useEffect, useRef } from "react";
import type { Socket } from "socket.io-client";
import { API_URL } from "./api";

export type ChatMessage = { id: number; complaintId: number; senderRole: string; senderId: number; senderName: string; body: string; createdAt: string };
type Events = {
    notification: { title: string; message: string; link?: string };
    "complaint:updated": { complaintId: number; type: string };
    "chat:message": { complaintId: number; message: ChatMessage };
    "waterlog:changed": { id: number };
};
export type RealtimeEvent = keyof Events;

let socket: Socket | null = null;
let socketToken: string | null = null;
let connecting: Promise<Socket | null> | null = null;

/** One shared connection per signed-in token; null when signed out. */
function getSocket(): Promise<Socket | null> {
    const token = localStorage.getItem("token");
    if (!token) {
        socket?.disconnect();
        socket = null;
        socketToken = null;
        return Promise.resolve(null);
    }
    if (socket && socketToken === token) return Promise.resolve(socket);
    if (connecting && socketToken === token) return connecting;
    socket?.disconnect();
    socketToken = token;
    connecting = import("socket.io-client").then(({ io }) => {
        socket = io(API_URL, { auth: { token }, transports: ["websocket", "polling"], reconnectionDelayMax: 15_000 });
        connecting = null;
        return socket;
    });
    return connecting;
}

/** Calls `handler` whenever the server pushes `event` to this user. */
export function useRealtime<E extends RealtimeEvent>(event: E, handler: (data: Events[E]) => void) {
    const latest = useRef(handler);
    useEffect(() => {
        latest.current = handler;
    });
    useEffect(() => {
        let s: Socket | null = null;
        let cancelled = false;
        const listener = (data: Events[E]) => latest.current(data);
        getSocket().then((sock) => {
            if (cancelled || !sock) return;
            s = sock;
            s.on(event as string, listener as (d: unknown) => void);
        });
        return () => {
            cancelled = true;
            s?.off(event as string, listener as (d: unknown) => void);
        };
    }, [event]);
}

/** Reloads a page's data when its complaint changes elsewhere (status, assignment, priority…). */
export function useComplaintUpdates(complaintId: number | null | undefined, reload: () => void) {
    useRealtime("complaint:updated", (e) => {
        if (complaintId == null || e.complaintId === complaintId) reload();
    });
}

export function disconnectRealtime() {
    socket?.disconnect();
    socket = null;
    socketToken = null;
}
