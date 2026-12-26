"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import api, { apiErrorMessage, uploadUrl } from "@/lib/api";
import type { Assignment, CitizenComplaint, Engineer } from "@/lib/types";
import { CalendarDays, HardHat, MapPin, RefreshCw, Search, SearchX, UserRound } from "lucide-react";
import { Alert, Avatar, Button, Card, EmptyState, Input, Select, Stars, StatusBadge, Tabs, formatDate } from "@/components/ui";

const STATUSES = ["Pending", "In Progress", "Resolved", "Rejected"];

/**
 * Lists every citizen complaint so a zone officer or admin can
 * change its status and assign a field engineer.
 */
export default function CitizenComplaintsManager() {
    const [complaints, setComplaints] = useState<CitizenComplaint[] | null>(null);
    const [engineers, setEngineers] = useState<Engineer[]>([]);
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [filter, setFilter] = useState("All");
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [statusDraft, setStatusDraft] = useState<Record<number, string>>({});
    const [assignDraft, setAssignDraft] = useState<Record<number, { engineerId: string; notes: string }>>({});
    const [busy, setBusy] = useState(false);

    const load = useCallback(() => {
        Promise.all([
            api.get<CitizenComplaint[]>("/citizen/complaints/all"),
            api.get<Engineer[]>("/field-engineer/all"),
            api.get<Assignment[]>("/field-engineer/assignments/all"),
        ])
            .then(([c, e, a]) => {
                setComplaints(c.data);
                setEngineers(e.data);
                setAssignments(a.data);
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not load complaints.")));
    }, []);

    useEffect(load, [load]);

    const assignmentsByComplaint = useMemo(() => {
        const map = new Map<number, Assignment[]>();
        for (const a of assignments) {
            if (a.complaintId == null) continue;
            map.set(a.complaintId, [...(map.get(a.complaintId) ?? []), a]);
        }
        return map;
    }, [assignments]);

    const visible = (complaints ?? []).filter((c) => {
        if (filter !== "All" && c.status !== filter) return false;
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return [c.title, c.description, c.corporation, c.zone, c.ward, c.citizen?.name, String(c.complaintId)]
            .some((v) => v?.toLowerCase().includes(q));
    });

    function run(action: Promise<unknown>, done: string) {
        setError("");
        setMessage("");
        setBusy(true);
        action
            .then(() => { setMessage(done); load(); })
            .catch((err) => setError(apiErrorMessage(err, "Something went wrong.")))
            .finally(() => setBusy(false));
    }

    function saveStatus(c: CitizenComplaint) {
        const status = statusDraft[c.complaintId];
        if (!status || status === c.status) return;
        run(api.patch(`/citizen/complaint/status/${c.complaintId}`, { status }), `Complaint #${c.complaintId} is now "${status}".`);
    }

    function assign(c: CitizenComplaint) {
        const draft = assignDraft[c.complaintId];
        if (!draft?.engineerId) {
            setError("Choose an engineer first.");
            return;
        }
        run(
            api.post("/field-engineer/assign", {
                complaintId: c.complaintId,
                engineerId: Number(draft.engineerId),
                ...(draft.notes.trim() ? { notes: draft.notes.trim() } : {}),
            }),
            `Complaint #${c.complaintId} assigned.`,
        );
        setAssignDraft((d) => ({ ...d, [c.complaintId]: { engineerId: "", notes: "" } }));
    }

    const countOf = (st: string) => (complaints ?? []).filter((c) => st === "All" || c.status === st).length;

    return (
        <div className="space-y-5">
            <Card className="!p-4 flex flex-col lg:flex-row gap-3 lg:items-center">
                <Tabs value={filter} onChange={setFilter} options={["All", ...STATUSES].map((st) => ({ value: st, label: st, count: complaints ? countOf(st) : undefined }))} />
                <div className="relative flex-1 min-w-56">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, area, citizen or #number" className="pl-10" aria-label="Search complaints" />
                </div>
                <Button variant="secondary" onClick={load}>
                    <RefreshCw /> Refresh
                </Button>
            </Card>

            <Alert kind="error">{error}</Alert>
            <Alert kind="success">{message}</Alert>
            {engineers.length === 0 && complaints && (
                <Alert kind="info">No field engineers exist yet — an admin can add them under Engineers.</Alert>
            )}

            {complaints === null && !error && <Card><EmptyState loading>Loading complaints…</EmptyState></Card>}
            {complaints && visible.length === 0 && (
                <Card>
                    <EmptyState icon={<SearchX />}>{complaints.length === 0 ? "No citizen has reported a problem yet." : "No complaints match your filters."}</EmptyState>
                </Card>
            )}

            {visible.map((c) => {
                const img = uploadUrl(c.imageUrl);
                const jobs = assignmentsByComplaint.get(c.complaintId) ?? [];
                const draft = assignDraft[c.complaintId] ?? { engineerId: "", notes: "" };
                return (
                    <Card key={c.complaintId} className="!p-0 overflow-hidden">
                        <div className="p-5 sm:p-6 flex gap-5">
                            {img && (
                                <a href={img} target="_blank" rel="noreferrer" className="hidden sm:block shrink-0">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={img} alt="Reported problem" className="w-32 h-32 rounded-xl ring-1 ring-slate-200 object-cover transition hover:opacity-90" />
                                </a>
                            )}
                            <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-slate-400">#{c.complaintId}</p>
                                        <h3 className="font-bold text-lg text-slate-900">{c.title}</h3>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        {c.feedback && <span title={c.feedback.comment ?? ""}><Stars rating={c.feedback.rating} /></span>}
                                        <StatusBadge status={c.status} />
                                    </div>
                                </div>
                                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                                    <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {c.corporation} · {c.zone} · {c.ward}</span>
                                    <span className="inline-flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" /> {formatDate(c.createdAt)}</span>
                                    <span className="inline-flex items-center gap-1"><UserRound className="w-3.5 h-3.5" /> {c.citizen ? `${c.citizen.name} (${c.citizen.email})` : "Unknown citizen"}</span>
                                </div>
                                <p className="mt-3 text-sm text-slate-700 whitespace-pre-line line-clamp-3">{c.description}</p>
                                {img && (
                                    <a href={img} target="_blank" rel="noreferrer" className="sm:hidden mt-3 block">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={img} alt="Reported problem" className="h-32 w-full rounded-xl ring-1 ring-slate-200 object-cover" />
                                    </a>
                                )}
                                {jobs.length > 0 && (
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {jobs.map((j) => (
                                            <span key={j.assignmentId} className="inline-flex items-center gap-2 rounded-full bg-slate-50 ring-1 ring-slate-200 pl-1 pr-1.5 py-1 text-xs font-semibold text-slate-700">
                                                <Avatar name={j.engineer?.name} size="w-6 h-6 !text-[10px] !ring-0" />
                                                {j.engineer?.name ?? `Engineer #${j.engineerId}`}
                                                <StatusBadge status={j.status} />
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="px-5 sm:px-6 py-4 bg-slate-50/80 border-t border-slate-100 grid md:grid-cols-2 gap-3">
                            <div className="flex gap-2 items-center">
                                <Select
                                    value={statusDraft[c.complaintId] ?? c.status}
                                    onChange={(e) => setStatusDraft((d) => ({ ...d, [c.complaintId]: e.target.value }))}
                                    aria-label={`Status for complaint ${c.complaintId}`}
                                >
                                    {STATUSES.map((st) => <option key={st}>{st}</option>)}
                                </Select>
                                <Button
                                    variant="secondary"
                                    onClick={() => saveStatus(c)}
                                    disabled={busy || (statusDraft[c.complaintId] ?? c.status) === c.status}
                                >
                                    Save status
                                </Button>
                            </div>
                            <div className="flex gap-2 items-center">
                                <Select
                                    value={draft.engineerId}
                                    onChange={(e) => setAssignDraft((d) => ({ ...d, [c.complaintId]: { ...draft, engineerId: e.target.value } }))}
                                    aria-label={`Engineer for complaint ${c.complaintId}`}
                                >
                                    <option value="">Assign an engineer…</option>
                                    {engineers.map((en) => (
                                        <option key={en.id} value={en.id}>
                                            {en.name}{en.specialization ? ` — ${en.specialization}` : ""}
                                        </option>
                                    ))}
                                </Select>
                                <Button onClick={() => assign(c)} disabled={busy || !draft.engineerId}>
                                    <HardHat /> Assign
                                </Button>
                            </div>
                            {draft.engineerId && (
                                <Input
                                    className="md:col-span-2 animate-fade-up"
                                    value={draft.notes}
                                    onChange={(e) => setAssignDraft((d) => ({ ...d, [c.complaintId]: { ...draft, notes: e.target.value } }))}
                                    placeholder="Instructions for the engineer (optional)"
                                    aria-label="Instructions"
                                />
                            )}
                        </div>
                    </Card>
                );
            })}
        </div>
    );
}
