"use client";

import { useEffect, useState, type ReactNode } from "react";
import api from "@/lib/api";
import { Avatar, Badge, Card } from "@/components/ui";

/** Avatar, name and role, used at the top of every profile page. */
export function ProfileHero({ name, role, photo, meta, action, children }: { name: string; role: string; photo?: string | null; meta?: ReactNode; action?: ReactNode; children?: ReactNode }) {
    return (
        <Card className="!p-0 overflow-hidden">
            <div className="px-6 sm:px-8 py-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <Avatar name={name} src={photo} size="w-16 h-16 text-xl" />
                    {action}
                </div>
                <h1 className="mt-4 font-display text-3xl font-bold text-slate-900">{name}</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                    <Badge tone="brand">{role}</Badge>
                    {meta}
                </div>
                {children}
            </div>
        </Card>
    );
}

export function DetailList({ children }: { children: ReactNode }) {
    return <dl className="divide-y divide-slate-100">{children}</dl>;
}

export function DetailRow({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-4 py-3.5">
            <dt className="flex items-center gap-2 text-sm text-slate-500 shrink-0 [&>svg]:w-4 [&>svg]:h-4">
                {icon}
                {label}
            </dt>
            <dd className="text-sm font-semibold text-slate-800 min-w-0 break-words text-right">{value || <span className="font-normal text-slate-400">Not set</span>}</dd>
        </div>
    );
}

/**
 * Loads an image from an endpoint that needs the sign-in token (an <img> tag can't send it)
 * and returns a temporary object URL. Change `version` to reload it.
 */
export function useAuthedImage(path: string | null, version = 0): { url: string | null; loading: boolean } {
    const [state, setState] = useState<{ key: string; url: string | null } | null>(null);
    const key = `${path}|${version}`;

    useEffect(() => {
        if (!path) return;
        let objectUrl: string | null = null;
        let cancelled = false;
        api.get(path, { responseType: "blob" })
            .then((res) => {
                if (cancelled) return;
                objectUrl = URL.createObjectURL(res.data as Blob);
                setState({ key, url: objectUrl });
            })
            .catch(() => !cancelled && setState({ key, url: null }));
        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [path, key]);

    if (!path) return { url: null, loading: false };
    return { url: state?.key === key ? state.url : null, loading: state?.key !== key };
}
