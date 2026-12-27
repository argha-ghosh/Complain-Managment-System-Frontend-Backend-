"use client";

import { useEffect, useState } from "react";
import api from "./api";

/** What the server has switched on (no secrets). */
export type PublicConfig = {
    googleClientId: string | null;
    emailEnabled: boolean;
    smsEnabled?: boolean;
    emailVerificationRequired: boolean;
    aiEnabled: boolean;
};

const OFF: PublicConfig = { googleClientId: null, emailEnabled: false, emailVerificationRequired: false, aiEnabled: false };
let pending: Promise<PublicConfig> | null = null;

export function loadPublicConfig(): Promise<PublicConfig> {
    pending ??= api
        .get<PublicConfig>("/account/config")
        .then((r) => r.data)
        .catch(() => {
            pending = null;
            return OFF;
        });
    return pending;
}

export function usePublicConfig(): PublicConfig | null {
    const [config, setConfig] = useState<PublicConfig | null>(null);
    useEffect(() => {
        let alive = true;
        loadPublicConfig().then((c) => alive && setConfig(c));
        return () => {
            alive = false;
        };
    }, []);
    return config;
}

/** The signed-in person's own security settings. */
export type AccountInfo = {
    role: string;
    email: string;
    emailVerified: boolean;
    verificationRequired: boolean;
    hasPassword: boolean;
    googleLinked: boolean;
    emailNotifications: boolean;
    lastLoginAt: string | null;
    lastLoginIp: string | null;
    emailEnabled: boolean;
    /** Citizens only: texts can be sent from this server */
    smsEnabled: boolean;
    /** Confirmed mobile, e.g. "01712-345678" */
    phone: string | null;
    smsNotifications: boolean;
};

/** Same rule as the backend: at least 8 characters with letters and numbers. */
export function passwordProblem(password: string): string | null {
    if (password.length < 8) return "Use at least 8 characters.";
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Use both letters and numbers.";
    return null;
}
