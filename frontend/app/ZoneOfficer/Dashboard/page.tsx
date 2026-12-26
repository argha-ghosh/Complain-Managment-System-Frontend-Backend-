"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, ClipboardList, Clock, FilePlus2, HardHat, MapPin, Users, Wrench } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import type { Assignment, CitizenComplaint } from "@/lib/types";
import { Alert, Card, CardTitle, EmptyState, IconTile, PageHeader, PageShell, StatCard, StatusBadge, formatDate } from "@/components/ui";

type FieldReport = { complaintId: number; zoneName?: string; areaName?: string; status?: string };

const ACTIONS = [
    { href: "/ZoneOfficer/CitizenComplaints", Icon: ClipboardList, title: "Review citizen complaints", text: "Change status and assign engineers" },
    { href: "/ZoneOfficer/Complaint/CreateComplain", Icon: FilePlus2, title: "Log a field report", text: "Record a problem you found yourself" },
    { href: "/ZoneOfficer/Complaint/EditComplain", Icon: MapPin, title: "My field reports", text: "Update or remove your reports" },
    { href: "/ZoneOfficer", Icon: Users, title: "Officer directory", text: "See every zone officer" },
];

export default function ZoneOfficerDashboard() {
    const me = useSessionUser();
    const [complaints, setComplaints] = useState<CitizenComplaint[] | null>(null);
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [reports, setReports] = useState<FieldReport[]>([]);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!me?.id) return;
        Promise.all([
            api.get<CitizenComplaint[]>("/citizen/complaints/all"),
            api.get<Assignment[]>("/field-engineer/assignments/all"),
            api.get<FieldReport[]>(`/zone-officer/officer/${me.id}/complaints`),
        ])
            .then(([c, a, r]) => {
                setComplaints(c.data);
                setAssignments(a.data);
                setReports(r.data);
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not load the dashboard.")));
    }, [me?.id]);

    const count = (s: string) => complaints?.filter((c) => c.status === s).length ?? 0;
    const assigned = new Set(assignments.map((a) => a.complaintId));
    const needsEngineer = (complaints ?? []).filter((c) => c.status !== "Resolved" && c.status !== "Rejected" && !assigned.has(c.complaintId));
    const activeJobs = assignments.filter((a) => a.status !== "Resolved");

    return (
        <PageShell>
            <PageHeader
                eyebrow="Zone officer"
                icon={<ClipboardList />}
                title={me?.name ? `Good to see you, ${me.name.split(" ")[0]}` : "Dashboard"}
                subtitle="Here's what needs your attention today."
            />
            <Alert kind="error">{error}</Alert>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <StatCard label="Waiting for review" value={complaints ? count("Pending") : "…"} icon={<Clock />} tone="amber" />
                <StatCard label="Being repaired" value={complaints ? count("In Progress") : "…"} icon={<Wrench />} tone="indigo" />
                <StatCard label="Resolved" value={complaints ? count("Resolved") : "…"} icon={<CheckCircle2 />} tone="brand" />
                <StatCard label="My field reports" value={complaints ? reports.length : "…"} icon={<MapPin />} tone="sky" />
            </div>

            <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
                <Card>
                    <CardTitle
                        icon={<HardHat />}
                        action={
                            <Link href="/ZoneOfficer/CitizenComplaints" className="text-sm font-semibold text-brand-700 hover:underline">
                                View all
                            </Link>
                        }
                    >
                        Needs an engineer
                    </CardTitle>
                    {complaints === null && !error ? (
                        <EmptyState loading>Loading complaints…</EmptyState>
                    ) : needsEngineer.length === 0 ? (
                        <EmptyState icon={<CheckCircle2 />}>Every open complaint has an engineer. Nice work.</EmptyState>
                    ) : (
                        <ul className="divide-y divide-slate-100 -my-2">
                            {needsEngineer.slice(0, 6).map((c) => (
                                <li key={c.complaintId} className="py-3 flex items-center justify-between gap-4">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-slate-800 truncate">
                                            <span className="text-slate-400 font-medium">#{c.complaintId}</span> {c.title}
                                        </p>
                                        <p className="text-xs text-slate-500 truncate">
                                            {c.zone} · {c.ward} — {formatDate(c.createdAt)}
                                        </p>
                                    </div>
                                    <StatusBadge status={c.status} />
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>

                <div className="space-y-6">
                    <Card>
                        <CardTitle icon={<Wrench />}>Active repair jobs</CardTitle>
                        {activeJobs.length === 0 ? (
                            <p className="text-sm text-slate-500">No engineers are on a job right now.</p>
                        ) : (
                            <ul className="space-y-3">
                                {activeJobs.slice(0, 5).map((a) => (
                                    <li key={a.assignmentId} className="flex items-center justify-between gap-3 text-sm">
                                        <span className="truncate">
                                            <span className="font-semibold text-slate-800">{a.engineer?.name ?? `Engineer #${a.engineerId}`}</span>
                                            <span className="text-slate-400"> · complaint #{a.complaintId}</span>
                                        </span>
                                        <StatusBadge status={a.status} />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>

                    <div className="grid gap-3">
                        {ACTIONS.map(({ href, Icon, title, text }) => (
                            <Link
                                key={href}
                                href={href}
                                className="group flex items-center gap-4 rounded-2xl bg-surface ring-1 ring-slate-200 shadow-soft p-4 transition hover:ring-brand-300 hover:shadow-lift"
                            >
                                <IconTile className="w-11 h-11"><Icon /></IconTile>
                                <div className="flex-1 min-w-0">
                                    <p className="font-semibold text-slate-800">{title}</p>
                                    <p className="text-xs text-slate-500">{text}</p>
                                </div>
                                <ArrowRight className="w-4 h-4 text-slate-300 transition group-hover:text-brand-600 group-hover:translate-x-0.5" />
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
        </PageShell>
    );
}
