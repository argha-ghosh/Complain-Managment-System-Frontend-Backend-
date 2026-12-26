// Shared UI kit — every page is built from these so the whole app looks the same

import Link from "next/link";
import type { ReactNode, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { AlertTriangle, CheckCircle2, Info, Inbox, Loader2, Star } from "lucide-react";

/* ── Layout ──────────────────────────────────────────────────────────── */

export function PageShell({ children, width = "max-w-6xl" }: { children: ReactNode; width?: string }) {
    return (
        <div className="relative isolate min-h-[calc(100vh-4rem)]">
            {/* soft brand glow behind the page header */}
            <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-72 bg-mesh opacity-70" />
            <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-72 bg-grid [mask-image:linear-gradient(to_bottom,black,transparent)]" />
            <div className={`${width} mx-auto px-4 sm:px-6 py-10 animate-fade-up`}>{children}</div>
        </div>
    );
}

export function PageHeader({ icon, title, subtitle, action, eyebrow }: { icon?: ReactNode; title: string; subtitle?: ReactNode; action?: ReactNode; eyebrow?: string }) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div className="flex items-center gap-4 min-w-0">
                {icon && (
                    <div className="w-14 h-14 shrink-0 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-glow [&>svg]:w-7 [&>svg]:h-7">
                        {icon}
                    </div>
                )}
                <div className="min-w-0">
                    {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700 mb-1">{eyebrow}</p>}
                    <h1 className="text-2xl sm:text-3xl font-extrabold">{title}</h1>
                    {subtitle && <p className="text-slate-500 mt-1">{subtitle}</p>}
                </div>
            </div>
            {action && <div className="flex flex-wrap gap-2">{action}</div>}
        </div>
    );
}

export function Card({ children, className = "", interactive = false }: { children: ReactNode; className?: string; interactive?: boolean }) {
    return (
        <div
            className={`bg-surface rounded-2xl ring-1 ring-slate-200/80 shadow-soft p-6 ${
                interactive ? "transition duration-200 hover:-translate-y-0.5 hover:shadow-lift hover:ring-brand-300" : ""
            } ${className}`}
        >
            {children}
        </div>
    );
}

export function CardTitle({ children, icon, action }: { children: ReactNode; icon?: ReactNode; action?: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-3 mb-5">
            <h2 className="flex items-center gap-2 text-lg font-bold [&>svg]:w-5 [&>svg]:h-5 [&>svg]:text-brand-600">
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
        error: { style: "bg-red-50 text-red-700 ring-red-200", Icon: AlertTriangle },
        success: { style: "bg-brand-50 text-brand-800 ring-brand-200", Icon: CheckCircle2 },
        info: { style: "bg-sky-50 text-sky-800 ring-sky-200", Icon: Info },
    }[kind];
    return (
        <div role={kind === "error" ? "alert" : "status"} className={`flex gap-3 items-start rounded-xl ring-1 px-4 py-3 text-sm animate-fade-up ${style}`}>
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
                    <Skeleton className="w-11 h-11 !rounded-xl shrink-0" />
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
        <div className="flex flex-col items-center justify-center text-center py-12 px-4 text-slate-500">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3 [&>svg]:w-7 [&>svg]:h-7">
                {icon ?? <Inbox />}
            </div>
            <div className="text-sm max-w-sm">{children}</div>
        </div>
    );
}

/* ── Forms ───────────────────────────────────────────────────────────── */

const baseInputClass =
    "h-11 rounded-xl bg-surface px-4 text-sm text-slate-800 placeholder:text-slate-400 ring-1 ring-slate-300 shadow-sm transition " +
    "focus:outline-none focus:ring-2 focus:ring-brand-500 hover:ring-slate-400 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed " +
    "file:mr-3 file:my-1.5 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100";

// Full width unless the caller sets its own width (w-auto, w-48, ...)
function inputClasses(extra?: string) {
    const hasWidth = /(^|\s)w-/.test(extra ?? "");
    return `${baseInputClass} ${hasWidth ? "" : "w-full"} ${extra ?? ""}`;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
    return (
        <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-slate-700">{label}</span>
            {children}
            {hint && <span className="text-xs text-slate-400">{hint}</span>}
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
    primary:
        "text-white bg-gradient-to-b from-brand-500 to-brand-700 shadow-glow hover:from-brand-600 hover:to-brand-800 disabled:from-brand-300 disabled:to-brand-400 disabled:shadow-none",
    secondary: "text-slate-700 bg-surface ring-1 ring-slate-300 shadow-sm hover:bg-slate-50 hover:ring-slate-400 disabled:opacity-50",
    danger: "text-red-600 bg-surface ring-1 ring-red-200 shadow-sm hover:bg-red-50 hover:ring-red-300 disabled:opacity-50",
    ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50",
};

const buttonBase =
    "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl text-sm font-semibold whitespace-nowrap transition active:scale-[0.98] disabled:cursor-not-allowed [&>svg]:w-4 [&>svg]:h-4";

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
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 whitespace-nowrap ${
                STATUS_STYLES[s] ?? "bg-slate-100 text-slate-700 ring-slate-200 [--dot:var(--color-slate-400)]"
            }`}
        >
            <span className={`w-1.5 h-1.5 rounded-full bg-[var(--dot)] ${s === "In Progress" ? "animate-pulse" : ""}`} />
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
    return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

type Tone = "brand" | "amber" | "indigo" | "sky" | "rose" | "slate";

const TONES: Record<Tone, string> = {
    brand: "bg-brand-50 text-brand-600 ring-brand-100",
    amber: "bg-amber-50 text-amber-600 ring-amber-100",
    indigo: "bg-indigo-50 text-indigo-600 ring-indigo-100",
    sky: "bg-sky-50 text-sky-600 ring-sky-100",
    rose: "bg-rose-50 text-rose-600 ring-rose-100",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function IconTile({ children, tone = "brand", className = "w-12 h-12" }: { children: ReactNode; tone?: Tone; className?: string }) {
    return (
        <div className={`${className} shrink-0 rounded-xl ring-1 flex items-center justify-center [&>svg]:w-6 [&>svg]:h-6 ${TONES[tone]}`}>
            {children}
        </div>
    );
}

export function StatCard({ label, value, icon, tone = "brand" }: { label: string; value: ReactNode; icon: ReactNode; tone?: Tone }) {
    return (
        <Card className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 !p-4 sm:!p-5">
            <IconTile tone={tone} className="w-10 h-10 sm:w-12 sm:h-12">{icon}</IconTile>
            <div className="min-w-0">
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums">{value}</div>
                <div className="text-sm text-slate-500 leading-snug">{label}</div>
            </div>
        </Card>
    );
}

export function Avatar({ name, src, size = "w-10 h-10" }: { name?: string; src?: string | null; size?: string }) {
    if (src) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={src} alt="" className={`${size} rounded-full object-cover ring-2 ring-surface shadow-sm`} />;
    }
    const initials = (name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
    return (
        <div className={`${size} shrink-0 rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-white flex items-center justify-center text-sm font-bold ring-2 ring-surface shadow-sm`}>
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
        <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
            {options.map((o) => {
                const active = o.value === value;
                return (
                    <button
                        key={o.value}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => onChange(o.value)}
                        className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-semibold transition ${
                            active ? "bg-surface text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                        }`}
                    >
                        {o.label}
                        {o.count !== undefined && (
                            <span className={`rounded-full px-1.5 text-xs tabular-nums ${active ? "bg-brand-100 text-brand-800" : "bg-slate-200 text-slate-600"}`}>{o.count}</span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
