"use client";

import { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, ClipboardList, Hash, HardHat, Mail, Phone, Wrench } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import type { Engineer } from "@/lib/types";
import { DetailList, DetailRow, ProfileHero } from "@/components/profileKit";
import { Alert, ButtonLink, Card, CardTitle, EmptyState, PageShell, StatCard, formatDay } from "@/components/ui";
import AccountPanel from "@/components/AccountPanel";

// GET /field-engineer/:id — the engineer's own record with their assignments
export default function EngineerProfilePage() {
    const me = useSessionUser();
    const [engineer, setEngineer] = useState<Engineer | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!me) return;
        api.get<Engineer>(`/field-engineer/${me.id}`)
            .then((res) => setEngineer(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load your profile.")));
    }, [me]);

    if (!engineer) {
        return <PageShell width="max-w-4xl">{error ? <Alert kind="error">{error}</Alert> : <EmptyState loading>Loading your profile…</EmptyState>}</PageShell>;
    }

    const jobs = engineer.assignments ?? [];
    const count = (s: string) => jobs.filter((j) => j.status === s).length;
    const resolved = count("Resolved");

    return (
        <PageShell width="max-w-4xl">
            <ProfileHero
                name={engineer.name}
                role="Field engineer"
                meta={engineer.specialization && <span>{engineer.specialization}</span>}
                action={<ButtonLink href="/field-engineer/dashboard" variant="secondary"><ClipboardList /> My jobs</ButtonLink>}
            />

            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <StatCard label="All jobs" value={jobs.length} icon={<ClipboardList />} tone="slate" />
                <StatCard label="To start" value={count("Assigned")} icon={<HardHat />} tone="sky" />
                <StatCard label="In progress" value={count("In Progress")} icon={<Wrench />} tone="indigo" />
                <StatCard label="Resolved" value={resolved} icon={<CheckCircle2 />} tone="brand" />
            </div>

            <div className="mt-6 grid lg:grid-cols-2 gap-6 items-start">
                <Card>
                    <CardTitle icon={<HardHat />}>Account</CardTitle>
                    <DetailList>
                        <DetailRow icon={<Hash />} label="Engineer ID" value={`#${engineer.id}`} />
                        <DetailRow icon={<Mail />} label="Email" value={engineer.email} />
                        <DetailRow icon={<Phone />} label="Phone" value={engineer.phone} />
                        <DetailRow icon={<Wrench />} label="Speciality" value={engineer.specialization} />
                        <DetailRow icon={<CalendarDays />} label="Joined" value={formatDay(engineer.createdAt)} />
                    </DetailList>
                    <p className="mt-4 text-xs text-slate-400">To change these details, ask a city corporation admin.</p>
                </Card>
                <Card>
                    <CardTitle icon={<CheckCircle2 />}>Track record</CardTitle>
                    {jobs.length === 0 ? (
                        <EmptyState icon={<ClipboardList />}>No jobs assigned yet.</EmptyState>
                    ) : (
                        <>
                            <p className="text-4xl font-bold text-slate-900">{Math.round((resolved / jobs.length) * 100)}%</p>
                            <p className="text-sm text-slate-500">of your jobs are resolved</p>
                            <div className="mt-4 h-2.5 rounded-full bg-slate-100 overflow-hidden" role="img" aria-label={`${resolved} of ${jobs.length} jobs resolved`}>
                                <div className="h-full rounded-full bg-brand-600" style={{ width: `${(resolved / jobs.length) * 100}%` }} />
                            </div>
                            {count("Rejected") > 0 && <p className="mt-3 text-sm text-slate-500">{count("Rejected")} rejected</p>}
                        </>
                    )}
                </Card>
            </div>
            <div className="mt-6">
                <AccountPanel />
            </div>
        </PageShell>
    );
}
