"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlarmClock, CheckCircle2, ClipboardList, FileSpreadsheet, Hourglass, RefreshCw, Table2, ThumbsUp, Timer } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import type { Analytics } from "@/lib/types";
import { downloadCsv } from "@/lib/export";
import { BarList, ColumnChart, Legend, SegmentedBar, type Series } from "@/components/charts";
import { Alert, Button, Card, CardTitle, Skeleton, StatCard, StatusBadge, Stars, Tabs } from "@/components/ui";
import { toast } from "@/components/feedback";
import dynamic from "next/dynamic";
import { Flame } from "lucide-react";
import { HEAT_GRADIENT, type HeatPoint } from "@/components/Heatmap";

const Heatmap = dynamic(() => import("@/components/Heatmap"), { ssr: false, loading: () => <Skeleton className="h-[26rem] !rounded-xl" /> });
const PRIORITY_WEIGHT: Record<string, number> = { Urgent: 1, High: 0.8, Medium: 0.6, Low: 0.4 };

const MONTH_SERIES: Series[] = [
    { key: "created", label: "Reported", color: "var(--series-1)" },
    { key: "resolved", label: "Resolved", color: "var(--series-2)" },
];

const STATUS_ORDER = ["Pending", "In Progress", "Resolved", "Rejected"];
const PRIORITY_ORDER = ["Urgent", "High", "Medium", "Low"];

function monthLabel(ym: string, withYear = false) {
    const [y, m] = ym.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
}

function duration(hours: number | null) {
    if (hours == null) return "—";
    if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
    if (hours < 48) return `${Math.round(hours)} h`;
    return `${Math.round((hours / 24) * 10) / 10} days`;
}

