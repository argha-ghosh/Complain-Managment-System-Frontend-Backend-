// Shared UI kit — every page is built from these so the whole app looks the same

import Link from "next/link";
import type { ReactNode, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { AlertTriangle, CheckCircle2, Info, Inbox, Loader2, Star } from "lucide-react";

/* ── Layout ──────────────────────────────────────────────────────────── */

export function PageShell({ children, width = "max-w-6xl" }: { children: ReactNode; width?: string }) {
    return (
        <div className="min-h-[calc(100vh-4rem)]">
            <div className={`${width} mx-auto px-4 sm:px-6 py-8 sm:py-10`}>{children}</div>
        </div>
    );
}

/**
 * Page title block. `icon` is accepted for older callers but shown small and muted
 * beside the eyebrow, not as a big coloured tile.
 */
export function PageHeader({ icon, title, subtitle, action, eyebrow }: { icon?: ReactNode; title: string; subtitle?: ReactNode; action?: ReactNode; eyebrow?: string }) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-6 mb-8 border-b border-slate-200">
            <div className="min-w-0 max-w-2xl">
                {(eyebrow || icon) && (
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-700 mb-2 [&>svg]:w-4 [&>svg]:h-4">
                        {icon}
                        {eyebrow}
                    </p>
                )}
                <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight">{title}</h1>
                {subtitle && <p className="text-slate-600 mt-2 leading-relaxed">{subtitle}</p>}
            </div>
            {action && <div className="flex flex-wrap gap-2">{action}</div>}
        </div>
    );
}

export function Card({ children, className = "", interactive = false }: { children: ReactNode; className?: string; interactive?: boolean }) {
    return (
        <div
            className={`min-w-0 bg-surface rounded-lg border border-slate-200 p-5 sm:p-6 ${
                interactive ? "transition-colors hover:border-slate-400" : ""
            } ${className}`}
        >
            {children}
        </div>
    );
}

export function CardTitle({ children, icon, action }: { children: ReactNode; icon?: ReactNode; action?: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-4">
            <h2 className="flex items-center gap-2 text-base font-bold [&>svg]:w-[18px] [&>svg]:h-[18px] [&>svg]:text-slate-400">
                {icon}
                {children}
            </h2>
            {action}
        </div>
    );
}

/* ── Feedback ────────────────────────────────────────────────────────── */

// True for nothing to show: null, false, "" or a list of only those
function isEmpty(node: ReactNode): boolean {
    if (Array.isArray(node)) return node.every(isEmpty);
    return node === null || node === undefined || node === false || node === "";
}

export function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
    if (isEmpty(children)) return null;
    const { style, Icon } = {
        error: { style: "bg-red-50 text-red-800 border-red-600", Icon: AlertTriangle },
        success: { style: "bg-brand-50 text-brand-800 border-brand-600", Icon: CheckCircle2 },
        info: { style: "bg-sky-50 text-sky-900 border-sky-600", Icon: Info },
    }[kind];
    return (
        <div role={kind === "error" ? "alert" : "status"} className={`flex gap-3 items-start rounded-md border-l-4 px-4 py-3 text-sm ${style}`}>
            <Icon className="w-5 h-5 shrink-0 mt-px" />
            <div className="min-w-0">{children}</div>
        </div>
    );
}

export function Spinner({ className = "w-5 h-5" }: { className?: string }) {
    return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

/** Shimmering placeholder block */
export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
    return <div aria-hidden className={`skeleton ${className}`} />;
}

/** Placeholder rows shaped like a list of items, with the label kept for screen readers */
export function SkeletonList({ rows = 3, label = "Loading…" }: { rows?: number; label?: ReactNode }) {
    return (
        <div role="status" className="divide-y divide-slate-100">
            <span className="sr-only">{label}</span>
            {Array.from({ length: rows }, (_, i) => (
                <div key={i} className="flex items-center gap-4 py-4 first:pt-1 last:pb-1" style={{ opacity: 1 - i * 0.18 }}>
                    <Skeleton className="w-10 h-10 !rounded-md shrink-0" />
                    <div className="flex-1 space-y-2">
                        <Skeleton className={`h-4 ${["w-2/3", "w-1/2", "w-3/5"][i % 3]}`} />
                        <Skeleton className={`h-3 ${["w-1/3", "w-2/5", "w-1/4"][i % 3]}`} />
                    </div>
                    <Skeleton className="hidden sm:block h-6 w-20 !rounded-full" />
                </div>
            ))}
        </div>
    );
}

