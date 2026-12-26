import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Eye, HardHat, Landmark, MapPin, ShieldCheck, Smartphone, Users, Workflow } from "lucide-react";
import { Avatar, IconTile } from "@/components/ui";
import { getPublicStats } from "@/lib/publicStats";

export const metadata: Metadata = { title: "About" };

const VALUES = [
    { Icon: Eye, title: "Transparent", text: "Citizens see exactly where their complaint is, who is working on it and what they've done." },
    { Icon: Workflow, title: "Connected", text: "Citizens, zone officers, field engineers and admins all work on the same record." },
    { Icon: Smartphone, title: "Simple", text: "Reporting a problem takes a couple of minutes from any phone or computer." },
];

const ROLES = [
    { Icon: Users, tone: "brand" as const, title: "Citizens", text: "Report problems with a photo, track them by number and rate the repair." },
    { Icon: ShieldCheck, tone: "sky" as const, title: "Zone officers", text: "Review complaints in their zone, change status and assign engineers." },
    { Icon: HardHat, tone: "amber" as const, title: "Field engineers", text: "Fix the problem on site and post notes and photos as they go." },
    { Icon: Landmark, tone: "indigo" as const, title: "Administrators", text: "Run the system: officers, engineers, admins and announcements." },
];

const TEAM = ["Argha Ghosh", "Borsha Roy", "Safwan Fahim"];

export default async function AboutPage() {
    const stats = await getPublicStats();

    return (
        <>
            {/* ── Hero ── */}
            <section className="relative isolate overflow-hidden bg-brand-950 text-white">
                <div aria-hidden className="absolute inset-0 -z-10 bg-grid-light [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />
                <div aria-hidden className="absolute -top-40 left-1/2 -translate-x-1/2 -z-10 w-[50rem] h-96 rounded-full bg-brand-500/40 blur-3xl" />
                <div className="max-w-4xl mx-auto px-4 sm:px-6 py-24 text-center animate-fade-up">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-brand-200 ring-1 ring-white/15">
                        About the project
                    </span>
                    <h1 className="mt-6 text-4xl sm:text-5xl font-extrabold !text-white leading-tight">
                        A shorter path from <span className="bg-gradient-to-r from-brand-300 to-amber-300 bg-clip-text text-transparent">complaint to repair</span>
                    </h1>
                    <p className="mt-6 text-lg text-brand-100/80 max-w-2xl mx-auto leading-relaxed">
                        The Dhaka Road &amp; Drainage Issue Reporting System connects the people who notice a problem with
                        the people who can fix it — and keeps everyone informed until it&apos;s done.
                    </p>
                </div>
            </section>

            {/* ── Live numbers ── */}
            <section className="relative -mt-10 px-4 sm:px-6">
                <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                        { Icon: Building2, label: "Problems reported", value: stats?.total ?? "—" },
                        { Icon: ShieldCheck, label: "Problems resolved", value: stats?.resolved ?? "—" },
                        { Icon: MapPin, label: "Wards with reports", value: stats?.areas ?? "—" },
                    ].map(({ Icon, label, value }) => (
                        <div key={label} className="flex items-center gap-4 rounded-2xl bg-white ring-1 ring-slate-200 shadow-lift p-5">
                            <IconTile><Icon /></IconTile>
                            <div>
                                <p className="text-2xl font-extrabold text-slate-900 tabular-nums">{value}</p>
                                <p className="text-sm text-slate-500">{label}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* ── Mission ── */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 py-24 grid lg:grid-cols-2 gap-14 items-center">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-700">Our mission</p>
                    <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold">Every complaint deserves an answer</h2>
                    <p className="mt-5 text-slate-600 leading-relaxed">
                        Potholes and blocked drains are reported every day, but too often the report disappears between
                        offices. This platform gives every complaint a number, an owner and a visible history, so residents
                        know what is happening and city staff can focus on the work itself.
                    </p>
                </div>
                <ul className="space-y-4">
                    {VALUES.map(({ Icon, title, text }) => (
                        <li key={title} className="flex gap-4 rounded-2xl bg-white ring-1 ring-slate-200 shadow-soft p-5">
                            <IconTile><Icon /></IconTile>
                            <div>
                                <h3 className="font-bold">{title}</h3>
                                <p className="mt-1 text-sm text-slate-600">{text}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            </section>

            {/* ── Roles ── */}
            <section className="bg-white border-y border-slate-200">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 py-24">
                    <div className="text-center max-w-2xl mx-auto">
                        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-700">Who uses it</p>
                        <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold">Four roles, one shared record</h2>
                    </div>
                    <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        {ROLES.map(({ Icon, tone, title, text }) => (
                            <div key={title} className="rounded-2xl ring-1 ring-slate-200 p-6 bg-slate-50/60">
                                <IconTile tone={tone}><Icon /></IconTile>
                                <h3 className="mt-5 font-bold">{title}</h3>
                                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{text}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── Team ── */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 py-24 text-center">
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-700">The team</p>
                <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold">Built by</h2>
                <p className="mt-4 text-slate-600">Students of American International University-Bangladesh (AIUB).</p>
                <div className="mt-12 grid sm:grid-cols-3 gap-6 max-w-4xl mx-auto">
                    {TEAM.map((name) => (
                        <div key={name} className="flex flex-col items-center rounded-2xl bg-white ring-1 ring-slate-200 shadow-soft px-6 py-8 transition hover:-translate-y-1 hover:shadow-lift">
                            <Avatar name={name} size="w-16 h-16 text-lg" />
                            <p className="mt-4 font-bold text-slate-900">{name}</p>
                            <p className="text-sm text-slate-500">Full-stack developer</p>
                        </div>
                    ))}
                </div>
                <Link
                    href="/citizen/register"
                    className="mt-14 inline-flex items-center gap-2 h-12 px-6 rounded-xl font-semibold text-white bg-gradient-to-b from-brand-500 to-brand-700 shadow-glow hover:from-brand-600 hover:to-brand-800 transition"
                >
                    Report a problem <ArrowRight className="w-4 h-4" />
                </Link>
            </section>
        </>
    );
}
