import Link from "next/link";
import { CalendarClock, CalendarX2, CheckCircle2, Clock, Copy, ExternalLink, MapPin, RefreshCw, RotateCcw, ShieldAlert, ShieldCheck, Users, Wrench, XCircle } from "lucide-react";
import { isOverdue, type CitizenComplaint } from "@/lib/types";
import MiniMap from "@/components/MiniMap";
import { uploadUrl } from "@/lib/api";
import { Stars, StatusBadge, formatDate, formatDay } from "@/components/ui";

const STEPS = [
    { status: "Pending", label: "Reported", Icon: Clock },
    { status: "In Progress", label: "Being repaired", Icon: Wrench },
    { status: "Resolved", label: "Resolved", Icon: CheckCircle2 },
];

/** Read-only view of a citizen complaint, with a progress tracker. */
export default function ComplaintDetails({ complaint }: { complaint: CitizenComplaint }) {
    const img = uploadUrl(complaint.imageUrl);
    const rejected = complaint.status === "Rejected";
    const stepIndex = STEPS.findIndex((s) => s.status === complaint.status);

    return (
        <div className="space-y-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Complaint #{complaint.complaintId}</p>
                    <h2 className="mt-1 text-2xl font-bold">{complaint.title}</h2>
                    <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
                        <MapPin className="w-4 h-4 text-brand-600" />
                        {complaint.area ? `${complaint.area} · ` : ""}{complaint.ward} · {complaint.zone} · {complaint.corporation}
                    </p>
                </div>
                <StatusBadge status={complaint.status} />
            </div>

            {/* Progress tracker */}
            {rejected ? (
                complaint.mergedIntoId ? (
                    <div className="flex items-center gap-3 rounded-md border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                        <Copy className="w-5 h-5 shrink-0 text-slate-500" />
                        <p>
                            Joined with <OtherReport id={complaint.mergedIntoId} />, which reports the same problem. Follow that report for updates.
                        </p>
                    </div>
                ) : (
                    <div className="flex items-center gap-3 rounded-xl bg-red-50 ring-1 ring-red-200 px-4 py-3 text-sm text-red-700">
                        <XCircle className="w-5 h-5 shrink-0" /> This complaint was rejected by the city corporation.
                    </div>
                )
            ) : (
                <ol className="grid grid-cols-3">
                    {STEPS.map(({ status, label, Icon }, i) => {
                        const done = i <= stepIndex;
                        const current = i === stepIndex;
                        return (
                            <li key={status} aria-current={current ? "step" : undefined} className="relative flex flex-col items-center text-center">
                                {i > 0 && (
                                    <span className={`absolute top-5 right-1/2 w-full h-1 -translate-y-1/2 rounded-full ${done ? "bg-brand-500" : "bg-slate-200"}`} aria-hidden />
                                )}
                                <span
                                    className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center ring-4 ring-surface transition ${
                                        done ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-400"
                                    }`}
                                >
                                    <Icon className="w-5 h-5" />
                                </span>
                                <span className={`mt-2 text-xs font-semibold ${done ? "text-brand-800" : "text-slate-400"}`}>{label}</span>
                            </li>
                        );
                    })}
                </ol>
            )}

            <ReportNotes complaint={complaint} />

            {(complaint.upvoteCount ?? 0) > 0 && (
                <p className="flex items-center gap-2 text-sm font-semibold text-brand-800">
                    <Users className="w-4 h-4" />
                    {complaint.upvoteCount} other {complaint.upvoteCount === 1 ? "person is" : "people are"} affected by this problem
                </p>
            )}

            <p className="text-slate-700 leading-relaxed whitespace-pre-line">{complaint.description}</p>

            {complaint.latitude != null && complaint.longitude != null && (
                <div className="space-y-2">
                    <MiniMap id={complaint.complaintId} lat={complaint.latitude} lng={complaint.longitude} status={complaint.status} title={complaint.title} />
                    <a
                        href={`https://www.openstreetmap.org/?mlat=${complaint.latitude}&mlon=${complaint.longitude}#map=18/${complaint.latitude}/${complaint.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                    >
                        Open in OpenStreetMap <ExternalLink className="w-3 h-3" />
                    </a>
                </div>
            )}

            {img && (
                <a href={img} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl ring-1 ring-slate-200 bg-slate-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img} alt="Photo of the reported problem" className="w-full max-h-[28rem] object-contain" />
                </a>
            )}

            <dl className="grid sm:grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
                    <CalendarClock className="w-5 h-5 text-slate-400" />
                    <div>
                        <dt className="text-xs text-slate-500">Reported</dt>
                        <dd className="font-semibold text-slate-800">{formatDate(complaint.createdAt)}</dd>
                    </div>
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
                    <RefreshCw className="w-5 h-5 text-slate-400" />
                    <div>
                        <dt className="text-xs text-slate-500">Last update</dt>
                        <dd className="font-semibold text-slate-800">{formatDate(complaint.updatedAt)}</dd>
                    </div>
                </div>
                {complaint.dueDate && complaint.status !== "Resolved" && complaint.status !== "Rejected" && (
                    <div className={`sm:col-span-2 flex items-center gap-3 rounded-xl px-4 py-3 ${isOverdue(complaint) ? "bg-red-50 text-red-700" : "bg-slate-50"}`}>
                        <CalendarX2 className="w-5 h-5 opacity-60" />
                        <div>
                            <dt className="text-xs opacity-80">Target repair date</dt>
                            <dd className="font-semibold">{formatDay(complaint.dueDate)}{isOverdue(complaint) ? " · overdue" : ""}</dd>
                        </div>
                    </div>
                )}
            </dl>

            {complaint.feedback && (
                <figure className="rounded-2xl bg-amber-50/70 ring-1 ring-amber-200 px-5 py-4">
                    <div className="flex items-center justify-between gap-3">
                        <figcaption className="text-sm font-semibold text-slate-700">Citizen&apos;s rating</figcaption>
                        <Stars rating={complaint.feedback.rating} />
                    </div>
                    {complaint.feedback.comment && <blockquote className="mt-2 text-slate-700">&ldquo;{complaint.feedback.comment}&rdquo;</blockquote>}
                </figure>
            )}
        </div>
    );
}

/** Link to another report's public tracking page */
function OtherReport({ id }: { id: number }) {
    return (
        <Link href={`/track?id=${id}`} className="font-semibold underline underline-offset-2">
            report #{id}
        </Link>
    );
}

/** Duplicate, reopen and repair-proof notes that apply to this report */
function ReportNotes({ complaint: c }: { complaint: CitizenComplaint }) {
    const notes: React.ReactNode[] = [];
    if (c.duplicateOfId && !c.mergedIntoId) {
        notes.push(
            <div key="dup" className="flex gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <Copy className="w-5 h-5 shrink-0" />
                <p>
                    Possibly the same problem as <OtherReport id={c.duplicateOfId} />
                    {c.duplicateReason === "photo" ? ": the photo matches." : ": it was pinned only a few metres away."} An officer will check.
                </p>
            </div>,
        );
    }
    if ((c.reopenCount ?? 0) > 0) {
        notes.push(
            <div key="reopen" className="flex gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <RotateCcw className="w-5 h-5 shrink-0" />
                <div>
                    <p className="font-semibold">
                        Reopened {c.reopenCount === 1 ? "once" : `${c.reopenCount} times`}: the reporter said the repair didn&apos;t work
                        {c.reopenedAt ? ` (${formatDay(c.reopenedAt)})` : ""}
                    </p>
                    {c.reopenReason && <p className="mt-1">&ldquo;{c.reopenReason}&rdquo;</p>}
                </div>
            </div>,
        );
    }
    if (c.status === "Resolved" && c.repairProof) {
        const proof = {
            verified: { Icon: ShieldCheck, text: "Repair confirmed with an \"after\" photo taken at the reported spot.", tone: "border-brand-200 bg-brand-50 text-brand-800" },
            no_pin: { Icon: ShieldCheck, text: "Closed with an \"after\" photo. The report had no map pin, so the photo's location couldn't be checked.", tone: "border-slate-300 bg-slate-50 text-slate-700" },
            officer_closed: { Icon: ShieldAlert, text: "Closed by an officer without an on-site \"after\" photo.", tone: "border-amber-300 bg-amber-50 text-amber-900" },
        }[c.repairProof];
        if (proof) {
            notes.push(
                <div key="proof" className={`flex gap-3 rounded-md border px-4 py-3 text-sm ${proof.tone}`}>
                    <proof.Icon className="w-5 h-5 shrink-0" />
                    <p>{proof.text}</p>
                </div>,
            );
        }
    }
    return notes.length ? <div className="space-y-3">{notes}</div> : null;
}
