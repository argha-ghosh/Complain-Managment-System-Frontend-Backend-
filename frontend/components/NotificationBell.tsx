"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BellOff, CheckCheck, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { Spinner } from "@/components/ui";
import { toast } from "@/components/feedback";
import { useRealtime } from "@/lib/realtime";

type Notification = { id: number; title: string; message: string; link?: string | null; read: boolean; createdAt: string };

// Live pushes arrive over the socket; polling is only the fallback
const POLL_MS = 120_000;

export function timeAgo(value: string) {
    const s = Math.round((Date.now() - new Date(value).getTime()) / 1000);
    if (s < 60) return "just now";
    const m = Math.round(s / 60);
    if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} h ago`;
    const d = Math.round(h / 24);
    if (d < 7) return `${d} d ago`;
    return new Date(value).toLocaleDateString("en-GB", { dateStyle: "medium" });
}

/** Navbar bell: unread count, a dropdown list, mark as read. Updates live, and polls every 2 min as a fallback. */
export default function NotificationBell({ align = "right" }: { align?: "left" | "right" }) {
    const router = useRouter();
    const pathname = usePathname();
    const [items, setItems] = useState<Notification[] | null>(null);
    const [unread, setUnread] = useState(0);
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const lastUnread = useRef<number | null>(null);

    const load = useCallback(() => {
        api.get<{ items: Notification[]; unread: number }>("/notifications", { params: { limit: 20 } })
            .then(({ data }) => {
                // A toast when something new arrives while the page is open
                if (lastUnread.current !== null && data.unread > lastUnread.current && data.items[0] && !data.items[0].read) {
                    toast.info(data.items[0].title);
                }
                lastUnread.current = data.unread;
                setItems(data.items);
                setUnread(data.unread);
            })
            .catch(() => setItems((i) => i ?? []));
    }, []);

    useEffect(() => {
        const timer = setInterval(() => document.visibilityState === "visible" && load(), POLL_MS);
        const onFocus = () => load();
        window.addEventListener("focus", onFocus);
        return () => {
            clearInterval(timer);
            window.removeEventListener("focus", onFocus);
        };
    }, [load]);

    // Pushed by the server the moment something happens
    useRealtime("notification", load);

    // The workspace stays mounted while you move between pages: refresh on each page change
    useEffect(load, [pathname, load]);

    // Close on outside click or Escape
    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    function openItem(n: Notification) {
        if (!n.read) {
            setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, read: true } : x)) ?? null);
            setUnread((u) => Math.max(0, u - 1));
            lastUnread.current = Math.max(0, (lastUnread.current ?? 1) - 1);
            api.patch(`/notifications/${n.id}/read`).catch(() => {});
        }
        setOpen(false);
        if (n.link) router.push(n.link);
    }

    function markAll() {
        api.patch("/notifications/read-all").then(() => {
            setItems((list) => list?.map((x) => ({ ...x, read: true })) ?? null);
            setUnread(0);
            lastUnread.current = 0;
        });
    }

    function clearRead() {
        api.delete("/notifications/read").then(() => setItems((list) => list?.filter((x) => !x.read) ?? null));
    }

    return (
        <div ref={box} className="relative">
            <button
                type="button"
                onClick={() => {
                    setOpen((o) => !o);
                    if (!open) load();
                }}
                aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
                aria-expanded={open}
                aria-haspopup="true"
                className="relative w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
            >
                <Bell className={`w-[18px] h-[18px] ${unread ? "origin-top animate-wiggle" : ""}`} />
                {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-[18px] text-center ring-2 ring-surface tabular-nums">
                        {unread > 99 ? "99+" : unread}
                    </span>
                )}
            </button>

            {open && (
                <div
                    className={`absolute max-sm:fixed max-sm:inset-x-3 max-sm:top-14 z-50 mt-2 sm:w-96 ${align === "right" ? "sm:right-0" : "sm:left-0"} rounded-2xl bg-surface shadow-lift ring-1 ring-slate-200 overflow-hidden animate-fade-up`}
                    role="dialog"
                    aria-label="Notifications"
                >
                    <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100">
                        <p className="font-bold text-slate-900">Notifications</p>
                        <div className="flex gap-1">
                            {unread > 0 && (
                                <button onClick={markAll} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50">
                                    <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                                </button>
                            )}
                            {items?.some((n) => n.read) && (
                                <button onClick={clearRead} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100" title="Remove read notifications">
                                    <Trash2 className="w-3.5 h-3.5" /> Clear read
                                </button>
                            )}
                        </div>
                    </div>
                    <div className="max-h-[26rem] overflow-y-auto">
                        {items === null && (
                            <div className="flex justify-center py-10 text-slate-400"><Spinner /></div>
                        )}
                        {items?.length === 0 && (
                            <div className="flex flex-col items-center gap-2 py-10 text-sm text-slate-500">
                                <BellOff className="w-6 h-6 text-slate-300" /> You&apos;re all caught up.
                            </div>
                        )}
                        {items?.map((n) => (
                            <button
                                key={n.id}
                                onClick={() => openItem(n)}
                                className={`w-full text-left flex gap-3 px-4 py-3 border-b border-slate-100 last:border-0 transition hover:bg-slate-50 ${n.read ? "" : "bg-brand-50/40"}`}
                            >
                                <span className={`mt-1.5 w-2 h-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-brand-500"}`} aria-hidden />
                                <span className="min-w-0 flex-1">
                                    <span className={`block text-sm ${n.read ? "font-medium text-slate-700" : "font-bold text-slate-900"}`}>{n.title}</span>
                                    <span className="block text-sm text-slate-500 line-clamp-2">{n.message}</span>
                                    <span className="block mt-1 text-xs text-slate-400">{timeAgo(n.createdAt)}</span>
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
