"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRealtime } from "@/lib/realtime";
import { ArrowRight, Camera, CheckCircle2, ClipboardList, HardHat, MapPin, MessageSquare, Pin, Wrench } from "lucide-react";
import api, { apiErrorMessage, uploadUrl } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import type { Assignment } from "@/lib/types";
import { Alert, Card, EmptyState, PageHeader, PageShell, StatCard, StatusBadge, Tabs, formatDate } from "@/components/ui";
import { DueChip, PriorityBadge } from "@/components/Priority";

const FILTERS = ["Open", "Assigned", "In Progress", "Resolved", "All"];

export default function FieldEngineerDashboard() {
    const me = useSessionUser();
    const [assignments, setAssignments] = useState<Assignment[] | null>(null);
    const [error, setError] = useState("");
    const [filter, setFilter] = useState("Open");

    const myId = me?.id;
    const load = useCallback(() => {
        if (!myId) return;
        api.get<Assignment[]>(`/field-engineer/${myId}/complaints`)
            .then((res) => setAssignments(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load your assignments.")));
    }, [myId]);
    useEffect(load, [load]);
    // Changes made by officers or engineers appear without a refresh
    useRealtime("complaint:updated", load);

    const matches = (a: Assignment, f: string) => (f === "All" ? true : f === "Open" ? a.status !== "Resolved" : a.status === f);
    const count = (f: string) => assignments?.filter((a) => matches(a, f)).length ?? 0;
    const visible = (assignments ?? []).filter((a) => matches(a, filter));

    return (
        <PageShell>
            <PageHeader
                eyebrow="Field engineer"
                icon={<HardHat />}
                title={`Hello${me?.name ? `, ${me.name.split(" ")[0]}` : ""}`}
                subtitle="Your repair jobs, newest first."
            />

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <StatCard icon={<ClipboardList />} label="All jobs" value={assignments ? count("All") : "…"} tone="slate" />
                <StatCard icon={<Pin />} label="Not started" value={assignments ? count("Assigned") : "…"} tone="sky" />
                <StatCard icon={<Wrench />} label="In progress" value={assignments ? count("In Progress") : "…"} tone="indigo" />
                <StatCard icon={<CheckCircle2 />} label="Resolved" value={assignments ? count("Resolved") : "…"} tone="brand" />
            </div>

            <Alert kind="error">{error}</Alert>

            {assignments && assignments.length > 0 && (
                <div className="mb-5 overflow-x-auto">
                    <Tabs value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ value: f, label: f, count: count(f) }))} />
                </div>
            )}

            {assignments === null && !error && <Card><EmptyState loading>Loading your jobs…</EmptyState></Card>}
            {assignments?.length === 0 && (
                <Card>
                    <EmptyState icon={<HardHat />}>No jobs assigned to you yet. A zone officer will assign you when a complaint comes in.</EmptyState>
                </Card>
            )}
            {assignments && assignments.length > 0 && visible.length === 0 && (
                <Card><EmptyState icon={<CheckCircle2 />}>Nothing here — all caught up.</EmptyState></Card>
            )}

            <ul className="grid md:grid-cols-2 gap-4">
                {visible.map((a) => {
                    const img = uploadUrl(a.complaint?.imageUrl);
                    return (
                        <li key={a.assignmentId}>
                            <Link
                                href={`/field-engineer/assignments/${a.assignmentId}`}
                                className="group flex h-full flex-col overflow-hidden rounded-2xl bg-surface ring-1 ring-slate-200 shadow-soft transition hover:-translate-y-0.5 hover:ring-brand-300 hover:shadow-lift"
                            >
                                {img ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={img} alt="" className="h-36 w-full object-cover" />
                                ) : (
                                    <div className="h-1 bg-slate-200" />
                                )}
                                <div className="flex flex-1 flex-col p-5">
                                    <div className="flex items-start justify-between gap-3">
                                        <p className="text-xs font-semibold text-slate-400">Job #{a.assignmentId}</p>
                                        <StatusBadge status={a.status} />
                                    </div>
                                    {a.complaint && (a.complaint.priority === "High" || a.complaint.priority === "Urgent" || a.complaint.dueDate) && a.status !== "Resolved" && (
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                            {(a.complaint.priority === "High" || a.complaint.priority === "Urgent") && <PriorityBadge priority={a.complaint.priority} />}
                                            <DueChip complaint={a.complaint} />
                                        </div>
                                    )}
                                    <h3 className="mt-1 font-bold text-slate-900">{a.complaint?.title ?? `Complaint #${a.complaintId}`}</h3>
                                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                                        <MapPin className="w-4 h-4 shrink-0" />
                                        {a.complaint ? `${a.complaint.zone} · ${a.complaint.ward}` : "Complaint removed"}
                                    </p>
                                    {a.notes && <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-800 line-clamp-2">{a.notes}</p>}
                                    <div className="mt-auto pt-4 flex items-center justify-between text-xs text-slate-500">
                                        <span className="flex items-center gap-3">
                                            <span className="inline-flex items-center gap-1"><Camera className="w-3.5 h-3.5" /> {a.photos?.length ?? 0}</span>
                                            <span className="inline-flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" /> {a.comments?.length ?? 0}</span>
                                            <span>{formatDate(a.createdAt)}</span>
                                        </span>
                                        <ArrowRight className="w-4 h-4 text-slate-300 transition group-hover:text-brand-600 group-hover:translate-x-0.5" />
                                    </div>
                                </div>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </PageShell>
    );
}
