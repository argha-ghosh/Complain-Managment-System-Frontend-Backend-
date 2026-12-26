import Link from "next/link";

/** Brand mark: a road with a water drop, in a rounded gradient tile. */
export function LogoMark({ className = "w-10 h-10" }: { className?: string }) {
    return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
            <defs>
                <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#06c3a5" />
                    <stop offset="1" stopColor="#067c6e" />
                </linearGradient>
            </defs>
            <rect width="64" height="64" rx="16" fill="url(#logo-g)" />
            <path d="M22 54 L29 12 M42 54 L35 12" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
            <path d="M32 46v-5 M32 34v-5 M32 22v-4" stroke="#fde68a" strokeWidth="3" strokeLinecap="round" />
            <path d="M49 20c0 4-2.7 7-6 7s-6-3-6-7c0-4 6-11 6-11s6 7 6 11z" fill="#fff" />
        </svg>
    );
}

/** `compact` hides the wordmark between lg and xl, where a busy navbar needs the room */
export default function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
    return (
        <Link href="/" className="flex items-center gap-3 group" aria-label="Dhaka Road & Drainage — home">
            <LogoMark className="w-10 h-10 shrink-0 transition-transform group-hover:scale-105" />
            <span className={`leading-tight whitespace-nowrap ${compact ? "lg:hidden xl:block" : ""}`}>
                <span className={`block font-extrabold tracking-tight ${light ? "text-white" : "text-slate-900"}`}>
                    Dhaka Road <span className="text-brand-500">&amp;</span> Drainage
                </span>
                <span className={`block text-[11px] font-medium uppercase tracking-[0.14em] ${light ? "text-slate-400" : "text-slate-500"}`}>
                    Issue Reporting System
                </span>
            </span>
        </Link>
    );
}
