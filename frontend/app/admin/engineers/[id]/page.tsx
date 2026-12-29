"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, ClipboardList, Hash, HardHat, Mail, Phone, Wrench } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import type { Assignment, Engineer } from "@/lib/types";
import { DetailList, DetailRow, ProfileHero } from "@/components/profileKit";
import { Alert, Card, CardTitle, EmptyState, PageShell, StatCard, StatusBadge, formatDate } from "@/components/ui";

// An engineer and their repair jobs (GET /admin/getEngineerby/:id + /field-engineer/assignments/all)
export default function EngineerDetailPage() {
    const { id } = useParams<{ id: string }>();
    const [engineer, setEngineer] = useState<Engineer | null | undefined>(undefined);
    const [jobs, setJobs] = useState<Assignment[] | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        Promise.all([
            api.get<Engineer | null>(`/admin/getEngineerby/${encodeURIComponent(id)}`),
            api.get<Assignment[]>("/field-engineer/assignments/all"),
        ])
            .then(([e, a]) => {
                setEngineer(e.data || null);
                setJobs(a.data.filter((j) => String(j.engineerId) === id));
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not load this engineer.")));
    }, [id]);

    const count = (s: string) => jobs?.filter((j) => j.status === s).length ?? 0;

    return (
        <PageShell width="max-w-4xl">
            <Link href="/admin/engineers" className="tap inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 mb-6">
                <ArrowLeft className="w-4 h-4" /> All engineers
            </Link>
            <Alert kind="error">{error}</Alert>
            {engineer === undefined && !error && <EmptyState loading>Loading…</EmptyState>}
            {engineer === null && <EmptyState icon={<HardHat />}>This engineer doesn&apos;t exist.</EmptyState>}
            {engineer && (
                <div className="space-y-6">
                    <ProfileHero name={engineer.name} role="Field engineer" meta={engineer.specialization && <span>{engineer.specialization}</span>} />

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        <StatCard label="Jobs" value={jobs?.length ?? "—"} icon={<ClipboardList />} tone="slate" />
                        <StatCard label="Assigned" value={count("Assigned")} icon={<HardHat />} tone="sky" />
                        <StatCard label="In progress" value={count("In Progress")} icon={<Wrench />} tone="indigo" />
                        <StatCard label="Resolved" value={count("Resolved")} icon={<CheckCircle2 />} tone="brand" />
                    </div>

                    <div className="grid lg:grid-cols-5 gap-6 items-start">
                        <Card className="lg:col-span-2">
                            <CardTitle icon={<HardHat />}>Details</CardTitle>
                            <DetailList>
                                <DetailRow icon={<Hash />} label="Engineer ID" value={`#${engineer.id}`} />
                                <DetailRow icon={<Mail />} label="Email" value={engineer.email} />
                                <DetailRow icon={<Phone />} label="Phone" value={engineer.phone} />
                                <DetailRow icon={<Wrench />} label="Speciality" value={engineer.specialization} />
                                <DetailRow icon={<CalendarDays />} label="Joined" value={formatDate(engineer.createdAt)} />
                            </DetailList>
                        </Card>
                        <Card className="lg:col-span-3">
                            <CardTitle icon={<ClipboardList />}>Repair jobs</CardTitle>
                            {jobs?.length === 0 && <EmptyState icon={<ClipboardList />}>No jobs assigned yet.</EmptyState>}
                            <ul className="divide-y divide-slate-100 -my-2">
                                {jobs?.map((j) => (
                                    <li key={j.assignmentId} className="flex items-center justify-between gap-3 py-3">
                                        <div className="min-w-0">
                                            <p className="font-semibold text-slate-900 truncate">{j.complaint?.title ?? `Job #${j.assignmentId}`}</p>
                                            <p className="text-sm text-slate-500 truncate">
                                                {j.complaint ? `${j.complaint.zone}, ward ${j.complaint.ward} · ` : ""}assigned {formatDate(j.createdAt)}
                                            </p>
                                        </div>
                                        <StatusBadge status={j.status} />
                                    </li>
                                ))}
                            </ul>
                        </Card>
                    </div>
                </div>
            )}
        </PageShell>
    );
}
