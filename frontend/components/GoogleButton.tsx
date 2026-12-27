"use client";

import { useEffect, useRef, useState } from "react";
import api, { apiErrorMessage, saveSession, type Role, type SessionUser } from "@/lib/api";
import { homeAfterSignIn } from "@/lib/roles";
import { usePublicConfig } from "@/lib/account";
import { useTheme } from "@/components/theme";

type GoogleId = {
    initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string; context?: string }) => void;
    renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
};
declare global {
    interface Window {
        google?: { accounts: { id: GoogleId } };
    }
}

let scriptLoad: Promise<void> | null = null;
function loadGoogleScript(): Promise<void> {
    scriptLoad ??= new Promise<void>((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://accounts.google.com/gsi/client";
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => {
            scriptLoad = null;
            reject(new Error("Google sign-in could not load"));
        };
        document.head.appendChild(s);
    });
    return scriptLoad;
}

/**
 * "Sign in with Google". Citizens get an account on first use; officers, engineers
 * and admins must already have one with the same Gmail address.
 */
export default function GoogleButton({ role, mode = "signin", onError }: { role: Role; mode?: "signin" | "signup"; onError: (message: string) => void }) {
    const config = usePublicConfig();
    const box = useRef<HTMLDivElement>(null);
    const [busy, setBusy] = useState(false);
    const theme = useTheme();
    const clientId = config?.googleClientId;

    useEffect(() => {
        if (!clientId || !box.current) return;
        let cancelled = false;
        const el = box.current;
        loadGoogleScript()
            .then(() => {
                if (cancelled || !window.google) return;
                const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
                window.google.accounts.id.initialize({
                    client_id: clientId,
                    context: mode === "signup" ? "signup" : "signin",
                    callback: ({ credential }) => {
                        setBusy(true);
                        api.post<{ token: string; user: SessionUser; role: Role }>("/account/google", { role, credential })
                            .then((res) => {
                                saveSession(res.data.token, res.data.user, role);
                                window.location.href = homeAfterSignIn(role, window.location.search);
                            })
                            .catch((err) => {
                                setBusy(false);
                                onError(apiErrorMessage(err, "Google sign-in did not work. Try again."));
                            });
                    },
                });
                el.replaceChildren();
                window.google.accounts.id.renderButton(el, {
                    theme: dark ? "filled_black" : "outline",
                    size: "large",
                    shape: "pill",
                    text: mode === "signup" ? "signup_with" : "signin_with",
                    width: Math.min(400, el.clientWidth || 320),
                    logo_alignment: "center",
                });
            })
            .catch(() => !cancelled && onError("Google sign-in could not load. Check your connection."));
        return () => {
            cancelled = true;
        };
    }, [clientId, role, mode, theme, onError]);

    if (!clientId) return null;
    return (
        <div className="space-y-4">
            <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                or
                <span className="h-px flex-1 bg-slate-200" />
            </div>
            <div className={`flex justify-center min-h-[44px] ${busy ? "opacity-50 pointer-events-none" : ""}`} ref={box} aria-busy={busy} />
            {role !== "citizen" && mode === "signin" && (
                <p className="text-center text-xs text-slate-500">Works if your {role === "admin" ? "admin" : role === "zone_officer" ? "officer" : "engineer"} account uses the same Google email.</p>
            )}
        </div>
    );
}