/** Charts for officers and admins: volume per month, status, zones, priorities, engineers. */
export default function AnalyticsView({ complaintsHref }: { complaintsHref: string }) {
    const [data, setData] = useState<Analytics | null>(null);
    const [error, setError] = useState("");
    const [showTable, setShowTable] = useState(false);
    const [reload, setReload] = useState(0);
    const [heatOpenOnly, setHeatOpenOnly] = useState(true);

    useEffect(() => {
        api.get<Analytics>("/citizen/analytics")
            .then((res) => {
                setData(res.data);
                setError("");
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not load analytics.")));
    }, [reload]);

    const totals = useMemo(() => {
        const s = data?.byStatus ?? {};
        const total = Object.values(s).reduce((a, b) => a + b, 0);
        return { total, open: (s["Pending"] ?? 0) + (s["In Progress"] ?? 0), resolved: s["Resolved"] ?? 0 };
    }, [data]);

    const heatPoints = useMemo<HeatPoint[]>(
        () =>
            (data?.points ?? [])
                .filter((p) => !heatOpenOnly || p.open)
                .map((p) => ({ lat: p.lat, lng: p.lng, weight: p.open ? (PRIORITY_WEIGHT[p.priority] ?? 0.6) : 0.3 })),
        [data, heatOpenOnly],
    );

    if (error) return <Alert kind="error">{error}</Alert>;
    if (!data) {
        return (
            <div className="space-y-6" role="status">
                <span className="sr-only">Loading analytics…</span>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 !rounded-2xl" />)}</div>
                <Skeleton className="h-80 !rounded-2xl" />
                <div className="grid lg:grid-cols-2 gap-6"><Skeleton className="h-64 !rounded-2xl" /><Skeleton className="h-64 !rounded-2xl" /></div>
            </div>
        );
    }

    const resolutionRate = totals.total ? Math.round((totals.resolved / totals.total) * 100) : 0;
    const year = data.byMonth.reduce((s, m) => ({ created: s.created + m.created, resolved: s.resolved + m.resolved }), { created: 0, resolved: 0 });

    function exportCsv() {
        if (!data) return;
        const stamp = new Date().toISOString().slice(0, 10);
        downloadCsv(`analytics-by-month-${stamp}.csv`, data.byMonth, [
            { header: "Month", value: (r) => r.month },
            { header: "Reported", value: (r) => r.created },
            { header: "Resolved", value: (r) => r.resolved },
        ]);
        downloadCsv(`analytics-by-zone-${stamp}.csv`, data.byZone, [
            { header: "Corporation", value: (r) => r.corporation },
            { header: "Zone", value: (r) => r.zone },
            { header: "Total", value: (r) => r.total },
            { header: "Open", value: (r) => r.open },
            { header: "Resolved", value: (r) => r.resolved },
        ]);
        downloadCsv(`analytics-engineers-${stamp}.csv`, data.engineers, [
            { header: "Engineer", value: (r) => r.name },
            { header: "Jobs assigned", value: (r) => r.assigned },
            { header: "Jobs resolved", value: (r) => r.resolved },
            { header: "Average rating", value: (r) => r.rating ?? "" },
        ]);
        toast.success("Downloaded 3 CSV files (month, zone, engineers).");
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap justify-end gap-2 -mt-2">
                <Button variant="secondary" onClick={exportCsv} className="h-10"><FileSpreadsheet /> Export CSV</Button>
                <Button variant="ghost" onClick={() => setReload((r) => r + 1)} className="h-10" aria-label="Refresh"><RefreshCw /></Button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Complaints in total" value={totals.total} icon={<ClipboardList />} tone="sky" />
                <StatCard label="Still open" value={totals.open} icon={<Hourglass />} tone="amber" />
                <StatCard label={`Resolved · ${resolutionRate}%`} value={totals.resolved} icon={<CheckCircle2 />} tone="brand" />
                <StatCard label="Average time to fix" value={duration(data.averageResolutionHours)} icon={<Timer />} tone="indigo" />
            </div>

            {data.overdue > 0 && (
                <Link href={complaintsHref} className="flex items-center gap-3 rounded-2xl bg-red-50 ring-1 ring-red-200 px-5 py-4 text-sm text-red-700 hover:bg-red-100/70 transition">
                    <AlarmClock className="w-5 h-5 shrink-0" />
                    <span><b>{data.overdue} open {data.overdue === 1 ? "complaint is" : "complaints are"} past the due date.</b> Open the complaints list and press “Overdue” to see them.</span>
                </Link>
            )}

            <Card>
                <CardTitle
                    action={
                        <button onClick={() => setShowTable((t) => !t)} aria-pressed={showTable} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100">
                            <Table2 className="w-3.5 h-3.5" /> {showTable ? "Show chart" : "Show table"}
                        </button>
                    }
                >
                    Reports per month
                </CardTitle>
                <p className="-mt-3 mb-4 text-sm text-slate-500">Last 12 months · {year.created} reported, {year.resolved} resolved</p>
                {showTable ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                    <th className="py-2 font-semibold">Month</th>
                                    <th className="py-2 font-semibold text-right">Reported</th>
                                    <th className="py-2 font-semibold text-right">Resolved</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.byMonth.map((m) => (
                                    <tr key={m.month} className="border-b border-slate-100 last:border-0">
                                        <td className="py-2 text-slate-700">{monthLabel(m.month, true)}</td>
                                        <td className="py-2 text-right tabular-nums text-slate-900">{m.created}</td>
                                        <td className="py-2 text-right tabular-nums text-slate-900">{m.resolved}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <>
                        <ColumnChart data={data.byMonth} xKey="month" series={MONTH_SERIES} formatX={(m) => monthLabel(m)} />
                        <div className="mt-4"><Legend series={MONTH_SERIES} /></div>
                    </>
                )}
            </Card>

            <div className="grid lg:grid-cols-2 gap-6">
                <Card>
                    <CardTitle>By status</CardTitle>
                    <SegmentedBar parts={STATUS_ORDER.map((s, i) => ({ label: s, value: data.byStatus[s] ?? 0, color: `var(--series-${i + 1})` }))} />
                </Card>
                <Card>
                    <CardTitle>Open complaints by priority</CardTitle>
                    <BarList
                        rows={PRIORITY_ORDER.map((p) => ({ label: p, value: data.byPriority[p] ?? 0 }))}
                        empty="No open complaints."
                    />
                </Card>
            </div>

            <Card>
                <CardTitle
                    icon={<Flame />}
                    action={
                        <Tabs
                            value={heatOpenOnly ? "open" : "all"}
                            onChange={(v) => setHeatOpenOnly(v === "open")}
                            options={[
                                { value: "open", label: "Open", count: data.points.filter((p) => p.open).length },
                                { value: "all", label: "All", count: data.points.length },
                            ]}
                        />
                    }
                >
                    Where problems cluster
                </CardTitle>
                <p className="-mt-3 mb-4 text-sm text-slate-500">
                    Pinned reports only{heatOpenOnly ? "; urgent ones weigh more" : ""}. Deeper colour = more reports in that spot.
                </p>
                {heatPoints.length === 0 ? (
                    <p className="py-12 text-center text-sm text-slate-500">No pinned reports yet. They appear here once citizens drop a pin on the map.</p>
                ) : (
                    <>
                        <Heatmap points={heatPoints} />
                        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                            <span>Fewer</span>
                            <span aria-hidden className="h-2 w-40 rounded-full" style={{ background: `linear-gradient(to right, ${Object.values(HEAT_GRADIENT).join(", ")})` }} />
                            <span>More</span>
                        </div>
                    </>
                )}
            </Card>

            {data.byCategory.length > 0 && (
                <Card>
                    <CardTitle>Open complaints by type</CardTitle>
                    <BarList rows={data.byCategory.map((c) => ({ label: c.category, value: c.count }))} empty="No open complaints." />
                    {data.aiEnabled && <p className="mt-3 text-xs text-slate-400">Types are suggested by the AI helper when a report comes in.</p>}
                </Card>
            )}

            <div className="grid lg:grid-cols-2 gap-6">
                <Card>
                    <CardTitle>Complaints by zone</CardTitle>
                    <BarList
                        rows={data.byZone.slice(0, 10).map((z) => ({
                            label: `${z.zone}`,
                            title: z.corporation,
                            value: z.total,
                            extra: `${z.open} open · ${z.resolved} resolved`,
                        }))}
                    />
                    {data.byZone.length > 10 && <p className="mt-3 text-xs text-slate-400">Top 10 of {data.byZone.length} zones. Export CSV for all of them.</p>}
                </Card>
                <Card>
                    <CardTitle icon={<ThumbsUp />}>Most people affected</CardTitle>
                    {data.topUpvoted.length === 0 ? (
                        <p className="text-sm text-slate-500">No open report has a “me too” yet.</p>
                    ) : (
                        <ul className="divide-y divide-slate-100">
                            {data.topUpvoted.map((t) => (
                                <li key={t.complaintId} className="flex items-center gap-3 py-3">
                                    <span className="w-10 h-10 shrink-0 rounded-xl bg-brand-50 text-brand-700 flex flex-col items-center justify-center leading-none">
                                        <span className="font-bold tabular-nums">{t.upvotes + 1}</span>
                                        <span className="text-[9px] font-semibold uppercase">people</span>
                                    </span>
                                    <Link href={`${complaintsHref}?open=${t.complaintId}`} className="flex-1 min-w-0 hover:underline">
                                        <span className="block font-semibold text-slate-800 truncate">{t.title}</span>
                                        <span className="block text-xs text-slate-500">#{t.complaintId} · {t.zone} · {t.ward}</span>
                                    </Link>
                                    <StatusBadge status={t.status} />
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            </div>

            <Card className="!p-0 overflow-hidden">
                <div className="p-6 pb-0"><CardTitle>Field engineer performance</CardTitle></div>
                {data.engineers.length === 0 ? (
                    <p className="px-6 pb-6 text-sm text-slate-500">No field engineers yet.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-xs uppercase tracking-wider text-slate-500 border-y border-slate-200 bg-slate-50/80">
                                    <th className="px-6 py-2.5 font-semibold">Engineer</th>
                                    <th className="px-3 py-2.5 font-semibold text-right">Jobs</th>
                                    <th className="px-3 py-2.5 font-semibold text-right">Resolved</th>
                                    <th className="px-3 py-2.5 font-semibold w-48">Completion</th>
                                    <th className="px-6 py-2.5 font-semibold">Citizen rating</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.engineers.map((e) => {
                                    const pct = e.assigned ? Math.round((e.resolved / e.assigned) * 100) : 0;
                                    return (
                                        <tr key={e.id} className="border-b border-slate-100 last:border-0">
                                            <td className="px-6 py-3 font-semibold text-slate-800">{e.name}</td>
                                            <td className="px-3 py-3 text-right tabular-nums text-slate-700">{e.assigned}</td>
                                            <td className="px-3 py-3 text-right tabular-nums text-slate-700">{e.resolved}</td>
                                            <td className="px-3 py-3">
                                                <div className="flex items-center gap-2">
                                                    <div className="flex-1 h-2 rounded-r bg-slate-100">
                                                        <div className="h-full rounded-r" style={{ width: `${pct}%`, background: "var(--series-1)" }} />
                                                    </div>
                                                    <span className="w-9 text-right text-xs font-semibold text-slate-700 tabular-nums">{e.assigned ? `${pct}%` : "—"}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-3">
                                                {e.rating != null ? (
                                                    <span className="inline-flex items-center gap-2"><Stars rating={Math.round(e.rating)} /> <span className="text-xs text-slate-500 tabular-nums">{e.rating}</span></span>
                                                ) : (
                                                    <span className="text-xs text-slate-400">No ratings</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    );
}
