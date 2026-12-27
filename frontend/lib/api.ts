"use client";

import axios from "axios";
import { ROLE_HOME, ROLE_LOGIN, type Role } from "./roles";

export { ROLE_HOME, ROLE_LOGIN, ROLE_LABEL, type Role } from "./roles";

export const API_URL = process.env.NEXT_PUBLIC_API_ENDPOINT || "http://localhost:3000";

export type SessionUser = { id: number; name?: string; email: string };

/** Axios instance for browser code: adds the JWT and logs out on 401. */
const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const hadToken = typeof window !== "undefined" && !!localStorage.getItem("token");
        if (error?.response?.status === 401 && hadToken) {
            // Token expired or invalid — clear the session and go to that role's login
            const role = getSessionRole();
            clearSession();
            window.location.href = role ? ROLE_LOGIN[role] : "/";
        }
        return Promise.reject(error);
    },
);

export default api;

/** Seconds until the JWT expires (falls back to 1 hour). */
function tokenLifetime(token: string): number {
    try {
        const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        const seconds = Math.floor(payload.exp - Date.now() / 1000);
        if (seconds > 0) return seconds;
    } catch {
        /* not a readable JWT */
    }
    return 3600;
}

/** Save a login: localStorage for API calls + navbar, cookies for the proxy and server pages. */
export function saveSession(token: string, user: SessionUser, role: Role) {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
    localStorage.setItem("role", role);
    const maxAge = tokenLifetime(token);
    document.cookie = `token=${token}; path=/; max-age=${maxAge}; SameSite=Lax`;
    document.cookie = `role=${role}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

export function clearSession() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("role");
    document.cookie = "token=; path=/; max-age=0";
    document.cookie = "role=; path=/; max-age=0";
}

export function getSessionUser(): SessionUser | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = localStorage.getItem("user");
        return raw ? (JSON.parse(raw) as SessionUser) : null;
    } catch {
        return null;
    }
}

export function getSessionRole(): Role | null {
    if (typeof window === "undefined") return null;
    const role = localStorage.getItem("role");
    return role && role in ROLE_HOME ? (role as Role) : null;
}

/** Turn a NestJS error response into a readable message. */
export function apiErrorMessage(error: unknown, fallback: string): string {
    if (axios.isAxiosError(error)) {
        if (!error.response) {
            return "Cannot reach the server. Is the backend running on " + API_URL + "?";
        }
        const data = error.response.data as { message?: string | string[]; statusCode?: number } | undefined;
        // Every NestJS error body carries statusCode. A 404 without it came from some
        // other program listening on the backend's port, not from this backend.
        if (error.response.status === 404 && (!data || typeof data !== "object" || data.statusCode === undefined)) {
            return "Another program is answering at " + API_URL + " instead of this project's backend. Stop the other program using that port, then restart the backend.";
        }
        const msg = data?.message;
        if (Array.isArray(msg) && msg.length) return msg[0];
        if (typeof msg === "string" && msg) return msg;
    }
    return fallback;
}

/** URL of a file the backend stored under ./uploads (e.g. "uploads/complaints/x.jpg"). */
export function uploadUrl(path?: string | null): string | null {
    if (!path) return null;
    return `${API_URL}/${path.replace(/^\/?uploads\//, "")}`;
}

/** Change the stored user (e.g. after a name change) and refresh everything that shows it. */
export function updateSessionUser(changes: Partial<SessionUser>) {
    const user = getSessionUser();
    if (!user) return;
    localStorage.setItem("user", JSON.stringify({ ...user, ...changes }));
    // useSessionUser listens for storage events; this tab doesn't get one on its own
    window.dispatchEvent(new StorageEvent("storage", { key: "user" }));
}
