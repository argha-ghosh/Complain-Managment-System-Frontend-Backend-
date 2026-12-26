"use client";

import { useEffect, useState, type SyntheticEvent } from "react";
import { Search } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import type { CitizenComplaint } from "@/lib/types";
import ComplaintDetails from "@/components/ComplaintDetails";
import { Alert, Button, Card, Input, PageHeader, PageShell } from "@/components/ui";

// Public page: anyone with a complaint number can check its status
export default function TrackComplaint({ initialId = "" }: { initialId?: string }) {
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
            <PageHeader eyebrow="Public" icon={<Search />} title="Track a complaint" subtitle="Enter the number you got when the problem was reported. No login needed." />
            <Card className="mb-6 !p-3">
                <form onSubmit={handleSubmit} className="flex gap-2">
                    <div className="relative flex-1">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-300 pointer-events-none">#</span>
                        <Input
                            value={id}
                            onChange={(e) => setId(e.target.value)}
                            placeholder="Complaint number"
                            inputMode="numeric"
                            aria-label="Complaint number"
                            autoFocus
                            className="pl-9 h-12 text-base"
                        />
                    </div>
                    <Button type="submit" loading={loading} className="h-12">
                        {!loading && <Search />} Track
                    </Button>
                </form>
            </Card>
            <Alert kind="error">{error}</Alert>
            {complaint && (
                <Card className="sm:!p-8 animate-fade-up">
                    <ComplaintDetails complaint={complaint} />
                </Card>
            )}
        </PageShell>
    );
}
