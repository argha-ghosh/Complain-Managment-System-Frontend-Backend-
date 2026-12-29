"use client";

import { useMemo, useState } from "react";
import { AlarmClock, CheckCircle2, ClipboardList, Download, Hourglass, RotateCcw, ShieldCheck, Star, Timer, Users } from "lucide-react";
import type { Transparency } from "@/lib/types";
import { BarList, ColumnChart, Legend, type Series } from "@/components/charts";
import { Card, CardTitle, StatCard, Tabs } from "@/components/ui";
import { downloadCsv } from "@/lib/export";

const MONTH_SERIES: Series[] = [
    { key: "created", label: "Reported", color: "var(--series-1)" },
    { key: "resolved", label: "Resolved", color: "var(--series-2)" },
];

function monthLabel(ym: string) {
    const [y, m] = ym.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
}

export function duration(hours: number | null) {
    if (hours == null) return "—";
    if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
    if (hours < 48) return `${Math.round(hours)} h`;
    return `${Math.round((hours / 24) * 10) / 10} days`;
}

const pct = (v: number | null) => (v == null ? "—" : `${v}%`);

type SortKey = "zone" | "total" | "rate" | "time" | "overdue" | "reopened";

export default function TransparencyView({ data }: { data: Transparency }) {
    const [corp, setCorp] = useState("All");
    const [sort, setSort] = useState<SortKey>("total");
    const corporations = useMemo(() => ["All", ...Array.from(new Set(data.byZone.map((z) => z.corporation)))], [data]);

    const zones = useMemo(() => {
        const list = data.byZone.filter((z) => corp === "All" || z.corporation === corp);
        const by: Record<SortKey, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
            zone: (a, b) => a.zone.localeCompare(b.zone, undefined, { numeric: true }),
            total: (a, b) => b.total - a.total,
            rate: (a, b) => (b.resolutionRate ?? -1) - (a.resolutionRate ?? -1),
            time: (a, b) => (a.averageFixHours ?? Infinity) - (b.averageFixHours ?? Infinity),
            overdue: (a, b) => b.overdue - a.overdue,
            reopened: (a, b) => b.reopened - a.reopened,
        };
        return [...list].sort(by[sort]);
    }, [data, corp, sort]);

    const head = (key: SortKey, label: string, right = true) => (
        <th scope="col" className={`py-2 px-2 font-semibold ${right ? "text-right" : "text-left"}`} aria-sort={sort === key ? "descending" : "none"}>
            <button onClick={() => setSort(key)} className={`tap hover:text-slate-900 ${sort === key ? "text-slate-900 underline underline-offset-4" : ""}`}>
                {label}
            </button>
        </th>
    );

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Reports received" value={data.total} icon={<ClipboardList />} tone="sky" />
                <StatCard label={`Fixed · ${pct(data.resolutionRate)} of accepted`} value={data.resolved} icon={<CheckCircle2 />} tone="brand" />
                <StatCard label="Typical time to fix" value={duration(data.medianFixHours)} icon={<Timer />} tone="indigo" />
                <StatCard label="Fixed by the target date" value={pct(data.onTimeRate)} icon={<AlarmClock />} tone="amber" />
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Still open" value={data.open} icon={<Hourglass />} tone="slate" />
                <StatCard label="Past the target date" value={data.overdue} icon={<AlarmClock />} tone="amber" />
                <StatCard label="“Me too” from neighbours" value={data.meToo} icon={<Users />} tone="sky" />
                <StatCard label={`Repair rating · ${data.ratings} ratings`} value={data.averageRating != null ? `${data.averageRating} / 5` : "—"} icon={<Star />} tone="amber" />
            </div>
            <div className="grid grid-cols-2 gap-4">
                <StatCard label="Repairs proved with an on-site photo" value={pct(data.verifiedRate)} icon={<ShieldCheck />} tone="brand" />
                <StatCard label="Reopened: the repair didn't hold" value={data.reopened} icon={<RotateCcw />} tone="amber" />
            </div>

            <Card>
                <CardTitle>Reported and fixed, month by month</CardTitle>
                <ColumnChart data={data.byMonth} xKey="month" series={MONTH_SERIES} formatX={monthLabel} />
                <div className="mt-4"><Legend series={MONTH_SERIES} /></div>
            </Card>

            <Card className="!p-0 overflow-hidden">
                <div className="p-6 pb-3 flex flex-wrap items-center gap-3">
                    <h2 className="flex-1 text-lg font-bold">Zone by zone</h2>
                    {corporations.length > 2 && <Tabs value={corp} onChange={setCorp} options={corporations.map((c) => ({ value: c, label: c === "All" ? "All" : c.replace(" City Corporation", "") }))} />}
                    <button
                        onClick={() =>
                            downloadCsv("zone-performance.csv", zones, [
                                { header: "City corporation", value: (z) => z.corporation },
                                { header: "Zone", value: (z) => z.zone },
                                { header: "Reports", value: (z) => z.total },
                                { header: "Fixed", value: (z) => z.resolved },
                                { header: "Open", value: (z) => z.open },
                                { header: "Overdue", value: (z) => z.overdue },
                                { header: "Reopened", value: (z) => z.reopened },
                                { header: "Fix rate %", value: (z) => z.resolutionRate },
                                { header: "Average hours to fix", value: (z) => z.averageFixHours },
                            ])
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 max-sm:min-h-10 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                        <Download className="w-3.5 h-3.5" /> CSV
                    </button>
                </div>
                {zones.length === 0 ? (
                    <p className="px-6 pb-6 text-sm text-slate-500">No reports yet.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-xs uppercase tracking-wider text-slate-500 border-y border-slate-200 bg-slate-50/60">
                                    {head("zone", "Zone", false)}
                                    {head("total", "Reports")}
                                    {head("rate", "Fixed")}
                                    {head("time", "Avg. time to fix")}
                                    {head("overdue", "Overdue")}
                                    {head("reopened", "Reopened")}
                                </tr>
                            </thead>
                            <tbody>
                                {zones.map((z) => (
                                    <tr key={`${z.corporation}-${z.zone}`} className="border-b border-slate-100 last:border-0">
                                        <td className="py-2.5 px-2 pl-6">
                                            <span className="font-semibold text-slate-800">{z.zone}</span>
                                            <span className="block text-xs text-slate-400">{z.corporation}</span>
                                        </td>
                                        <td className="py-2.5 px-2 text-right tabular-nums">{z.total}</td>
                                        <td className="py-2.5 px-2 text-right tabular-nums">
                                            {z.resolved} <span className="text-slate-400">({pct(z.resolutionRate)})</span>
                                        </td>
                                        <td className="py-2.5 px-2 text-right tabular-nums">{duration(z.averageFixHours)}</td>
                                        <td className={`py-2.5 px-2 text-right tabular-nums ${z.overdue ? "font-semibold text-red-600" : ""}`}>{z.overdue}</td>
                                        <td className={`py-2.5 px-2 pr-6 text-right tabular-nums ${z.reopened ? "font-semibold text-amber-700" : ""}`}>{z.reopened}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {data.byCategory.length > 0 && (
                <Card>
                    <CardTitle>What people report</CardTitle>
                    <BarList rows={data.byCategory.map((c) => ({ label: c.category, value: c.count }))} />
                </Card>
            )}

            <p className="text-xs text-slate-400">
                Updated {new Date(data.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}. “Fixed” leaves out rejected reports. The target date is set
                from the problem&apos;s priority (2 days for urgent, up to 20 for low).
            </p>
        </div>
    );
}
