import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";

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

// Split-screen layout shared by every sign-in, sign-up and setup page
export default function AuthShell({ icon, eyebrow, title, subtitle, points = [], children, footer, wide }: Props) {
    return (
        <div className="relative isolate min-h-[calc(100vh-4rem)] grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            {/* Brand panel */}
            <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-brand-950 p-12 text-white">
                <div aria-hidden className="absolute inset-0 bg-grid-light [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_75%)]" />
                <div aria-hidden className="absolute -top-32 -left-24 w-96 h-96 rounded-full bg-brand-500/40 blur-3xl" />
                <div aria-hidden className="absolute -bottom-40 -right-24 w-[28rem] h-[28rem] rounded-full bg-amber-400/20 blur-3xl" />

                <div className="relative">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-brand-200 ring-1 ring-white/15">
                        {eyebrow}
                    </span>
                    <h2 className="mt-6 text-4xl font-extrabold leading-tight !text-white">
                        Fixing Dhaka&apos;s roads and drains,{" "}
                        <span className="bg-gradient-to-r from-brand-300 to-amber-300 bg-clip-text text-transparent">one report at a time.</span>
                    </h2>
                    {points.length > 0 && (
                        <ul className="mt-10 space-y-4">
                            {points.map((p) => (
                                <li key={p} className="flex gap-3 text-brand-50/90">
                                    <CheckCircle2 className="w-5 h-5 shrink-0 text-brand-300 mt-0.5" />
                                    <span>{p}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <p className="relative text-sm text-brand-200/70">Dhaka North &amp; South City Corporations</p>
            </aside>

            {/* Form */}
            <section className="relative flex items-center justify-center px-4 sm:px-8 py-12">
                <div aria-hidden className="absolute inset-0 -z-10 bg-mesh opacity-60 lg:opacity-30" />
                <div className={`w-full ${wide ? "max-w-xl" : "max-w-md"} animate-fade-up`}>
                    <div className="mb-8">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-glow mb-5 [&>svg]:w-7 [&>svg]:h-7">
                            {icon}
                        </div>
                        <h1 className="text-3xl font-extrabold">{title}</h1>
                        <p className="text-slate-500 mt-2">{subtitle}</p>
                    </div>
                    <div className="bg-surface/90 backdrop-blur rounded-2xl ring-1 ring-slate-200 shadow-lift p-6 sm:p-8">{children}</div>
                    {footer && <div className="text-center text-sm text-slate-500 mt-6 [&_a]:font-semibold [&_a]:text-brand-700 [&_a:hover]:underline">{footer}</div>}
                </div>
            </section>
        </div>
    );
}
