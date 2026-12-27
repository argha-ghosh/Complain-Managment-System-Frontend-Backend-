"use client";

import { useState } from "react";
import { Check, Copy, Sparkles, X } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import { Alert, Badge, Button } from "@/components/ui";

type Suggestion = {
    title: string;
    description: string;
    category: string;
    priority: string;
    summary: string;
    reason: string;
    duplicates: { id: number; why: string }[];
    nearby: { id: number; title: string; status: string }[];
};

type Props = {
    title: string;
    description: string;
    place: { corporation: string; zone: string; ward: string };
    onApply: (title: string, description: string) => void;
};

/** "Improve with AI": tidies the draft and points out reports that look like the same problem. */
export default function AiHelper({ title, description, place, onApply }: Props) {
    const [result, setResult] = useState<Suggestion | null>(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const ready = title.trim().length >= 3 && description.trim().length >= 10;

    function ask() {
        setError("");
        setLoading(true);
        api.post<Suggestion>("/citizen/ai/assist", {
            title: title.trim(),
            description: description.trim(),
            ...(place.ward ? place : {}),
        })
            .then((r) => setResult(r.data))
            .catch((err) => setError(apiErrorMessage(err, "The AI helper could not answer right now.")))
            .finally(() => setLoading(false));
    }

    return (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
                <Sparkles className="w-5 h-5 text-slate-500" />
                <p className="flex-1 text-sm text-slate-700">
                    <b>Improve with AI</b> — clearer wording, a suggested category, and a check for reports that already describe this.
                </p>
                <Button variant="secondary" loading={loading} disabled={!ready} onClick={ask} title={ready ? undefined : "Write a title and a short description first"}>
                    {!loading && <Sparkles className="w-4 h-4" />} {result ? "Ask again" : "Improve"}
                </Button>
            </div>
            <Alert kind="error">{error}</Alert>
            {result && (
                <div className="space-y-3 rounded-lg bg-surface ring-1 ring-slate-200 p-4 animate-fade-up">
                    <div className="flex flex-wrap gap-2">
                        <Badge tone="sky">{result.category}</Badge>
                        <Badge tone={result.priority === "Urgent" || result.priority === "High" ? "amber" : "slate"}>Suggested priority: {result.priority}</Badge>
                    </div>
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Suggested title</p>
                        <p className="font-semibold">{result.title}</p>
                    </div>
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Suggested description</p>
                        <p className="text-sm whitespace-pre-line text-slate-700">{result.description}</p>
                    </div>
                    <p className="text-xs text-slate-500">{result.reason}</p>
                    {result.duplicates.length > 0 && (
                        <div className="rounded-lg bg-amber-50 ring-1 ring-amber-200 p-3 text-sm text-amber-900">
                            <p className="font-semibold mb-1">This might already be reported:</p>
                            <ul className="space-y-1">
                                {result.duplicates.map((d) => {
                                    const c = result.nearby.find((n) => n.id === d.id);
                                    return (
                                        <li key={d.id}>
                                            <a href={`/track?id=${d.id}`} target="_blank" rel="noreferrer" className="font-semibold underline">
                                                #{d.id} {c?.title}
                                            </a>{" "}
                                            — {d.why}
                                        </li>
                                    );
                                })}
                            </ul>
                            <p className="mt-2 text-xs">If it&apos;s the same problem, press <b>Me too</b> on it in the list above instead of filing a new report.</p>
                        </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                        <Button onClick={() => { onApply(result.title.slice(0, 100), result.description); setResult(null); }}>
                            <Check className="w-4 h-4" /> Use this wording
                        </Button>
                        <Button variant="ghost" onClick={() => navigator.clipboard?.writeText(`${result.title}\n\n${result.description}`)}>
                            <Copy className="w-4 h-4" /> Copy
                        </Button>
                        <Button variant="ghost" onClick={() => setResult(null)}>
                            <X className="w-4 h-4" /> Keep mine
                        </Button>
                    </div>
                    <p className="text-[11px] text-slate-400">Suggestions are written by Claude, an AI. Check them before you submit.</p>
                </div>
            )}
        </div>
    );
}
