"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api, { apiErrorMessage, uploadUrl } from "@/lib/api";
import { PRIORITIES, isOverdue, type Assignment, type CitizenComplaint, type Engineer, type Priority } from "@/lib/types";
import { downloadCsv, printPdf, type Column } from "@/lib/export";
import {
    AlarmClock, CalendarDays, ChevronDown, FileDown, FileSpreadsheet, Flag, HardHat, History, MapPin, Navigation,
    RefreshCw, Search, SearchX, UserRound, Users, Copy, GitMerge, RotateCcw, ShieldAlert, ShieldCheck,
} from "lucide-react";
import { Alert, Avatar, Badge, Button, Card, EmptyState, Input, Select, Stars, StatusBadge, Tabs, formatDate, formatDay } from "@/components/ui";
import Timeline from "@/components/Timeline";
import { PriorityBadge } from "@/components/Priority";
import { toast } from "@/components/feedback";
import ComplaintChat from "@/components/ComplaintChat";
import { useRealtime } from "@/lib/realtime";
import { Sparkles } from "lucide-react";

const STATUSES = ["Pending", "In Progress", "Resolved", "Rejected"];
const PRIORITY_RANK: Record<string, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

type Sort = "newest" | "oldest" | "priority" | "due" | "affected";

const EXPORT_COLUMNS: Column<CitizenComplaint>[] = [
    { header: "No.", value: (c) => c.complaintId },
    { header: "Title", value: (c) => c.title },
    { header: "Status", value: (c) => c.status },
    { header: "Priority", value: (c) => c.priority ?? "Medium" },
    { header: "Due date", value: (c) => c.dueDate ?? "" },
    { header: "Overdue", value: (c) => (isOverdue(c) ? "Yes" : "") },
    { header: "Corporation", value: (c) => c.corporation },
    { header: "Zone", value: (c) => c.zone },
    { header: "Ward", value: (c) => c.ward },
    { header: "Affected (me too)", value: (c) => c.upvoteCount ?? 0 },
    { header: "Citizen", value: (c) => c.citizen?.name ?? "" },
    { header: "Reported", value: (c) => formatDate(c.createdAt) },
    { header: "Resolved", value: (c) => (c.resolvedAt ? formatDate(c.resolvedAt) : "") },
    { header: "Rating", value: (c) => c.feedback?.rating ?? "" },
    { header: "Latitude", value: (c) => c.latitude ?? "" },
    { header: "Longitude", value: (c) => c.longitude ?? "" },
];

/**
 * Lists every citizen complaint so a zone officer or admin can triage it:
 * status, priority and deadline, engineer assignment, history, export.
 * `openId` (from a notification link) scrolls to that complaint and opens its history.
 */
