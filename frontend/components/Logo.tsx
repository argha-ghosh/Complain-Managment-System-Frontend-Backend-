import Link from "next/link";

/** Brand mark: a road seen from above, with amber centre markings, on a flag-green tile. */
export function LogoMark({ className = "w-10 h-10" }: { className?: string }) {
    return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
            <rect width="64" height="64" rx="12" fill="#006a4e" />
            <path d="M19 56 L28 10 M45 56 L36 10" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
            <path d="M32 50v-7 M32 36v-6 M32 23v-5" stroke="#f5b800" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
    );
}

/** `compact` hides the wordmark between lg and xl, where a busy navbar needs the room */
export default function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
    return (
        <Link href="/" className="flex items-center gap-3 group" aria-label="Dhaka Road & Drainage — home">
            <LogoMark className="w-9 h-9 shrink-0" />
            <span className={`leading-tight whitespace-nowrap ${compact ? "lg:hidden xl:block" : ""}`}>
                <span className={`block font-bold tracking-tight ${light ? "text-white" : "text-slate-900"}`}>
                    Dhaka Road &amp; Drainage
                </span>
                <span className={`hidden min-[400px]:block text-xs ${light ? "text-slate-400" : "text-slate-500"}`}>
                    Report a problem in your area
                </span>
            </span>
        </Link>
    );
}
