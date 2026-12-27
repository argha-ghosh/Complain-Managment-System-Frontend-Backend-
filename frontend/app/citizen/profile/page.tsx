"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, ChevronRight, ClipboardList, Hash, IdCard, Mail, Megaphone, Phone, Star, UserRound } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import type { Citizen } from "@/lib/types";
import { DetailList, DetailRow, ProfileHero } from "@/components/profileKit";
import { Alert, ButtonLink, Card, CardTitle, EmptyState, PageShell, StatCard, StatusBadge, formatDate, formatDay } from "@/components/ui";
import AccountPanel from "@/components/AccountPanel";

// Show only the last 4 digits of the NID
function maskNid(nid?: string | null) {
    if (!nid) return null;
    return `${"•".repeat(Math.max(0, nid.length - 4))}${nid.slice(-4)}`;
}

// GET /citizen/profile/:id — the citizen's own account with complaints and ratings
export default function CitizenProfilePage() {
    const me = useSessionUser();
    const [citizen, setCitizen] = useState<Citizen | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!me) return;
        api.get<Citizen>(`/citizen/profile/${me.id}`)
            .then((res) => setCitizen(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load your profile.")));
    }, [me]);

    if (!citizen) {
        return <PageShell width="max-w-4xl">{error ? <Alert kind="error">{error}</Alert> : <EmptyState loading>Loading your profile…</EmptyState>}</PageShell>;
    }

    const complaints = [...(citizen.complaints ?? [])].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    const resolved = complaints.filter((c) => c.status === "Resolved").length;
    const ratings = citizen.feedbacks ?? [];
    const average = ratings.length ? (ratings.reduce((sum, f) => sum + f.rating, 0) / ratings.length).toFixed(1) : "—";

    return (
        <PageShell width="max-w-4xl">
            <ProfileHero
                name={citizen.name}
                role="Citizen"
                meta={<span>Member since {formatDay(citizen.createdAt)}</span>}
                action={<ButtonLink href="/citizen/complaints/new"><Megaphone /> Report a problem</ButtonLink>}
            />

            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <StatCard label="Reported" value={complaints.length} icon={<ClipboardList />} tone="slate" />
                <StatCard label="Resolved" value={resolved} icon={<CheckCircle2 />} tone="brand" />
                <StatCard label="Repairs rated" value={ratings.length} icon={<Star />} tone="amber" />
                <StatCard label="Average rating" value={average} icon={<Star />} tone="indigo" />
            </div>

            <div className="mt-6 grid lg:grid-cols-5 gap-6 items-start">
                <Card className="lg:col-span-2">
                    <CardTitle icon={<UserRound />}>Account</CardTitle>
                    <DetailList>
                        <DetailRow icon={<Hash />} label="Citizen ID" value={`#${citizen.id}`} />
                        <DetailRow icon={<Mail />} label="Email" value={citizen.email} />
                        <DetailRow icon={<Phone />} label="Phone" value={citizen.phone} />
                        <DetailRow icon={<IdCard />} label="NID" value={maskNid(citizen.nid)} />
                        <DetailRow icon={<CalendarDays />} label="Joined" value={formatDay(citizen.createdAt)} />
                    </DetailList>
                </Card>
                <Card className="lg:col-span-3">
                    <CardTitle icon={<ClipboardList />} action={complaints.length > 5 && <Link href="/citizen/dashboard" className="text-sm font-semibold text-brand-700 hover:underline">See all</Link>}>
                        Recent reports
                    </CardTitle>
                    {complaints.length === 0 && <EmptyState icon={<Megaphone />}>You haven&apos;t reported anything yet.</EmptyState>}
                    <ul className="divide-y divide-slate-100 -my-2">
                        {complaints.slice(0, 5).map((c) => (
                            <li key={c.complaintId}>
                                <Link href={`/citizen/complaints/${c.complaintId}`} className="group flex items-center gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-slate-50 transition">
                                    <div className="min-w-0 flex-1">
                                        <p className="font-semibold text-slate-900 truncate">{c.title}</p>
                                        <p className="text-sm text-slate-500 truncate">#{c.complaintId} · {c.zone}, ward {c.ward} · {formatDate(c.createdAt)}</p>
                                    </div>
                                    <StatusBadge status={c.status} />
                                    <ChevronRight className="w-4 h-4 shrink-0 text-slate-300 group-hover:text-slate-500" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </Card>
            </div>
            <div className="mt-6">
                <AccountPanel />
            </div>
        </PageShell>
    );
}
