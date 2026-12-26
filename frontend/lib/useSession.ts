"use client";

import { useMemo, useSyncExternalStore } from "react";
import { ROLE_HOME, type Role } from "./roles";
import type { SessionUser } from "./api";

// Re-render when another tab logs in or out
function subscribe(onChange: () => void) {
    window.addEventListener("storage", onChange);
    return () => window.removeEventListener("storage", onChange);
}

function useStored(key: string): string | null {
    return useSyncExternalStore(
        subscribe,
        () => localStorage.getItem(key),
        () => null, // server render: nobody is logged in
    );
}

/** The logged-in user from localStorage, or null (also null during server render). */
export function useSessionUser(): SessionUser | null {
    const raw = useStored("user");
    return useMemo(() => {
        if (!raw) return null;
        try {
            return JSON.parse(raw) as SessionUser;
        } catch {
            return null;
        }
    }, [raw]);
}

/** The logged-in role, or null. */
export function useSessionRole(): Role | null {
    const role = useStored("role");
    return role && role in ROLE_HOME ? (role as Role) : null;
}

/** Whether a token is stored. */
export function useHasToken(): boolean {
    return !!useStored("token");
}
