"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { MapPinned, Search } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import type { CitizenComplaint } from "@/lib/types";
import { useSessionRole } from "@/lib/useSession";
import { STATUS_COLOR } from "@/components/maps";
import UpvoteButton from "@/components/Upvote";
import { Alert, Card, EmptyState, Input, Select, StatusBadge, Tabs, formatDay } from "@/components/ui";

const ComplaintsMap = dynamic(() => import("@/components/maps").then((m) => m.ComplaintsMap), {
    ssr: false,
    loading: () => <div className="h-[32rem] rounded-2xl skeleton" />,
});

const FILTERS = ["Open", "All", "Pending", "In Progress", "Resolved"] as const;
type Filter = (typeof FILTERS)[number];

/** Public map of pinned complaints, with a filterable list beside it. */
export default function ProblemMap() {
    const role = useSessionRole();
    const [items, setItems] = useState<CitizenComplaint[] | null>(null);
    const [mine, setMine] = useState<number[]>([]);
    const [error, setError] = useState("");
    const [filter, setFilter] = useState<Filter>("Open");
    const [zone, setZone] = useState("");
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState<number | null>(null);

    useEffect(() => {
        api.get<CitizenComplaint[]>("/citizen/map")
            .then((res) => setItems(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load the map.")));
    }, []);

    useEffect(() => {
        if (role !== "citizen") return;
        api.get<number[]>("/citizen/my-upvotes").then((res) => setMine(res.data)).catch(() => {});
    }, [role]);

    const zones = useMemo(() => [...new Set((items ?? []).map((c) => `${c.corporation} · ${c.zone}`))].sort(), [items]);

    const visible = useMemo(() => {
        const q = search.trim().toLowerCase();
        return (items ?? []).filter((c) => {
            if (filter === "Open" && (c.status === "Resolved" || c.status === "Rejected")) return false;
            if (filter !== "Open" && filter !== "All" && c.status !== filter) return false;
            if (zone && `${c.corporation} · ${c.zone}` !== zone) return false;
            if (q && ![c.title, c.ward, c.zone, String(c.complaintId)].some((v) => v.toLowerCase().includes(q))) return false;
            return true;
        });
    }, [items, filter, zone, search]);

    const points = useMemo(
        () =>
            visible.map((c) => ({
                id: c.complaintId,
                lat: c.latitude!,
                lng: c.longitude!,
                status: c.status,
                title: c.title,
                subtitle: `${c.zone} · ${c.ward}`,
                href: `/track?id=${c.complaintId}`,
            })),
        [visible],
    );

    const count = (f: Filter) =>
        (items ?? []).filter((c) => (f === "All" ? true : f === "Open" ? c.status !== "Resolved" && c.status !== "Rejected" : c.status === f)).length;

    return (
        <div className="space-y-5">
            <Card className="!p-4 flex flex-col xl:flex-row gap-3 xl:items-center">
                <Tabs value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ value: f, label: f, count: items ? count(f) : undefined }))} />
                <div className="flex flex-1 flex-col sm:flex-row gap-3">
                    <Select value={zone} onChange={(e) => setZone(e.target.value)} aria-label="Zone" className="sm:w-64">
                        <option value="">All zones</option>
                        {zones.map((z) => <option key={z}>{z}</option>)}
                    </Select>
                    <div className="relative flex-1">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, ward or #number" className="pl-10" aria-label="Search the map" />
                    </div>
                </div>
            </Card>

            <Alert kind="error">{error}</Alert>

            <div className="grid lg:grid-cols-[1fr_22rem] gap-5 items-start">
                <div className="space-y-3 lg:sticky lg:top-24">
                    <ComplaintsMap height="h-[32rem]" points={points} onSelect={setSelected} selected={selected} />
                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500" aria-label="Legend">
                        {Object.entries(STATUS_COLOR).map(([s, color]) => (
                            <span key={s} className="inline-flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} /> {s}
                            </span>
                        ))}
                        <span className="ml-auto">Only reports with a map pin are shown.</span>
                    </div>
                </div>

                <Card className="!p-0 overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                        <p className="font-bold text-slate-900">Reports</p>
                        <span className="text-xs text-slate-500 tabular-nums">{visible.length} shown</span>
                    </div>
                    {items === null && !error && <div className="p-5"><EmptyState loading>Loading reports…</EmptyState></div>}
                    {items && visible.length === 0 && (
                        <EmptyState icon={<MapPinned />}>
                            {items.length === 0 ? "No pinned reports yet. Citizens can pin a problem when they report it." : "Nothing matches these filters."}
                        </EmptyState>
                    )}
                    <ul className="max-h-[34rem] overflow-y-auto divide-y divide-slate-100">
                        {visible.map((c) => (
                            <li key={c.complaintId} className={`px-5 py-4 transition ${selected === c.complaintId ? "bg-brand-50/60" : "hover:bg-slate-50"}`}>
                                <button type="button" onClick={() => setSelected(c.complaintId)} className="w-full text-left">
                                    <div className="flex items-start justify-between gap-3">
                                        <p className="font-semibold text-slate-800 leading-snug">{c.title}</p>
                                        <StatusBadge status={c.status} />
                                    </div>
                                    <p className="mt-1 text-xs text-slate-500">#{c.complaintId} · {c.zone} · {c.ward} · {formatDay(c.createdAt)}</p>
                                </button>
                                <div className="mt-2.5 flex items-center gap-2">
                                    {role === "citizen" && c.status !== "Resolved" && c.status !== "Rejected" ? (
                                        <UpvoteButton
                                            size="sm"
                                            complaintId={c.complaintId}
                                            count={c.upvoteCount ?? 0}
                                            upvoted={mine.includes(c.complaintId)}
                                            onChange={({ upvoted, count }) => {
                                                setMine((m) => (upvoted ? [...m, c.complaintId] : m.filter((x) => x !== c.complaintId)));
                                                setItems((list) => list?.map((x) => (x.complaintId === c.complaintId ? { ...x, upvoteCount: count } : x)) ?? null);
                                            }}
                                        />
                                    ) : (
                                        (c.upvoteCount ?? 0) > 0 && <span className="text-xs font-semibold text-slate-500">{c.upvoteCount} affected</span>
                                    )}
                                    <Link href={`/track?id=${c.complaintId}`} className="tap ml-auto text-xs font-semibold text-brand-700 hover:underline">Details</Link>
                                </div>
                            </li>
                        ))}
                    </ul>
                </Card>
            </div>
        </div>
    );
}
