import { AlarmClock, Flag } from "lucide-react";
import { isOverdue, type CitizenComplaint } from "@/lib/types";
import { formatDay } from "@/components/ui";

export const PRIORITY_STYLE: Record<string, string> = {
    Urgent: "bg-red-50 text-red-700 ring-red-200",
    High: "bg-orange-50 text-orange-700 ring-orange-200",
    Medium: "bg-sky-50 text-sky-700 ring-sky-200",
    Low: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function PriorityBadge({ priority }: { priority?: string }) {
    const p = priority || "Medium";
    return (
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 whitespace-nowrap ${PRIORITY_STYLE[p] ?? PRIORITY_STYLE.Medium}`}>
            <Flag className="w-3 h-3" /> {p}
        </span>
    );
}

/** "Due 12 Mar 2026" or a red "Overdue since …" for open complaints with a deadline */
export function DueChip({ complaint }: { complaint: Pick<CitizenComplaint, "dueDate" | "status"> }) {
    if (!complaint.dueDate || complaint.status === "Resolved" || complaint.status === "Rejected") return null;
    const overdue = isOverdue(complaint);
    return (
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 whitespace-nowrap ${overdue ? "bg-red-50 text-red-700 ring-red-200" : "bg-slate-100 text-slate-600 ring-slate-200"}`}>
            <AlarmClock className="w-3 h-3" /> {overdue ? "Overdue since" : "Due"} {formatDay(complaint.dueDate)}
        </span>
    );
}
