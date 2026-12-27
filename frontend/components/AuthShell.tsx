import type { ReactNode } from "react";
import Link from "next/link";
import { Check } from "lucide-react";

type Props = {
    icon: ReactNode;
    eyebrow: string;
    title: string;
    subtitle: string;
    /** Selling points on the brand panel (left side on large screens) */
    points?: string[];
    children: ReactNode;
    footer?: ReactNode;
    wide?: boolean;
};

// Two-column layout shared by every sign-in, sign-up and setup page:
// a quiet explainer on the left (large screens), the form on the right.
export default function AuthShell({ icon, eyebrow, title, subtitle, points = [], children, footer, wide }: Props) {
    return (
        <div className="min-h-[calc(100vh-4rem)] grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <aside className="hidden lg:flex flex-col justify-between border-r border-slate-200 bg-slate-100 p-12">
                <div className="max-w-sm">
                    <span className="road-mark" aria-hidden />
                    <h2 className="mt-5 font-display text-3xl font-bold leading-tight">
                        Fixing Dhaka&apos;s roads and drains, one report at a time.
                    </h2>
                    {points.length > 0 && (
                        <ul className="mt-8 space-y-3.5">
                            {points.map((p) => (
                                <li key={p} className="flex gap-3 text-slate-700">
                                    <Check className="w-5 h-5 shrink-0 text-brand-700 mt-0.5" aria-hidden />
                                    <span>{p}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <div className="max-w-sm text-sm text-slate-600 space-y-1.5">
                    <p>
                        Only want to check on a report?{" "}
                        <Link href="/track" className="font-semibold text-brand-700 underline underline-offset-2">Track it without signing in</Link>.
                    </p>
                    <p className="text-slate-500">Dhaka North &amp; South City Corporations</p>
                </div>
            </aside>

            <section className="flex items-start lg:items-center justify-center px-4 sm:px-8 py-10 sm:py-14">
                <div className={`w-full ${wide ? "max-w-xl" : "max-w-md"}`}>
                    <div className="mb-6">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-700 [&>svg]:w-4 [&>svg]:h-4">
                            {icon}
                            {eyebrow}
                        </p>
                        <h1 className="mt-2 font-display text-3xl sm:text-[2.1rem] font-bold leading-tight">{title}</h1>
                        <p className="text-slate-600 mt-2">{subtitle}</p>
                    </div>
                    <div className="bg-surface rounded-lg border border-slate-200 p-5 sm:p-7">{children}</div>
                    {footer && <div className="text-center text-sm text-slate-600 mt-5 [&_a]:font-semibold [&_a]:text-brand-700 [&_a]:underline [&_a]:underline-offset-2">{footer}</div>}
                </div>
            </section>
        </div>
    );
}
