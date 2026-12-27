"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import api, { apiErrorMessage, uploadUrl } from "@/lib/api";
import type { Assignment } from "@/lib/types";
import ComplaintDetails from "@/components/ComplaintDetails";
import { ArrowLeft, Camera, CheckCircle2, ClipboardCheck, History, Info, MessageSquare, Navigation, Pin, Upload, Wrench } from "lucide-react";
import Timeline from "@/components/Timeline";
import { DueChip, PriorityBadge } from "@/components/Priority";
import PhotoPicker from "@/components/PhotoPicker";
import { Alert, Button, Card, CardTitle, EmptyState, Input, PageShell, StatusBadge, TextArea, formatDate } from "@/components/ui";
import ComplaintChat from "@/components/ComplaintChat";
import { useComplaintUpdates } from "@/lib/realtime";

const STATUSES = [
    { value: "Assigned", label: "Not started", Icon: Pin },
    { value: "In Progress", label: "In progress", Icon: Wrench },
    { value: "Resolved", label: "Resolved", Icon: CheckCircle2 },
];

export default function AssignmentPage() {
    const { id } = useParams<{ id: string }>();
    const [assignment, setAssignment] = useState<Assignment | null>(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [status, setStatus] = useState("");
    const [comment, setComment] = useState("");
    const [photo, setPhoto] = useState<File | null>(null);
    const [caption, setCaption] = useState("");
    const [busy, setBusy] = useState(false);
    const [historyKey, setHistoryKey] = useState(0);

    const load = useCallback(() => {
        api.get<Assignment>(`/field-engineer/assignment/${id}`)
            .then((res) => {
                setAssignment(res.data);
                setStatus(res.data.status);
            })
            .catch((err) => setError(apiErrorMessage(err, "Assignment not found.")));
    }, [id]);

    useEffect(load, [load]);
    useComplaintUpdates(assignment?.complaintId, () => {
        load();
        setHistoryKey((k) => k + 1);
    });

    // Runs an action, shows its result, then reloads the assignment
    function run(action: Promise<unknown>, done: string) {
        setError("");
        setMessage("");
        setBusy(true);
        action
            .then(() => { setMessage(done); load(); setHistoryKey((k) => k + 1); })
            .catch((err) => setError(apiErrorMessage(err, "Something went wrong.")))
            .finally(() => setBusy(false));
    }

    function updateStatus() {
        run(api.patch(`/field-engineer/assignment/${id}/status`, { status }), `Status updated to "${status}".`);
    }

    function addComment(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!comment.trim()) return;
        run(api.post(`/field-engineer/assignment/${id}/comment`, { comment: comment.trim() }), "Note added.");
        setComment("");
    }

    function uploadPhoto(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!photo) {
            setError("Choose a photo first.");
            return;
        }
        if (photo.size > 5 * 1024 * 1024) {
            setError("Photo must be 5 MB or smaller.");
            return;
        }
        const data = new FormData();
        data.append("image", photo);
        if (caption.trim()) data.append("caption", caption.trim());
        run(api.post(`/field-engineer/assignment/${id}/photo`, data), "Photo uploaded.");
        setPhoto(null);
        setCaption("");
    }

    return (
        <PageShell width="max-w-6xl">
            <Link href="/field-engineer/dashboard" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
                <ArrowLeft className="w-4 h-4" /> My jobs
            </Link>
            <div className="mt-5 space-y-4">
                <Alert kind="error">{error}</Alert>
                <Alert kind="success">{message}</Alert>
            </div>
            {!assignment && !error && <Card className="mt-4"><EmptyState loading>Loading job…</EmptyState></Card>}

            {assignment && (
                <div className="mt-4 grid lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
                    <div className="space-y-6">
                        <Card className="sm:!p-8">
                            <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-6 border-b border-slate-100">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Field engineer job</p>
                                    <h1 className="text-2xl font-bold">Job #{assignment.assignmentId}</h1>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {assignment.complaint && <PriorityBadge priority={assignment.complaint.priority} />}
                                    {assignment.complaint && <DueChip complaint={assignment.complaint} />}
                                    <StatusBadge status={assignment.status} />
                                </div>
                            </div>
                            {assignment.complaint?.latitude != null && assignment.complaint.longitude != null && (
                                <a
                                    href={`https://www.google.com/maps/dir/?api=1&destination=${assignment.complaint.latitude},${assignment.complaint.longitude}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mb-6 flex items-center gap-3 rounded-xl bg-brand-50 ring-1 ring-brand-200 px-4 py-3 text-sm font-semibold text-brand-800 hover:bg-brand-100 transition"
                                >
                                    <Navigation className="w-5 h-5 text-brand-600" /> Get directions to the exact spot
                                </a>
                            )}
                            {assignment.notes && (
                                <div className="flex gap-3 rounded-xl bg-sky-50 ring-1 ring-sky-200 px-4 py-3 mb-7 text-sm text-sky-900">
                                    <Info className="w-5 h-5 shrink-0 text-sky-600" />
                                    <p><span className="font-semibold">Officer&apos;s instructions:</span> {assignment.notes}</p>
                                </div>
                            )}
                            {assignment.complaint ? (
                                <ComplaintDetails complaint={assignment.complaint} />
                            ) : (
                                <p className="text-slate-500">The original complaint was removed.</p>
                            )}
                        </Card>

                        <Card>
                            <CardTitle icon={<Camera />} action={<span className="text-xs text-slate-400">{assignment.photos?.length ?? 0} uploaded</span>}>
                                Repair photos
                            </CardTitle>
                            {assignment.photos?.length ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
                                    {assignment.photos.map((p) => {
                                        const src = uploadUrl(p.imageUrl) ?? "";
                                        return (
                                            <figure key={p.photoId} className="group relative overflow-hidden rounded-xl ring-1 ring-slate-200">
                                                <a href={src} target="_blank" rel="noreferrer">
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img src={src} alt={p.caption || "Repair photo"} className="aspect-square w-full object-cover transition group-hover:scale-105" />
                                                </a>
                                                {p.caption && (
                                                    <figcaption className="theme-fixed absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/75 to-transparent px-2.5 pb-2 pt-6 text-xs font-medium text-white">
                                                        {p.caption}
                                                    </figcaption>
                                                )}
                                            </figure>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-sm text-slate-500 mb-5">No photos yet. Before-and-after shots help the officer close the job.</p>
                            )}
                            <form onSubmit={uploadPhoto} className="space-y-3">
                                <PhotoPicker file={photo} onChange={setPhoto} label="Add a repair photo" />
                                {photo && (
                                    <div className="flex gap-2 animate-fade-up">
                                        <Input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption, e.g. After clearing" aria-label="Caption" />
                                        <Button type="submit" loading={busy}>{!busy && <Upload />} Upload</Button>
                                    </div>
                                )}
                            </form>
                        </Card>
                    </div>

                    <div className="space-y-6 lg:sticky lg:top-24">
                        <Card>
                            <CardTitle icon={<ClipboardCheck />}>Job status</CardTitle>
                            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Job status">
                                {STATUSES.map(({ value, label, Icon }) => {
                                    const active = status === value;
                                    return (
                                        <button
                                            key={value}
                                            type="button"
                                            role="radio"
                                            aria-checked={active}
                                            onClick={() => setStatus(value)}
                                            className={`flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 text-xs font-semibold ring-1 transition ${
                                                active ? "bg-brand-50 text-brand-800 ring-2 ring-brand-500" : "bg-surface text-slate-500 ring-slate-200 hover:ring-slate-300"
                                            }`}
                                        >
                                            <Icon className="w-5 h-5" />
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                            <Button onClick={updateStatus} loading={busy} disabled={status === assignment.status} className="w-full mt-4">
                                Save status
                            </Button>
                            <p className="text-xs text-slate-500 mt-3">Marking the job resolved also resolves the citizen&apos;s complaint and lets them rate the repair.</p>
                        </Card>

                        <Card>
                            <CardTitle icon={<MessageSquare />}>Work notes</CardTitle>
                            <form onSubmit={addComment} className="space-y-3 mb-6">
                                <TextArea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What was done, materials used, next steps…" aria-label="Work note" />
                                <Button type="submit" variant="secondary" disabled={busy || !comment.trim()} className="w-full">Add note</Button>
                            </form>
                            {assignment.comments?.length ? (
                                <ol className="relative space-y-5 border-l-2 border-slate-100 pl-5">
                                    {[...assignment.comments]
                                        .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
                                        .map((c) => (
                                            <li key={c.commentId} className="relative">
                                                <span className="absolute -left-[1.6rem] top-1 w-3 h-3 rounded-full bg-brand-500 ring-4 ring-surface" />
                                                <p className="text-xs font-semibold text-slate-400">{formatDate(c.createdAt)}</p>
                                                <p className="mt-1 text-sm text-slate-700 whitespace-pre-line">{c.comment}</p>
                                            </li>
                                        ))}
                                </ol>
                            ) : (
                                <p className="text-sm text-slate-500">No notes yet.</p>
                            )}
                        </Card>

                        {assignment.complaintId != null && <ComplaintChat complaintId={assignment.complaintId} />}

                        {assignment.complaintId != null && (
                            <Card>
                                <CardTitle icon={<History />}>Complaint history</CardTitle>
                                <Timeline complaintId={assignment.complaintId} refreshKey={historyKey} />
                            </Card>
                        )}
                    </div>
                </div>
            )}
        </PageShell>
    );
}
