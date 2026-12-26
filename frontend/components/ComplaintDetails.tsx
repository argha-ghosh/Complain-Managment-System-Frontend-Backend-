import { CalendarClock, CheckCircle2, Clock, MapPin, RefreshCw, Wrench, XCircle } from "lucide-react";
import type { CitizenComplaint } from "@/lib/types";
import { uploadUrl } from "@/lib/api";
import { Stars, StatusBadge, formatDate } from "@/components/ui";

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
                    <h2 className="mt-1 text-2xl font-extrabold">{complaint.title}</h2>
                    <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
                        <MapPin className="w-4 h-4 text-brand-600" />
                        {complaint.corporation} · {complaint.zone} · {complaint.ward}
                    </p>
                </div>
                <StatusBadge status={complaint.status} />
            </div>

            {/* Progress tracker */}
            {rejected ? (
                <div className="flex items-center gap-3 rounded-xl bg-red-50 ring-1 ring-red-200 px-4 py-3 text-sm text-red-700">
                    <XCircle className="w-5 h-5 shrink-0" /> This complaint was rejected by the city corporation.
                </div>
            ) : (
                <ol className="grid grid-cols-3">
                    {STEPS.map(({ status, label, Icon }, i) => {
                        const done = i <= stepIndex;
                        const current = i === stepIndex;
                        return (
                            <li key={status} className="relative flex flex-col items-center text-center">
                                {i > 0 && (
                                    <span className={`absolute top-5 right-1/2 w-full h-1 -translate-y-1/2 rounded-full ${done ? "bg-brand-500" : "bg-slate-200"}`} aria-hidden />
                                )}
                                <span
                                    className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center ring-4 ring-white transition ${
                                        done ? "bg-brand-600 text-white shadow-glow" : "bg-slate-100 text-slate-400"
                                    } ${current && status !== "Resolved" ? "animate-pulse" : ""}`}
                                >
                                    <Icon className="w-5 h-5" />
                                </span>
                                <span className={`mt-2 text-xs font-semibold ${done ? "text-brand-800" : "text-slate-400"}`}>{label}</span>
                            </li>
                        );
                    })}
                </ol>
            )}

            <p className="text-slate-700 leading-relaxed whitespace-pre-line">{complaint.description}</p>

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
