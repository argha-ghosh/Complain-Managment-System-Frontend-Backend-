"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRealtime } from "@/lib/realtime";
import { CheckCircle2, ChevronRight, ClipboardList, Clock, MapPin, Megaphone, Plus, Wrench } from "lucide-react";
import api, { apiErrorMessage, uploadUrl } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import type { CitizenComplaint } from "@/lib/types";
import { Alert, ButtonLink, Card, CardTitle, EmptyState, PageHeader, PageShell, StatCard, Stars, StatusBadge, Tabs, formatDate } from "@/components/ui";
import VerifyBanner from "@/components/VerifyBanner";
import { useT } from "@/components/i18n";

const FILTERS = ["All", "Pending", "In Progress", "Resolved", "Rejected"];

export default function CitizenDashboard() {
    const me = useSessionUser();
    const [complaints, setComplaints] = useState<CitizenComplaint[] | null>(null);
    const [error, setError] = useState("");
    const [filter, setFilter] = useState("All");
    const t = useT();

    const myId = me?.id;
    const load = useCallback(() => {
        if (!myId) return;
        api.get<CitizenComplaint[]>(`/citizen/${myId}/complaints`)
            .then((res) => setComplaints(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load your complaints.")));
    }, [myId]);
    useEffect(load, [load]);
    // Changes made by officers or engineers appear without a refresh
    useRealtime("complaint:updated", load);

    const count = (status: string) => complaints?.filter((c) => status === "All" || c.status === status).length ?? 0;
    const visible = (complaints ?? []).filter((c) => filter === "All" || c.status === filter);
    const awaitingRating = (complaints ?? []).filter((c) => c.status === "Resolved" && !c.feedback);

    return (
        <PageShell>
            <PageHeader
                eyebrow={t("Citizen")}
                icon={<ClipboardList />}
                title={`${t("Welcome")}${me?.name ? `, ${me.name.split(" ")[0]}` : ""}`}
                subtitle={t("Follow the problems you've reported.")}
                action={<ButtonLink href="/citizen/complaints/new"><Plus /> {t("Report a problem")}</ButtonLink>}
            />
            <VerifyBanner />

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <StatCard icon={<ClipboardList />} label={t("Reported")} value={complaints ? count("All") : "…"} tone="slate" />
                <StatCard icon={<Clock />} label={t("Waiting for review")} value={complaints ? count("Pending") : "…"} tone="amber" />
                <StatCard icon={<Wrench />} label={t("Being repaired")} value={complaints ? count("In Progress") : "…"} tone="indigo" />
                <StatCard icon={<CheckCircle2 />} label={t("Resolved")} value={complaints ? count("Resolved") : "…"} tone="brand" />
            </div>

            <div className="space-y-4 mb-6">
                <Alert kind="error">{error}</Alert>
                {awaitingRating.length > 0 && (
                    <Alert kind="success">
                        {awaitingRating.length === 1 ? "A problem you reported was fixed." : `${awaitingRating.length} problems you reported were fixed.`}{" "}
                        <Link href={`/citizen/complaints/${awaitingRating[0].complaintId}`} className="font-semibold underline">Rate the repair</Link>
                    </Alert>
                )}
            </div>

            <Card>
                <CardTitle icon={<MapPin />}>My complaints</CardTitle>
                {complaints && complaints.length > 0 && (
                    <div className="mb-5 overflow-x-auto">
                        <Tabs value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ value: f, label: f, count: count(f) }))} />
                    </div>
                )}

                {complaints === null && !error && <EmptyState loading>Loading your complaints…</EmptyState>}
                {complaints?.length === 0 && (
                    <EmptyState icon={<Megaphone />}>
                        <p className="font-semibold text-slate-700">You haven&apos;t reported anything yet.</p>
                        <p className="mt-1">Seen a pothole or a blocked drain? It only takes a minute.</p>
                        <ButtonLink href="/citizen/complaints/new" className="mt-4"><Plus /> {t("Report a problem")}</ButtonLink>
                    </EmptyState>
                )}
                {complaints && complaints.length > 0 && visible.length === 0 && <EmptyState>No complaints with this status.</EmptyState>}

                {visible.length > 0 && (
                    <ul className="-mx-2 divide-y divide-slate-100">
                        {visible.map((c) => {
                            const img = uploadUrl(c.imageUrl);
                            return (
                                <li key={c.complaintId}>
                                    <Link href={`/citizen/complaints/${c.complaintId}`} className="group flex items-center gap-4 rounded-xl px-2 py-4 transition hover:bg-slate-50">
                                        {img ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={img} alt="" className="w-14 h-14 shrink-0 rounded-xl object-cover ring-1 ring-slate-200" />
                                        ) : (
                                            <span className="w-14 h-14 shrink-0 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center">
                                                <MapPin className="w-6 h-6" />
                                            </span>
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <p className="font-semibold text-slate-900 truncate">
                                                <span className="text-slate-400 font-medium">#{c.complaintId}</span> {c.title}
                                            </p>
                                            <p className="text-sm text-slate-500 truncate">
                                                {c.zone} · {c.ward} — {formatDate(c.createdAt)}
                                            </p>
                                        </div>
                                        <div className="hidden sm:flex items-center gap-3">
                                            {c.feedback && <Stars rating={c.feedback.rating} />}
                                            <StatusBadge status={c.status} />
                                        </div>
                                        <ChevronRight className="w-5 h-5 text-slate-300 transition group-hover:text-brand-600 group-hover:translate-x-0.5" />
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Card>
        </PageShell>
    );
}
