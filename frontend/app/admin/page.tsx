"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BarChart3, ClipboardList, HardHat, Landmark, Mail, ScrollText, ShieldCheck, Star, MapPinned, Map as MapIcon } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import type { CitizenComplaint, ZoneOfficer } from "@/lib/types";
import { Alert, Card, CardTitle, IconTile, PageHeader, PageShell, StatCard, StatusBadge, formatDate } from "@/components/ui";

type Overview = { admins: number; officers: number; waiting: number; engineers: number; complaints: CitizenComplaint[] };

const SECTIONS = [
    { href: "/admin/complaints", Icon: ClipboardList, tone: "brand" as const, title: "Citizen complaints", text: "Review complaints, change status and assign engineers." },
    { href: "/admin/analytics", Icon: BarChart3, tone: "indigo" as const, title: "Analytics", text: "Charts by month, zone and priority; engineer performance." },
    { href: "/map", Icon: MapIcon, tone: "brand" as const, title: "Problem map", text: "Every pinned complaint on a map of Dhaka." },
    { href: "/admin/officers", Icon: ShieldCheck, tone: "sky" as const, title: "Zone officers", text: "Approve, add and remove zone officer accounts." },
    { href: "/admin/zones", Icon: MapPinned, tone: "sky" as const, title: "Zone roster", text: "Record which officer covers which zone." },
    { href: "/admin/engineers", Icon: HardHat, tone: "amber" as const, title: "Field engineers", text: "Register engineers who carry out repairs." },
    { href: "/admin/admins", Icon: Landmark, tone: "indigo" as const, title: "Admins", text: "Manage administrator accounts." },
    { href: "/admin/mail", Icon: Mail, tone: "rose" as const, title: "Send email", text: "Email an officer, engineer or citizen." },
    { href: "/admin/audit", Icon: ScrollText, tone: "slate" as const, title: "Audit log", text: "Who signed in, changed or deleted what, and when." },
];

// Colours for the status breakdown bar
const STATUS_BAR = [
    { status: "Pending", color: "bg-amber-400" },
    { status: "In Progress", color: "bg-indigo-500" },
    { status: "Resolved", color: "bg-brand-500" },
    { status: "Rejected", color: "bg-red-400" },
];

export default function AdminDashboard() {
    const name = useSessionUser()?.name ?? "";
    const [data, setData] = useState<Overview | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        Promise.all([
            api.get("/admin/getAllAdmin"),
            api.get<ZoneOfficer[]>("/zone-officer/all"),
            api.get("/field-engineer/all"),
            api.get<CitizenComplaint[]>("/citizen/complaints/all"),
        ])
            .then(([a, o, e, c]) => {
                const waiting = o.data.filter((x) => x.pendingApproval).length;
                setData({ admins: a.data.length, officers: o.data.length - waiting, waiting, engineers: e.data.length, complaints: c.data });
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not load the overview.")));
    }, []);

    const complaints = data?.complaints ?? [];
    const total = complaints.length;
    const open = complaints.filter((c) => c.status === "Pending" || c.status === "In Progress").length;
    const ratings = complaints.flatMap((c) => (c.feedback ? [c.feedback.rating] : []));
    const avgRating = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : null;

    return (
        <PageShell>
            <PageHeader eyebrow="Administrator" icon={<Landmark />} title="Overview" subtitle={name ? `Signed in as ${name}` : undefined} />
            <Alert kind="error">{error}</Alert>
            {!!data?.waiting && (
                <Alert kind="info">
                    {data.waiting === 1 ? "1 zone officer is" : `${data.waiting} zone officers are`} waiting for approval.{" "}
                    <Link href="/admin/officers" className="font-semibold underline">Review</Link>
                </Alert>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 my-8">
                <StatCard icon={<ClipboardList />} label="Open complaints" value={data ? open : "…"} tone="amber" />
                <StatCard icon={<ShieldCheck />} label="Zone officers" value={data?.officers ?? "…"} tone="sky" />
                <StatCard icon={<HardHat />} label="Field engineers" value={data?.engineers ?? "…"} tone="brand" />
                <StatCard icon={<Star />} label="Average rating" value={data ? (avgRating ? `${avgRating} / 5` : "—") : "…"} tone="rose" />
            </div>

            <div className="grid lg:grid-cols-[1.3fr_1fr] gap-6 mb-8">
                <Card>
                    <CardTitle icon={<BarChart3 />} action={<span className="text-sm text-slate-500">{total} total</span>}>
                        Complaints by status
                    </CardTitle>
                    {total === 0 ? (
                        <p className="text-sm text-slate-500">No complaints have been reported yet.</p>
                    ) : (
                        <>
                            <div className="flex h-4 overflow-hidden rounded-full bg-slate-100" role="img" aria-label="Complaints by status">
                                {STATUS_BAR.map(({ status, color }) => {
                                    const n = complaints.filter((c) => c.status === status).length;
                                    return n ? <div key={status} className={`${color} transition-all`} style={{ width: `${(n / total) * 100}%` }} title={`${status}: ${n}`} /> : null;
                                })}
                            </div>
                            <ul className="mt-5 grid grid-cols-2 gap-3">
                                {STATUS_BAR.map(({ status, color }) => {
                                    const n = complaints.filter((c) => c.status === status).length;
                                    return (
                                        <li key={status} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
                                            <span className="flex items-center gap-2 text-slate-600">
                                                <span className={`w-2.5 h-2.5 rounded-full ${color}`} /> {status}
                                            </span>
                                            <span className="font-bold tabular-nums text-slate-900">{n}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </>
                    )}
                </Card>

                <Card>
                    <CardTitle
                        icon={<ClipboardList />}
                        action={<Link href="/admin/complaints" className="text-sm font-semibold text-brand-700 hover:underline">View all</Link>}
                    >
                        Latest complaints
                    </CardTitle>
                    {complaints.length === 0 ? (
                        <p className="text-sm text-slate-500">Nothing yet.</p>
                    ) : (
                        <ul className="divide-y divide-slate-100 -my-2">
                            {complaints.slice(0, 5).map((c) => (
                                <li key={c.complaintId} className="flex items-center justify-between gap-3 py-2.5">
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-slate-800 truncate">{c.title}</p>
                                        <p className="text-xs text-slate-500">{c.zone} · {formatDate(c.createdAt)}</p>
                                    </div>
                                    <StatusBadge status={c.status} />
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {SECTIONS.map(({ href, Icon, tone, title, text }) => (
                    <Link
                        key={href}
                        href={href}
                        className="group flex flex-col rounded-2xl bg-surface ring-1 ring-slate-200 shadow-soft p-6 transition hover:-translate-y-0.5 hover:ring-brand-300 hover:shadow-lift"
                    >
                        <IconTile tone={tone}><Icon /></IconTile>
                        <h2 className="mt-4 font-bold text-slate-900">{title}</h2>
                        <p className="mt-1 text-sm text-slate-500 flex-1">{text}</p>
                        <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                            Open <ArrowRight className="w-4 h-4 transition group-hover:translate-x-0.5" />
                        </span>
                    </Link>
                ))}
            </div>
        </PageShell>
    );
}
