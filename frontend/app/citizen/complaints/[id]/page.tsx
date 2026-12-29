"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import api, { apiErrorMessage } from "@/lib/api";
import type { CitizenComplaint } from "@/lib/types";
import ComplaintDetails from "@/components/ComplaintDetails";
import { ArrowLeft, History, QrCode, RotateCcw, Send, Star, Undo2 } from "lucide-react";
import { useSessionUser } from "@/lib/useSession";
import { REOPEN_WINDOW_DAYS } from "@/lib/photoLocation";
import Timeline from "@/components/Timeline";
import { toast } from "@/components/feedback";
import { Alert, Button, Card, CardTitle, EmptyState, Field, PageShell, TextArea } from "@/components/ui";
import { confirmDialog } from "@/components/feedback";
import ComplaintChat from "@/components/ComplaintChat";
import { useComplaintUpdates } from "@/lib/realtime";

const RATING_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

export default function CitizenComplaintPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const [complaint, setComplaint] = useState<CitizenComplaint | null>(null);
    const [error, setError] = useState("");
    const [rating, setRating] = useState(0);
    const [hover, setHover] = useState(0);
    const [comment, setComment] = useState("");
    const [feedbackError, setFeedbackError] = useState("");
    const [busy, setBusy] = useState(false);
    const [historyKey, setHistoryKey] = useState(0);

    const load = useCallback(() => {
        api.get<CitizenComplaint>(`/citizen/complaint/track/${id}`)
            .then((res) => setComplaint(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Complaint not found.")));
    }, [id]);

    useEffect(load, [load]);
    // Status, assignment and priority changes show up without a refresh
    useComplaintUpdates(Number(id), () => {
        load();
        setHistoryKey((k) => k + 1);
    });

    function submitFeedback(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setFeedbackError("");
        if (rating < 1) {
            setFeedbackError("Choose a rating from 1 to 5 stars.");
            return;
        }
        setBusy(true);
        api.post("/citizen/feedback", { complaintId: Number(id), rating, ...(comment.trim() ? { comment: comment.trim() } : {}) })
            .then(() => {
                toast.success("Thanks for your feedback!");
                load();
                setHistoryKey((k) => k + 1);
            })
            .catch((err) => setFeedbackError(apiErrorMessage(err, "Could not send feedback.")))
            .finally(() => setBusy(false));
    }

    async function withdraw() {
        if (!(await confirmDialog({ title: "Withdraw this report?", message: "It will be removed for good and officers will no longer see it.", confirmLabel: "Withdraw report", danger: true }))) return;
        setBusy(true);
        api.delete(`/citizen/complaint/${id}`)
            .then(() => {
                toast.success("Report withdrawn.");
                router.push("/citizen/dashboard");
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not withdraw the complaint.")))
            .finally(() => setBusy(false));
    }

    const shown = hover || rating;

    return (
        <PageShell width="max-w-3xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Link href="/citizen/dashboard" className="tap inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
                    <ArrowLeft className="w-4 h-4" /> My complaints
                </Link>
                <Link href={`/citizen/complaints/${id}/receipt`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
                    <QrCode className="w-4 h-4" /> Receipt &amp; QR code
                </Link>
            </div>
            <div className="mt-5 space-y-6">
                <Alert kind="error">{error}</Alert>
                {!complaint && !error && <Card><EmptyState loading>Loading complaint…</EmptyState></Card>}

                {complaint && (
                    <>
                        <Card className="sm:!p-8">
                            <ComplaintDetails complaint={complaint} />
                            {complaint.status === "Pending" && (
                                <div className="mt-7 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                                    <p className="text-sm text-slate-500">Reported by mistake? You can withdraw it until an officer picks it up.</p>
                                    <Button variant="danger" onClick={withdraw} disabled={busy}>
                                        <Undo2 /> Withdraw
                                    </Button>
                                </div>
                            )}
                        </Card>

                        {complaint.status === "Resolved" && !complaint.feedback && (
                            <Card className="sm:!p-8 !border-amber-300 !bg-amber-50/50">
                                <CardTitle icon={<Star />}>How was the repair?</CardTitle>
                                <form onSubmit={submitFeedback} className="space-y-5">
                                    <div className="flex flex-wrap items-center gap-4">
                                        <div className="flex gap-1" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
                                            {[1, 2, 3, 4, 5].map((n) => (
                                                <button
                                                    key={n}
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={rating === n}
                                                    aria-label={`${n} star${n > 1 ? "s" : ""}`}
                                                    onClick={() => setRating(n)}
                                                    onMouseEnter={() => setHover(n)}
                                                    className="p-1 rounded-lg transition hover:scale-110"
                                                >
                                                    <Star className={`w-9 h-9 transition ${n <= shown ? "fill-amber-400 text-amber-400" : "fill-slate-100 text-slate-300"}`} />
                                                </button>
                                            ))}
                                        </div>
                                        {shown > 0 && <span className="text-sm font-semibold text-amber-700">{RATING_WORDS[shown]}</span>}
                                    </div>
                                    <Field label="Comment (optional)">
                                        <TextArea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Anything you'd like to add?" />
                                    </Field>
                                    <Alert kind="error">{feedbackError}</Alert>
                                    <Button type="submit" loading={busy}>
                                        {!busy && <Send />} Send feedback
                                    </Button>
                                </form>
                            </Card>
                        )}

                        <ReopenCard complaint={complaint} onDone={() => { load(); setHistoryKey((k) => k + 1); }} />

                        <ComplaintChat complaintId={complaint.complaintId} closed={complaint.status === "Rejected"} />

                        <Card className="sm:!p-8">
                            <CardTitle icon={<History />}>History</CardTitle>
                            <Timeline complaintId={complaint.complaintId} refreshKey={historyKey} />
                        </Card>
                    </>
                )}
            </div>
        </PageShell>
    );
}

const MAX_REOPENS = 2;

/** "Still not fixed?" — the reporter can send a repair back within a week */
function ReopenCard({ complaint, onDone }: { complaint: CitizenComplaint; onDone: () => void }) {
    const me = useSessionUser();
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    // Read the clock once, when the card first shows
    const [now] = useState(Date.now);

    if (complaint.status !== "Resolved" || !complaint.resolvedAt) return null;
    if (!me || me.id !== complaint.citizenId) return null;
    const daysLeft = REOPEN_WINDOW_DAYS - (now - new Date(complaint.resolvedAt).getTime()) / 86_400_000;
    if (daysLeft <= 0 || (complaint.reopenCount ?? 0) >= MAX_REOPENS) return null;

    function submit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        if (reason.trim().length < 10) {
            setError("Tell us what's still wrong (at least 10 characters).");
            return;
        }
        setBusy(true);
        api.post(`/citizen/complaint/${complaint.complaintId}/reopen`, { reason: reason.trim() })
            .then(() => {
                toast.success("Reopened. The engineer and officer have been told.");
                setOpen(false);
                setReason("");
                onDone();
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not reopen the report.")))
            .finally(() => setBusy(false));
    }

    const left = Math.ceil(daysLeft);
    return (
        <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="font-semibold text-slate-900">Still not fixed?</h2>
                    <p className="text-sm text-slate-500">
                        If the problem is still there or came back, send it back to the repair team. You can do this for {left} more day{left === 1 ? "" : "s"}.
                    </p>
                </div>
                {!open && (
                    <Button variant="secondary" onClick={() => setOpen(true)}>
                        <RotateCcw /> It&apos;s not fixed
                    </Button>
                )}
            </div>
            {open && (
                <form onSubmit={submit} className="mt-4 space-y-3">
                    <Field label="What's still wrong?">
                        <TextArea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The pothole was filled with loose gravel and it's back after one day of rain." maxLength={1000} />
                    </Field>
                    <Alert kind="error">{error}</Alert>
                    <div className="flex flex-wrap gap-2">
                        <Button type="submit" variant="danger" loading={busy}>{!busy && <RotateCcw />} Reopen the report</Button>
                        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                    </div>
                </form>
            )}
        </Card>
    );
}
