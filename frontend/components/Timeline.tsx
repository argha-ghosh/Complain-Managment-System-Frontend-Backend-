"use client";

import { useEffect, useState } from "react";
import { AlarmClockPlus, Copy, RotateCcw, CheckCircle2, CircleDot, Flag, Sparkles, HardHat, ImageIcon, MessageSquareText, Star, type LucideIcon } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/roles";
import type { TimelineEvent } from "@/lib/types";
import { Alert, Skeleton, formatDate } from "@/components/ui";

const LOOK: Record<TimelineEvent["type"], { Icon: LucideIcon; tone: string }> = {
    created: { Icon: Flag, tone: "bg-sky-50 text-sky-600 ring-sky-200" },
    status: { Icon: CircleDot, tone: "bg-indigo-50 text-indigo-600 ring-indigo-200" },
    assigned: { Icon: HardHat, tone: "bg-amber-50 text-amber-600 ring-amber-200" },
    priority: { Icon: Flag, tone: "bg-rose-50 text-rose-600 ring-rose-200" },
    note: { Icon: MessageSquareText, tone: "bg-slate-100 text-slate-600 ring-slate-200" },
    photo: { Icon: ImageIcon, tone: "bg-violet-50 text-violet-600 ring-violet-200" },
    feedback: { Icon: Star, tone: "bg-amber-50 text-amber-500 ring-amber-200" },
    escalated: { Icon: AlarmClockPlus, tone: "bg-red-50 text-red-600 ring-red-200" },
    ai: { Icon: Sparkles, tone: "bg-violet-50 text-violet-600 ring-violet-200" },
    duplicate: { Icon: Copy, tone: "bg-slate-100 text-slate-600 ring-slate-200" },
    reopened: { Icon: RotateCcw, tone: "bg-red-50 text-red-600 ring-red-200" },
};

/** Who did what and when, oldest first. `refreshKey` reloads it after a change. */
export default function Timeline({ complaintId, refreshKey = 0 }: { complaintId: number; refreshKey?: number }) {
    const [events, setEvents] = useState<TimelineEvent[] | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        api.get<TimelineEvent[]>(`/complaints/${complaintId}/timeline`)
            .then((res) => setEvents(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load the history.")));
    }, [complaintId, refreshKey]);

    if (error) return <Alert kind="error">{error}</Alert>;
    if (!events) {
        return (
            <div className="space-y-4" role="status">
                <span className="sr-only">Loading history…</span>
                {[0, 1, 2].map((i) => (
                    <div key={i} className="flex gap-3">
                        <Skeleton className="w-8 h-8 !rounded-full shrink-0" />
                        <div className="flex-1 space-y-2 pt-1"><Skeleton className="h-3.5 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
                    </div>
                ))}
            </div>
        );
    }
    if (!events.length) return <p className="text-sm text-slate-500">No history yet. Changes are recorded from now on.</p>;

    return (
        <ol className="relative">
            {events.map((e, i) => {
                const { Icon, tone } = e.type === "status" && /Resolved/.test(e.message) ? { Icon: CheckCircle2, tone: "bg-brand-50 text-brand-600 ring-brand-200" } : LOOK[e.type] ?? LOOK.note;
                const last = i === events.length - 1;
                return (
                    <li key={e.id} className="relative flex gap-3 pb-5 last:pb-0">
                        {!last && <span className="absolute left-4 top-9 bottom-0 w-px bg-slate-200" aria-hidden />}
                        <span className={`relative w-8 h-8 shrink-0 rounded-full ring-1 flex items-center justify-center ${tone}`}>
                            <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 pt-0.5">
                            <p className={`text-sm text-slate-800 ${e.type === "note" ? "whitespace-pre-line" : "font-semibold"}`}>
                                {e.type === "note" ? <>&ldquo;{e.message}&rdquo;</> : e.message}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                                {e.actorName ? `${e.actorName}${e.actorRole ? ` · ${ROLE_LABEL[e.actorRole]}` : ""}` : e.actorRole ? ROLE_LABEL[e.actorRole] : "System"} · {formatDate(e.createdAt)}
                            </p>
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}
