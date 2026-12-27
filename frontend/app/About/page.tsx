import type { Metadata } from "next";
import Link from "next/link";
import { Eye, HardHat, Landmark, ShieldCheck, Smartphone, Users, Workflow } from "lucide-react";
import { Avatar } from "@/components/ui";
import { getPublicStats } from "@/lib/publicStats";

export const metadata: Metadata = { title: "About" };

const VALUES = [
    { Icon: Eye, title: "Transparent", text: "Citizens see exactly where their complaint is, who is working on it and what they've done." },
    { Icon: Workflow, title: "Connected", text: "Citizens, zone officers, field engineers and admins all work on the same record." },
    { Icon: Smartphone, title: "Simple", text: "Reporting a problem takes a couple of minutes from any phone or computer." },
];

const ROLES = [
    { Icon: Users, title: "Citizens", text: "Report problems with a photo, track them by number and rate the repair." },
    { Icon: ShieldCheck, title: "Zone officers", text: "Review complaints in their zone, change status and assign engineers." },
    { Icon: HardHat, title: "Field engineers", text: "Fix the problem on site and post notes and photos as they go." },
    { Icon: Landmark, title: "Administrators", text: "Run the system: officers, engineers, admins and announcements." },
];

const TEAM = ["Argha Ghosh", "Borsha Roy", "Safwan Fahim"];

export default async function AboutPage() {
    const stats = await getPublicStats();
    const numbers = [
        { label: "Problems reported", value: stats?.total ?? "—" },
        { label: "Problems resolved", value: stats?.resolved ?? "—" },
        { label: "Wards with reports", value: stats?.areas ?? "—" },
    ];

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
            {/* ── Intro ── */}
            <section className="pt-14 sm:pt-20 pb-12 grid lg:grid-cols-[1.4fr_1fr] gap-10 lg:gap-16 border-b border-slate-200">
                <div>
                    <span className="road-mark" aria-hidden />
                    <p className="mt-4 text-sm font-semibold text-brand-700">About the project</p>
                    <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold leading-[1.1]">A shorter path from complaint to repair.</h1>
                    <p className="mt-5 text-lg text-slate-600 leading-relaxed max-w-2xl">
                        Potholes and blocked drains are reported every day, but too often the report disappears between
                        offices. This system gives every complaint a number, an owner and a visible history, so residents
                        know what is happening and city staff can focus on the work itself.
                    </p>
                </div>
                <dl className="self-end grid grid-cols-3 lg:grid-cols-1 gap-4 lg:gap-0 lg:divide-y lg:divide-slate-200 lg:border-y lg:border-slate-200">
                    {numbers.map(({ label, value }) => (
                        <div key={label} className="lg:py-4 lg:flex lg:items-baseline lg:justify-between">
                            <dt className="text-sm text-slate-600">{label}</dt>
                            <dd className="text-3xl font-bold text-slate-900 tabular-nums">{value}</dd>
                        </div>
                    ))}
                </dl>
            </section>

            {/* ── What we care about ── */}
            <section className="py-14 sm:py-16 grid md:grid-cols-3 gap-8 border-b border-slate-200">
                {VALUES.map(({ Icon, title, text }) => (
                    <div key={title}>
                        <h2 className="flex items-center gap-2 font-bold text-lg">
                            <Icon className="w-5 h-5 text-brand-700" aria-hidden /> {title}
                        </h2>
                        <p className="mt-2 text-slate-600 leading-relaxed">{text}</p>
                    </div>
                ))}
            </section>

            {/* ── Roles ── */}
            <section className="py-14 sm:py-16 border-b border-slate-200">
                <h2 className="font-display text-3xl font-bold">Four roles, one shared record</h2>
                <p className="mt-2 text-slate-600 max-w-2xl">Each person sees the same complaint and only the actions that are theirs to take.</p>
                <dl className="mt-8 grid sm:grid-cols-2 gap-x-10">
                    {ROLES.map(({ Icon, title, text }) => (
                        <div key={title} className="flex gap-4 py-5 border-t border-slate-200">
                            <Icon className="w-5 h-5 mt-0.5 shrink-0 text-slate-500" aria-hidden />
                            <div>
                                <dt className="font-bold">{title}</dt>
                                <dd className="mt-1 text-slate-600 leading-relaxed">{text}</dd>
                            </div>
                        </div>
                    ))}
                </dl>
            </section>

            {/* ── Team ── */}
            <section className="py-14 sm:py-16">
                <h2 className="font-display text-3xl font-bold">Who built it</h2>
                <p className="mt-2 text-slate-600">
                    Students of American International University-Bangladesh (AIUB), for the Advanced Programming in Web Technologies course.
                </p>
                <ul className="mt-8 flex flex-wrap gap-x-10 gap-y-5">
                    {TEAM.map((name) => (
                        <li key={name} className="flex items-center gap-3">
                            <Avatar name={name} size="w-11 h-11" />
                            <div>
                                <p className="font-semibold text-slate-900">{name}</p>
                                <p className="text-sm text-slate-500">Full-stack developer</p>
                            </div>
                        </li>
                    ))}
                </ul>
                <div className="mt-12 flex flex-wrap items-center gap-x-5 gap-y-3">
                    <Link href="/citizen/complaints/new" className="inline-flex items-center h-11 px-5 rounded-md font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors">
                        Report a problem
                    </Link>
                    <Link href="/transparency" className="font-semibold text-slate-800 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-800">
                        See how fast problems get fixed
                    </Link>
                </div>
            </section>
        </div>
    );
}