export default function CitizenComplaintsManager({ openId }: { openId?: number }) {
    const [complaints, setComplaints] = useState<CitizenComplaint[] | null>(null);
    const [engineers, setEngineers] = useState<Engineer[]>([]);
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [filter, setFilter] = useState("All");
    const [priorityFilter, setPriorityFilter] = useState("");
    const [overdueOnly, setOverdueOnly] = useState(false);
    const [dupOnly, setDupOnly] = useState(false);
    const [reopenOnly, setReopenOnly] = useState(false);
    const [sort, setSort] = useState<Sort>("newest");
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");
    const [statusDraft, setStatusDraft] = useState<Record<number, string>>({});
    const [assignDraft, setAssignDraft] = useState<Record<number, { engineerId: string; notes: string }>>({});
    const [triageDraft, setTriageDraft] = useState<Record<number, { priority: Priority; dueDate: string }>>({});
    const [historyOpen, setHistoryOpen] = useState<Record<number, boolean>>(openId ? { [openId]: true } : {});
    const [historyKey, setHistoryKey] = useState(0);
    const [busy, setBusy] = useState(false);
    const scrolled = useRef(false);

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

    // Someone else changed a complaint: refresh the list (bunched, so a burst reloads once)
    const reloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useRealtime("complaint:updated", () => {
        if (reloadTimer.current) clearTimeout(reloadTimer.current);
        reloadTimer.current = setTimeout(() => {
            load();
            setHistoryKey((k) => k + 1);
        }, 800);
    });

    // Jump to the complaint a notification pointed at
    useEffect(() => {
        if (!openId || !complaints || scrolled.current) return;
        scrolled.current = true;
        requestAnimationFrame(() => document.getElementById(`complaint-${openId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }, [openId, complaints]);

    const assignmentsByComplaint = useMemo(() => {
        const map = new Map<number, Assignment[]>();
        for (const a of assignments) {
            if (a.complaintId == null) continue;
            map.set(a.complaintId, [...(map.get(a.complaintId) ?? []), a]);
        }
        return map;
    }, [assignments]);

    const visible = useMemo(() => {
        const q = search.trim().toLowerCase();
        const list = (complaints ?? []).filter((c) => {
            if (filter !== "All" && c.status !== filter) return false;
            if (priorityFilter && (c.priority ?? "Medium") !== priorityFilter) return false;
            if (overdueOnly && !isOverdue(c)) return false;
            if (dupOnly && !needsDuplicateCheck(c)) return false;
            if (reopenOnly && !c.reopenCount) return false;
            if (!q) return true;
            return [c.title, c.description, c.corporation, c.zone, c.ward, c.citizen?.name, String(c.complaintId)].some((v) => v?.toLowerCase().includes(q));
        });
        const time = (s?: string | null) => (s ? new Date(s).getTime() : 0);
        const sorters: Record<Sort, (a: CitizenComplaint, b: CitizenComplaint) => number> = {
            newest: (a, b) => time(b.createdAt) - time(a.createdAt),
            oldest: (a, b) => time(a.createdAt) - time(b.createdAt),
            priority: (a, b) => (PRIORITY_RANK[a.priority ?? "Medium"] - PRIORITY_RANK[b.priority ?? "Medium"]) || time(a.createdAt) - time(b.createdAt),
            due: (a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"),
            affected: (a, b) => (b.upvoteCount ?? 0) - (a.upvoteCount ?? 0),
        };
        return [...list].sort(sorters[sort]);
    }, [complaints, filter, priorityFilter, overdueOnly, dupOnly, reopenOnly, search, sort]);

    const overdueCount = useMemo(() => (complaints ?? []).filter(isOverdue).length, [complaints]);
    const dupCount = useMemo(() => (complaints ?? []).filter(needsDuplicateCheck).length, [complaints]);
    const reopenCount = useMemo(() => (complaints ?? []).filter((c) => c.reopenCount && c.status !== "Resolved" && c.status !== "Rejected").length, [complaints]);

    function run(action: Promise<unknown>, done: string) {
        setError("");
        setBusy(true);
        action
            .then(() => {
                toast.success(done);
                load();
                setHistoryKey((k) => k + 1);
            })
            .catch((err) => toast.error(apiErrorMessage(err, "Something went wrong.")))
            .finally(() => setBusy(false));
    }

    function saveStatus(c: CitizenComplaint) {
        const status = statusDraft[c.complaintId];
        if (!status || status === c.status) return;
        run(api.patch(`/citizen/complaint/status/${c.complaintId}`, { status }), `Complaint #${c.complaintId} is now "${status}".`);
    }

    function merge(c: CitizenComplaint, intoId: number) {
        if (!window.confirm(`Join report #${c.complaintId} into #${intoId}? It will be closed, and its reporter will follow #${intoId} instead.`)) return;
        run(api.post(`/citizen/complaint/${c.complaintId}/merge`, { intoId }), `Report #${c.complaintId} was joined into #${intoId}.`);
    }

    function notDuplicate(c: CitizenComplaint) {
        run(api.post(`/citizen/complaint/${c.complaintId}/not-duplicate`), `Report #${c.complaintId} is kept as its own report.`);
    }

    function saveTriage(c: CitizenComplaint) {
        const draft = triageDraft[c.complaintId];
        if (!draft) return;
        run(
            api.patch(`/citizen/complaint/${c.complaintId}/priority`, { priority: draft.priority, dueDate: draft.dueDate || null }),
            `Priority for #${c.complaintId} saved.`,
        );
        setTriageDraft((d) => {
            const next = { ...d };
            delete next[c.complaintId];
            return next;
        });
    }

    function assign(c: CitizenComplaint) {
        const draft = assignDraft[c.complaintId];
        if (!draft?.engineerId) {
            toast.error("Choose an engineer first.");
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

    function exportRows(kind: "csv" | "pdf") {
        if (!visible.length) {
            toast.info("Nothing to export with these filters.");
            return;
        }
        const stamp = new Date().toISOString().slice(0, 10);
        const label = [filter !== "All" && filter, priorityFilter && `${priorityFilter} priority`, overdueOnly && "overdue", search && `“${search}”`].filter(Boolean).join(", ");
        if (kind === "csv") {
            downloadCsv(`complaints-${stamp}.csv`, visible, EXPORT_COLUMNS);
            toast.success(`Exported ${visible.length} complaints as CSV.`);
        } else if (!printPdf("Citizen complaints", visible, EXPORT_COLUMNS.filter((c) => !["Latitude", "Longitude", "Resolved"].includes(c.header)), label ? `Filter: ${label}` : "All complaints")) {
            toast.error("Allow pop-ups for this site to export a PDF.");
        }
    }

    const countOf = (st: string) => (complaints ?? []).filter((c) => st === "All" || c.status === st).length;
    const today = new Date().toISOString().slice(0, 10);

    return (
        <div className="space-y-5">
            <Card className="!p-4 space-y-3">
                <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
                    <Tabs value={filter} onChange={setFilter} options={["All", ...STATUSES].map((st) => ({ value: st, label: st, count: complaints ? countOf(st) : undefined }))} />
                    <div className="relative flex-1 min-w-56">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, area, citizen or #number" className="pl-10" aria-label="Search complaints" />
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Priority filter" className="w-auto h-10">
                        <option value="">Any priority</option>
                        {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
                    </Select>
                    <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className="w-auto h-10">
                        <option value="newest">Newest first</option>
                        <option value="oldest">Oldest first</option>
                        <option value="priority">Highest priority</option>
                        <option value="due">Due soonest</option>
                        <option value="affected">Most people affected</option>
                    </Select>
                    <button
                        type="button"
                        onClick={() => setOverdueOnly((o) => !o)}
                        aria-pressed={overdueOnly}
                        className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-xl text-sm font-semibold ring-1 transition ${
                            overdueOnly ? "bg-red-600 text-white ring-red-600" : "bg-surface text-slate-700 ring-slate-300 hover:ring-red-300 hover:text-red-700"
                        }`}
                    >
                        <AlarmClock className="w-4 h-4" /> Overdue
                        <span className={`rounded-full px-1.5 text-xs tabular-nums ${overdueOnly ? "bg-white/20" : "bg-red-50 text-red-700"}`}>{overdueCount}</span>
                    </button>
                    <FilterToggle on={dupOnly} onClick={() => setDupOnly((o) => !o)} count={dupCount} icon={<Copy className="w-4 h-4" />} label="Possible duplicates" />
                    <FilterToggle on={reopenOnly} onClick={() => setReopenOnly((o) => !o)} count={reopenCount} icon={<RotateCcw className="w-4 h-4" />} label="Reopened" />
                    <div className="ml-auto flex flex-wrap gap-2">
                        <Button variant="secondary" onClick={() => exportRows("csv")} className="h-10" title="Download the filtered list as a spreadsheet">
                            <FileSpreadsheet /> CSV
                        </Button>
                        <Button variant="secondary" onClick={() => exportRows("pdf")} className="h-10" title="Printable report — choose “Save as PDF”">
                            <FileDown /> PDF
                        </Button>
                        <Button variant="ghost" onClick={() => { load(); setHistoryKey((k) => k + 1); }} className="h-10" aria-label="Refresh">
                            <RefreshCw />
                        </Button>
                    </div>
                </div>
            </Card>

            <Alert kind="error">{error}</Alert>
            {engineers.length === 0 && complaints && <Alert kind="info">No field engineers exist yet — an admin can add them under Engineers.</Alert>}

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
                const triage = triageDraft[c.complaintId] ?? { priority: (c.priority ?? "Medium") as Priority, dueDate: c.dueDate ?? "" };
                const triageChanged = triage.priority !== (c.priority ?? "Medium") || triage.dueDate !== (c.dueDate ?? "");
                const overdue = isOverdue(c);
                const open = c.status !== "Resolved" && c.status !== "Rejected";
                return (
                    <Card
                        key={c.complaintId}
                        className={`!p-0 overflow-hidden scroll-mt-24 ${overdue ? "ring-red-300 border-l-4 border-l-red-500" : ""} ${openId === c.complaintId ? "ring-2 ring-brand-400" : ""}`}
                    >
                        <div id={`complaint-${c.complaintId}`} className="p-5 sm:p-6 flex gap-5">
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
                                    <div className="flex flex-wrap items-center gap-2">
                                        {c.feedback && <span title={c.feedback.comment ?? ""}><Stars rating={c.feedback.rating} /></span>}
                                        <PriorityBadge priority={c.priority} />
                                        <StatusBadge status={c.status} />
                                    </div>
                                </div>
                                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                                    <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {c.corporation} · {c.zone} · {c.ward}</span>
                                    <span className="inline-flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" /> {formatDate(c.createdAt)}</span>
                                    <span className="inline-flex max-w-full items-center gap-1"><UserRound className="w-3.5 h-3.5 shrink-0" /> <span className="min-w-0 break-words">{c.citizen ? `${c.citizen.name} (${c.citizen.email})` : "Unknown citizen"}</span></span>
                                    {(c.upvoteCount ?? 0) > 0 && (
                                        <span className="inline-flex items-center gap-1 font-semibold text-brand-700"><Users className="w-3.5 h-3.5" /> +{c.upvoteCount} affected</span>
                                    )}
                                    {c.dueDate && open && (
                                        <span className={`inline-flex items-center gap-1 font-semibold ${overdue ? "text-red-600" : "text-slate-600"}`}>
                                            <AlarmClock className="w-3.5 h-3.5" /> {overdue ? "Overdue since" : "Due"} {formatDay(c.dueDate)}
                                        </span>
                                    )}
                                    {c.latitude != null && c.longitude != null && (
                                        <a
                                            href={`https://www.openstreetmap.org/?mlat=${c.latitude}&mlon=${c.longitude}#map=18/${c.latitude}/${c.longitude}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
                                        >
                                            <Navigation className="w-3.5 h-3.5" /> Map pin
                                        </a>
                                    )}
                                </div>
                                <p className="mt-3 text-sm text-slate-700 whitespace-pre-line line-clamp-3">{c.description}</p>
                                {needsDuplicateCheck(c) && (
                                    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                                        <Copy className="w-4 h-4 shrink-0" />
                                        <p className="flex-1 min-w-48">
                                            Possibly the same as <b>#{c.duplicateOfId}</b>
                                            {c.duplicateReason === "photo" ? ": the photo matches that report." : ": pinned a few metres from it."}
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            <Button variant="secondary" className="h-9" disabled={busy} onClick={() => merge(c, c.duplicateOfId!)}>
                                                <GitMerge /> Join into #{c.duplicateOfId}
                                            </Button>
                                            <Button variant="ghost" className="h-9" disabled={busy} onClick={() => notDuplicate(c)}>
                                                Not the same
                                            </Button>
                                        </div>
                                    </div>
                                )}
                                {c.mergedIntoId && (
                                    <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-slate-600">
                                        <GitMerge className="w-4 h-4" /> Joined into #{c.mergedIntoId}
                                    </p>
                                )}
                                {(c.reopenCount ?? 0) > 0 && (
                                    <p className="mt-3 flex items-start gap-1.5 text-sm text-red-700">
                                        <RotateCcw className="w-4 h-4 mt-0.5 shrink-0" />
                                        <span>
                                            <b>Reopened{c.reopenCount! > 1 ? ` ${c.reopenCount} times` : ""}</b>
                                            {c.reopenReason ? <>: &ldquo;{c.reopenReason}&rdquo;</> : null}
                                        </span>
                                    </p>
                                )}
                                {c.status === "Resolved" && c.repairProof && (
                                    <p className={`mt-3 inline-flex items-center gap-1.5 text-sm ${c.repairProof === "officer_closed" ? "text-amber-800" : "text-brand-800"}`}>
                                        {c.repairProof === "officer_closed" ? <ShieldAlert className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                                        {c.repairProof === "verified" ? "Repair photo taken on site" : c.repairProof === "no_pin" ? "After photo (no pin to check)" : "Closed without an on-site photo"}
                                    </p>
                                )}
                                {(c.category || c.aiSummary || c.escalatedAt) && (
                                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                                        {c.category && <Badge tone="sky">{c.category}</Badge>}
                                        {c.aiPriority && c.aiPriority !== c.priority && (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 font-semibold text-violet-700 ring-1 ring-violet-200" title="The AI's suggestion; your choice stands">
                                                <Sparkles className="w-3 h-3" /> AI suggests {c.aiPriority}
                                            </span>
                                        )}
                                        {c.escalatedAt && open && (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-700 ring-1 ring-red-200">
                                                <AlarmClock className="w-3 h-3" /> Escalated {formatDay(c.escalatedAt)}
                                            </span>
                                        )}
                                        {c.aiSummary && (
                                            <span className="basis-full inline-flex items-start gap-1.5 text-slate-500">
                                                <Sparkles className="w-3.5 h-3.5 mt-px text-violet-500 shrink-0" /> {c.aiSummary}
                                            </span>
                                        )}
                                    </div>
                                )}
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
                                <Button variant="secondary" onClick={() => saveStatus(c)} disabled={busy || (statusDraft[c.complaintId] ?? c.status) === c.status}>
                                    Save status
                                </Button>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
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
                            <div className="md:col-span-2 flex flex-wrap gap-2 items-center">
                                <Select
                                    value={triage.priority}
                                    onChange={(e) => setTriageDraft((d) => ({ ...d, [c.complaintId]: { ...triage, priority: e.target.value as Priority } }))}
                                    aria-label={`Priority for complaint ${c.complaintId}`}
                                    className="w-auto min-w-36"
                                >
                                    {PRIORITIES.map((p) => <option key={p} value={p}>{p} priority</option>)}
                                </Select>
                                <label className="flex items-center gap-2 text-sm text-slate-600">
                                    <span className="whitespace-nowrap font-semibold">Fix by</span>
                                    <Input
                                        type="date"
                                        value={triage.dueDate}
                                        min={c.dueDate && c.dueDate < today ? c.dueDate : today}
                                        onChange={(e) => setTriageDraft((d) => ({ ...d, [c.complaintId]: { ...triage, dueDate: e.target.value } }))}
                                        className="w-auto"
                                        aria-label={`Due date for complaint ${c.complaintId}`}
                                    />
                                </label>
                                <Button variant="secondary" onClick={() => saveTriage(c)} disabled={busy || !triageChanged}>
                                    <Flag /> Save priority
                                </Button>
                                <button
                                    type="button"
                                    onClick={() => setHistoryOpen((h) => ({ ...h, [c.complaintId]: !h[c.complaintId] }))}
                                    aria-expanded={!!historyOpen[c.complaintId]}
                                    className="ml-auto inline-flex items-center gap-1.5 h-10 px-3 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                                >
                                    <History className="w-4 h-4" /> History &amp; messages
                                    <ChevronDown className={`w-4 h-4 transition ${historyOpen[c.complaintId] ? "rotate-180" : ""}`} />
                                </button>
                            </div>
                            {historyOpen[c.complaintId] && (
                                <div className="md:col-span-2 grid lg:grid-cols-2 gap-3 animate-fade-up">
                                    <div className="rounded-xl bg-surface ring-1 ring-slate-200 p-4">
                                        <Timeline complaintId={c.complaintId} refreshKey={historyKey} />
                                    </div>
                                    <ComplaintChat complaintId={c.complaintId} closed={c.status === "Rejected"} />
                                </div>
                            )}
                        </div>
                    </Card>
                );
            })}
        </div>
    );
}

/** Flagged as a likely duplicate and not yet checked by an officer */
function needsDuplicateCheck(c: CitizenComplaint): boolean {
    return c.duplicateOfId != null && c.mergedIntoId == null && c.status !== "Rejected";
}

function FilterToggle({ on, onClick, count, icon, label }: { on: boolean; onClick: () => void; count: number; icon: React.ReactNode; label: string }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={on}
            className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-md text-sm font-semibold border transition ${
                on ? "bg-slate-900 text-white border-slate-900" : "bg-surface text-slate-700 border-slate-300 hover:border-slate-400"
            }`}
        >
            {icon} {label}
            <span className={`rounded px-1.5 text-xs tabular-nums ${on ? "bg-white/20" : "bg-slate-100 text-slate-700"}`}>{count}</span>
        </button>
    );
}
