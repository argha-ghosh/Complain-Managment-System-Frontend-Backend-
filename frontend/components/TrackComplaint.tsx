"use client";

import { useEffect, useState, type SyntheticEvent } from "react";
import { Search } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import type { CitizenComplaint } from "@/lib/types";
import ComplaintDetails from "@/components/ComplaintDetails";
import { Alert, Button, Card, Input, PageHeader, PageShell } from "@/components/ui";
import { useT } from "@/components/i18n";

// Public page: anyone with a complaint number can check its status
export default function TrackComplaint({ initialId = "" }: { initialId?: string }) {
    const t = useT();
    const startId = /^\d+$/.test(initialId) ? initialId : "";
    const [id, setId] = useState(startId);
    const [complaint, setComplaint] = useState<CitizenComplaint | null>(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(!!startId);

    // Opened from a link like /track?id=12 → look it up straight away
    useEffect(() => {
        if (!startId) return;
        api.get<CitizenComplaint>(`/citizen/complaint/track/${startId}`)
            .then((res) => setComplaint(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Complaint not found.")))
            .finally(() => setLoading(false));
    }, [startId]);

    function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        setComplaint(null);
        const value = id.trim().replace(/^#/, "");
        if (!/^\d+$/.test(value)) {
            setError("Enter a complaint number, e.g. 12.");
            return;
        }
        setLoading(true);
        api.get<CitizenComplaint>(`/citizen/complaint/track/${value}`)
            .then((res) => setComplaint(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Complaint not found.")))
            .finally(() => setLoading(false));
    }

    return (
        <PageShell width="max-w-3xl">
            <PageHeader title={t("Track a complaint")} subtitle={t("Enter the number you got when the problem was reported. No login needed.")} />
            <form onSubmit={handleSubmit} className="mb-6">
                <label htmlFor="track-id" className="block text-sm font-semibold text-slate-800 mb-1.5">{t("Complaint number")}</label>
                <div className="flex gap-2 max-w-md">
                    <div className="relative flex-1">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-slate-400 pointer-events-none">#</span>
                        <Input
                            id="track-id"
                            value={id}
                            onChange={(e) => setId(e.target.value)}
                            placeholder={t("e.g. 1042")}
                            inputMode="numeric"
                            autoFocus
                            className="pl-8 text-base"
                        />
                    </div>
                    <Button type="submit" loading={loading}>
                        {!loading && <Search />} {t("Track")}
                    </Button>
                </div>
            </form>
            <Alert kind="error">{error}</Alert>
            {complaint && (
                <Card className="sm:!p-8">
                    <ComplaintDetails complaint={complaint} />
                </Card>
            )}
            {!complaint && !loading && (
                <div className="mt-10 border-t border-slate-200 pt-6 text-sm text-slate-600 space-y-4 max-w-xl">
                    <div>
                        <h2 className="font-semibold text-slate-900">{t("Can't find your number?")}</h2>
                        <p className="mt-1">{t("It was shown on screen right after you reported, and it's on your receipt. If you have an account, all your reports are listed on your dashboard.")}</p>
                    </div>
                    <div>
                        <h2 className="font-semibold text-slate-900">{t("Didn't report it yourself?")}</h2>
                        <p className="mt-1">
                            {t("Find it on the")}{" "}
                            <a href="/map" className="font-semibold text-brand-700 underline underline-offset-2">{t("problem map")}</a>{" "}
                            {t("instead, where every pinned report is shown by area.")}
                        </p>
                    </div>
                </div>
            )}
        </PageShell>
    );
}
