"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ArrowLeft, Printer, Share2 } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import type { CitizenComplaint } from "@/lib/types";
import Logo from "@/components/Logo";
import { Alert, Button, Card, EmptyState, PageShell, StatusBadge, formatDate } from "@/components/ui";

/** A printable receipt; the QR code opens the public tracking page for this report. */
export default function ReceiptPage() {
    const { id } = useParams<{ id: string }>();
    const [complaint, setComplaint] = useState<CitizenComplaint | null>(null);
    const [qr, setQr] = useState("");
    const [trackUrl, setTrackUrl] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        const url = `${window.location.origin}/track?id=${id}`;
        api.get<CitizenComplaint>(`/citizen/complaint/track/${id}`)
            .then(async (res) => {
                const image = await QRCode.toDataURL(url, { width: 480, margin: 1, errorCorrectionLevel: "M", color: { dark: "#0f172a", light: "#ffffff" } });
                setComplaint(res.data);
                setTrackUrl(url);
                setQr(image);
            })
            .catch((err) => setError(apiErrorMessage(err, "Complaint not found.")));
    }, [id]);

    async function share() {
        const data = { title: `Complaint #${id}`, text: `Track complaint #${id}`, url: trackUrl };
        if (navigator.share) await navigator.share(data).catch(() => undefined);
        else await navigator.clipboard?.writeText(trackUrl);
    }

    return (
        <PageShell width="max-w-xl">
            <div className="print:hidden flex flex-wrap items-center justify-between gap-3 mb-5">
                <Link href={`/citizen/complaints/${id}`} className="tap inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
                    <ArrowLeft className="w-4 h-4" /> Back to the complaint
                </Link>
                <div className="flex gap-2">
                    <Button variant="secondary" onClick={share} disabled={!trackUrl}><Share2 className="w-4 h-4" /> Share</Button>
                    <Button onClick={() => window.print()} disabled={!complaint}><Printer className="w-4 h-4" /> Print</Button>
                </div>
            </div>
            <Alert kind="error">{error}</Alert>
            {!complaint && !error && <Card><EmptyState loading>Preparing the receipt…</EmptyState></Card>}
            {complaint && (
                <Card className="receipt sm:!p-10 print:shadow-none print:ring-0">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-dashed border-slate-300 pb-5">
                        <Logo />
                        <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">Receipt</span>
                    </div>
                    <div className="py-6 text-center">
                        <p className="text-sm text-slate-500">Tracking number</p>
                        <p className="text-5xl font-bold tabular-nums text-slate-900">#{complaint.complaintId}</p>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {qr && <img src={qr} alt={`QR code that opens the tracking page for complaint ${complaint.complaintId}`} className="mx-auto mt-6 w-56 h-56 rounded-xl ring-1 ring-slate-200" />}
                        <p className="mt-3 text-xs text-slate-500">Scan to see the latest status, or visit</p>
                        <p className="text-xs font-semibold text-slate-700 break-all">{trackUrl}</p>
                    </div>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-dashed border-slate-300 pt-5 text-sm">
                        <dt className="text-slate-500">Problem</dt>
                        <dd className="font-semibold text-slate-800">{complaint.title}</dd>
                        <dt className="text-slate-500">Where</dt>
                        <dd className="text-slate-800">{complaint.area ? `${complaint.area}, ` : ""}{complaint.ward}, {complaint.zone}, {complaint.corporation}</dd>
                        <dt className="text-slate-500">Reported</dt>
                        <dd className="text-slate-800">{formatDate(complaint.createdAt)}</dd>
                        <dt className="text-slate-500">Status</dt>
                        <dd><StatusBadge status={complaint.status} /></dd>
                    </dl>
                    <p className="mt-6 text-center text-[11px] text-slate-400">Keep this receipt. Quote the tracking number if you contact your zone office.</p>
                </Card>
            )}
        </PageShell>
    );
}
