"use client";

import { useState } from "react";
import { ThumbsUp } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import { toast } from "@/components/feedback";

/** "Me too" toggle for citizens affected by someone else's report. */
export default function UpvoteButton({ complaintId, count, upvoted, disabled, onChange, size = "md" }: {
    complaintId: number;
    count: number;
    upvoted: boolean;
    disabled?: boolean;
    onChange?: (state: { upvoted: boolean; count: number }) => void;
    size?: "sm" | "md";
}) {
    const [busy, setBusy] = useState(false);
    function toggle() {
        setBusy(true);
        api.post<{ upvoted: boolean; count: number }>(`/citizen/complaint/${complaintId}/upvote`)
            .then(({ data }) => {
                onChange?.(data);
                toast.success(data.upvoted ? "Added — officers can see more people are affected." : "Removed your “me too”.");
            })
            .catch((err) => toast.error(apiErrorMessage(err, "Could not update.")))
            .finally(() => setBusy(false));
    }
    return (
        <button
            type="button"
            onClick={toggle}
            disabled={disabled || busy}
            aria-pressed={upvoted}
            title={upvoted ? "You're affected too — click to undo" : "I'm affected by this too"}
            className={`inline-flex items-center gap-1.5 rounded-lg font-semibold transition disabled:opacity-60 ${size === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3 text-sm"} ${
                upvoted ? "bg-brand-600 text-white shadow-glow hover:bg-brand-700" : "bg-surface text-slate-700 ring-1 ring-slate-300 hover:ring-brand-400 hover:text-brand-700"
            }`}
        >
            <ThumbsUp className={`${size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"} ${upvoted ? "fill-white/30" : ""}`} />
            Me too
            <span className={`tabular-nums rounded-full px-1.5 ${upvoted ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>{count}</span>
        </button>
    );
}