export function EmptyState({ children, icon, loading }: { children: ReactNode; icon?: ReactNode; loading?: boolean }) {
    if (loading) return <SkeletonList label={children} />;
    return (
        <div className="flex flex-col items-center justify-center text-center py-10 px-4 text-slate-500">
            <div className="text-slate-300 mb-3 [&>svg]:w-8 [&>svg]:h-8">
                {icon ?? <Inbox />}
            </div>
            <div className="text-sm max-w-sm">{children}</div>
        </div>
    );
}

/* ── Forms ───────────────────────────────────────────────────────────── */

const baseInputClass =
    "h-11 rounded-md bg-surface px-3.5 text-[15px] text-slate-900 placeholder:text-slate-400 border border-slate-300 transition-colors " +
    "focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 hover:border-slate-400 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed " +
    "file:mr-3 file:my-1.5 file:rounded file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-slate-700 hover:file:bg-slate-200";

// Full width unless the caller sets its own width (w-auto, w-48, ...)
function inputClasses(extra?: string) {
    const hasWidth = /(^|\s)w-/.test(extra ?? "");
    return `${baseInputClass} ${hasWidth ? "" : "w-full"} ${extra ?? ""}`;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
    return (
        <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-slate-800">{label}</span>
            {children}
            {hint && <span className="text-xs text-slate-500">{hint}</span>}
        </label>
    );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
    const isFile = props.type === "file";
    return <input {...props} className={inputClasses(`${isFile ? "h-auto py-0 px-1.5" : ""} ${props.className ?? ""}`)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
    return <select {...props} className={inputClasses(`pr-9 ${props.className ?? ""}`)} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
    return <textarea {...props} className={inputClasses(`h-auto py-3 resize-none ${props.className ?? ""}`)} />;
}

/* ── Buttons ─────────────────────────────────────────────────────────── */

type Variant = "primary" | "secondary" | "danger" | "ghost";

const BUTTON_STYLES: Record<Variant, string> = {
    primary: "text-white bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 disabled:text-slate-500",
    secondary: "text-slate-800 bg-surface border border-slate-300 hover:border-slate-500 hover:bg-slate-50 disabled:opacity-50",
    danger: "text-red-700 bg-surface border border-red-300 hover:bg-red-50 hover:border-red-500 disabled:opacity-50",
    ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50",
};

const buttonBase =
    "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-md text-sm font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed [&>svg]:w-4 [&>svg]:h-4";

type ButtonProps = {
    children: ReactNode;
    variant?: Variant;
    type?: "button" | "submit";
    disabled?: boolean;
    loading?: boolean;
    onClick?: () => void;
    className?: string;
    /** Needed for icon-only buttons */
    "aria-label"?: string;
    title?: string;
};

export function Button({ children, variant = "primary", type = "button", disabled, loading, onClick, className = "", "aria-label": ariaLabel, title }: ButtonProps) {
    return (
        <button type={type} disabled={disabled || loading} onClick={onClick} aria-label={ariaLabel} title={title ?? ariaLabel} className={`${buttonBase} ${BUTTON_STYLES[variant]} ${className}`}>
            {loading && <Spinner className="w-4 h-4" />}
            {children}
        </button>
    );
}

export function ButtonLink({ href, children, variant = "primary", className = "" }: { href: string; children: ReactNode; variant?: Variant; className?: string }) {
    return (
        <Link href={href} className={`${buttonBase} ${BUTTON_STYLES[variant]} ${className}`}>
            {children}
        </Link>
    );
}

/* ── Data display ────────────────────────────────────────────────────── */

const STATUS_STYLES: Record<string, string> = {
    Pending: "bg-amber-50 text-amber-800 ring-amber-200 [--dot:var(--color-amber-500)]",
    Assigned: "bg-sky-50 text-sky-800 ring-sky-200 [--dot:var(--color-sky-500)]",
    "In Progress": "bg-indigo-50 text-indigo-800 ring-indigo-200 [--dot:var(--color-indigo-500)]",
    Resolved: "bg-brand-50 text-brand-800 ring-brand-200 [--dot:var(--color-brand-500)]",
    Rejected: "bg-red-50 text-red-700 ring-red-200 [--dot:var(--color-red-500)]",
};

export function StatusBadge({ status }: { status?: string }) {
    const s = status || "Pending";
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs font-semibold ring-1 whitespace-nowrap ${
                STATUS_STYLES[s] ?? "bg-slate-100 text-slate-700 ring-slate-200 [--dot:var(--color-slate-400)]"
            }`}
        >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--dot)]" />
            {s}
        </span>
    );
}

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "brand" | "sky" | "amber" }) {
    const tones = {
        slate: "bg-slate-100 text-slate-700",
        brand: "bg-brand-50 text-brand-700",
        sky: "bg-sky-50 text-sky-700",
        amber: "bg-amber-50 text-amber-800",
    };
    return <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

type Tone = "brand" | "amber" | "indigo" | "sky" | "rose" | "slate";

const TONES: Record<Tone, string> = {
    brand: "text-brand-700",
    amber: "text-amber-700",
    indigo: "text-indigo-700",
    sky: "text-sky-700",
    rose: "text-rose-700",
    slate: "text-slate-600",
};

export function IconTile({ children, tone = "brand", className = "w-12 h-12" }: { children: ReactNode; tone?: Tone; className?: string }) {
    return (
        <div className={`${className} shrink-0 rounded-md bg-slate-100 flex items-center justify-center [&>svg]:w-5 [&>svg]:h-5 ${TONES[tone]}`}>
            {children}
        </div>
    );
}

/** A figure with its label: the number carries the weight, the icon only hints at the topic. */
export function StatCard({ label, value, icon, tone = "brand" }: { label: string; value: ReactNode; icon: ReactNode; tone?: Tone }) {
    return (
        <Card className="!p-4 sm:!p-5">
            <div className={`flex items-center gap-1.5 text-sm text-slate-600 [&>svg]:w-4 [&>svg]:h-4 [&>svg]:shrink-0 ${TONES[tone]}`}>
                {icon}
                <span className="text-slate-600 leading-snug">{label}</span>
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">{value}</div>
        </Card>
    );
}

// Muted, readable pairs so different people get different initials discs
const AVATAR_COLOURS = [
    "bg-brand-100 text-brand-800",
    "bg-amber-100 text-amber-900",
    "bg-sky-100 text-sky-900",
    "bg-rose-100 text-rose-900",
    "bg-violet-100 text-violet-900",
    "bg-slate-200 text-slate-800",
];

function hash(text: string) {
    let h = 0;
    for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
}

export function Avatar({ name, src, size = "w-10 h-10" }: { name?: string; src?: string | null; size?: string }) {
    if (src) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={src} alt="" className={`${size} rounded-full object-cover`} />;
    }
    const initials = (name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
    return (
        <div className={`${size} shrink-0 rounded-full ${AVATAR_COLOURS[hash(name ?? "") % AVATAR_COLOURS.length]} flex items-center justify-center text-sm font-semibold`}>
            {initials}
        </div>
    );
}

/** Date without the time, e.g. "12 Mar 2024". */
export function formatDay(value?: string | Date | null) {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" });
}

export function formatDate(value?: string | Date | null) {
    if (!value) return "—";
    return new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

/** Read-only 1–5 star rating */
export function Stars({ rating, size = "w-4 h-4" }: { rating: number; size?: string }) {
    return (
        <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
            {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} className={`${size} ${n <= rating ? "fill-amber-400 text-amber-400" : "fill-slate-100 text-slate-200"}`} />
            ))}
        </span>
    );
}

/** Segmented filter, e.g. status tabs with counts */
export function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[] }) {
    return (
        <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-md bg-slate-100 p-1">
            {options.map((o) => {
                const active = o.value === value;
                return (
                    <button
                        key={o.value}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => onChange(o.value)}
                        className={`inline-flex items-center gap-1.5 h-9 px-3 rounded text-sm font-semibold transition-colors ${
                            active ? "bg-surface text-slate-900 shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        {o.label}
                        {o.count !== undefined && (
                            <span className={`text-xs tabular-nums ${active ? "text-brand-700" : "text-slate-500"}`}>{o.count}</span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
