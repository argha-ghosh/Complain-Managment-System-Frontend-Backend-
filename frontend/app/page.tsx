import Link from "next/link";
import {
    ArrowRight,
    Camera,
    CheckCircle2,
    ClipboardList,
    HardHat,
    House,
    Landmark,
    MapPin,
    Search,
    ShieldCheck,
    Star,
    Wrench,
} from "lucide-react";
import { IconTile } from "@/components/ui";
import { getPublicStats } from "@/lib/publicStats";

const STEPS = [
    { Icon: Camera, title: "Report it", text: "Pick your city corporation, zone and ward, describe the problem and add a photo." },
    { Icon: ShieldCheck, title: "An officer reviews it", text: "The zone officer checks your report and assigns a field engineer to the job." },
    { Icon: Wrench, title: "An engineer fixes it", text: "The engineer posts notes and photos from the site as the repair moves along." },
    { Icon: Star, title: "You rate the fix", text: "When the job is marked resolved, you're told — and you can rate the repair." },
];

const PORTALS = [
    { Icon: House, tone: "brand" as const, title: "Citizens", text: "Report road and drainage problems and follow them until they're fixed.", login: "/citizen/login", signup: "/citizen/register" },
    { Icon: ShieldCheck, tone: "sky" as const, title: "Zone Officers", text: "Review complaints in your zone and send engineers to fix them.", login: "/login", signup: "/ZoneOfficer/SignUp" },
    { Icon: HardHat, tone: "amber" as const, title: "Field Engineers", text: "See the repair jobs assigned to you and report progress with photos.", login: "/field-engineer/login" },
    { Icon: Landmark, tone: "indigo" as const, title: "Administrators", text: "Manage officers, engineers and admins for the city corporation.", login: "/admin/login" },
];

export default async function Home() {
    const stats = await getPublicStats();
    const resolvedRate = stats && stats.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : null;

    return (
        <>
            {/* ── Hero ── */}
            <section className="relative isolate overflow-hidden">
                <div aria-hidden className="absolute inset-0 -z-10 bg-mesh" />
                <div aria-hidden className="absolute inset-0 -z-10 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-20 lg:pt-24 lg:pb-28 grid lg:grid-cols-[1.1fr_0.9fr] gap-14 items-center">
                    <div className="animate-fade-up">
                        <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-brand-800 ring-1 ring-brand-200 shadow-sm">
                            <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
                            Dhaka North &amp; South City Corporations
                        </span>
                        <h1 className="mt-6 text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.05]">
                            Broken road? Blocked drain?
                            <span className="block text-gradient pb-1">Report it. Track it. Get it fixed.</span>
                        </h1>
                        <p className="mt-6 text-lg text-slate-600 max-w-xl leading-relaxed">
                            One place for Dhaka&apos;s residents to report road damage and drainage problems — and to follow
                            every repair from the first photo to the final fix.
                        </p>
                        <div className="mt-9 flex flex-wrap gap-3">
                            <Link
                                href="/citizen/register"
                                className="group inline-flex items-center gap-2 h-12 px-6 rounded-xl font-semibold text-white bg-gradient-to-b from-brand-500 to-brand-700 shadow-glow hover:from-brand-600 hover:to-brand-800 transition"
                            >
                                Report a problem
                                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                            </Link>
                            <Link
                                href="/track"
                                className="inline-flex items-center gap-2 h-12 px-6 rounded-xl font-semibold text-slate-800 bg-white ring-1 ring-slate-300 shadow-sm hover:ring-slate-400 hover:bg-slate-50 transition"
                            >
                                <Search className="w-4 h-4" /> Track a complaint
                            </Link>
                        </div>
                        <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500">
                            {["Free for every resident", "Photo evidence", "Live status updates"].map((t) => (
                                <li key={t} className="flex items-center gap-1.5">
                                    <CheckCircle2 className="w-4 h-4 text-brand-600" /> {t}
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Illustrative status card */}
                    <div className="relative hidden md:block" aria-hidden>
                        <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-brand-200/60 to-amber-100/60 blur-2xl" />
                        <div className="relative animate-float rounded-3xl bg-white/90 backdrop-blur ring-1 ring-slate-200 shadow-lift p-6">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-400">Complaint #1042</span>
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 px-2.5 py-1 text-xs font-semibold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" /> In Progress
                                </span>
                            </div>
                            <p className="mt-3 text-lg font-bold text-slate-900">Waterlogging after every rain</p>
                            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                                <MapPin className="w-4 h-4" /> Dhaka North · Zone-3 · Ward-17
                            </p>
                            <div className="mt-5 h-36 rounded-2xl bg-gradient-to-br from-sky-100 via-brand-50 to-slate-100 ring-1 ring-slate-200 flex items-center justify-center">
                                <Camera className="w-10 h-10 text-slate-300" />
                            </div>
                            <div className="mt-5 grid grid-cols-3 gap-2 text-[11px] font-semibold">
                                <div><div className="h-1.5 rounded-full bg-brand-500" /><p className="mt-1.5 text-brand-700">Reported</p></div>
                                <div><div className="h-1.5 rounded-full bg-brand-500" /><p className="mt-1.5 text-brand-700">Assigned</p></div>
                                <div><div className="h-1.5 rounded-full bg-slate-200" /><p className="mt-1.5 text-slate-400">Resolved</p></div>
                            </div>
                            <div className="mt-5 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                                <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                                    <HardHat className="w-5 h-5" />
                                </div>
                                <div className="text-sm">
                                    <p className="font-semibold text-slate-800">Field engineer on site</p>
                                    <p className="text-slate-500">&ldquo;Clearing the drain inlet today.&rdquo;</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── Live numbers ── */}
            <section className="relative -mt-10 px-4 sm:px-6">
                <div className="max-w-5xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden rounded-2xl bg-slate-200 ring-1 ring-slate-200 shadow-lift">
                    {[
                        { label: "Problems reported", value: stats?.total ?? "—" },
                        { label: "Fixed so far", value: stats ? stats.resolved : "—" },
                        { label: "Being repaired", value: stats ? stats.pending + stats.inProgress : "—" },
                        { label: stats?.averageRating ? "Average repair rating" : "Wards covered", value: stats?.averageRating ? `${stats.averageRating} / 5` : stats?.areas ?? "—" },
                    ].map((s) => (
                        <div key={s.label} className="bg-white px-6 py-6 text-center">
                            <p className="text-3xl font-extrabold text-slate-900 tabular-nums">{s.value}</p>
                            <p className="mt-1 text-sm text-slate-500">{s.label}</p>
                        </div>
                    ))}
                </div>
                {resolvedRate !== null && (
                    <p className="mt-4 text-center text-sm text-slate-500">
                        <span className="font-semibold text-brand-700">{resolvedRate}%</span> of reported problems have been resolved.
                    </p>
                )}
            </section>

            {/* ── How it works ── */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-24">
                <div className="max-w-2xl">
                    <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-700">How it works</p>
                    <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold">From your photo to a finished repair</h2>
                    <p className="mt-4 text-slate-600">Everyone involved sees the same complaint, so nothing gets lost between offices.</p>
                </div>
                <ol className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {STEPS.map(({ Icon, title, text }, i) => (
                        <li key={title} className="relative rounded-2xl bg-white ring-1 ring-slate-200 shadow-soft p-6">
                            <span className="absolute top-5 right-6 text-5xl font-extrabold text-slate-100 select-none">{i + 1}</span>
                            <IconTile>
                                <Icon />
                            </IconTile>
                            <h3 className="relative mt-5 font-bold text-lg">{title}</h3>
                            <p className="relative mt-2 text-sm text-slate-600 leading-relaxed">{text}</p>
                        </li>
                    ))}
                </ol>
            </section>

            {/* ── Portals ── */}
            <section id="portals" className="scroll-mt-20 bg-white border-y border-slate-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-24">
                    <div className="text-center max-w-2xl mx-auto">
                        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-700">Sign in</p>
                        <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold">Choose your portal</h2>
                        <p className="mt-4 text-slate-600">Each role has its own space with just the tools it needs.</p>
                    </div>
                    <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        {PORTALS.map(({ Icon, tone, title, text, login, signup }) => (
                            <div
                                key={title}
                                className="group flex flex-col rounded-2xl bg-slate-50/60 ring-1 ring-slate-200 p-6 transition duration-200 hover:bg-white hover:-translate-y-1 hover:shadow-lift hover:ring-brand-300"
                            >
                                <IconTile tone={tone}>
                                    <Icon />
                                </IconTile>
                                <h3 className="mt-5 text-lg font-bold">{title}</h3>
                                <p className="mt-2 text-sm text-slate-600 flex-1 leading-relaxed">{text}</p>
                                <div className="mt-6 flex flex-wrap items-center gap-2">
                                    <Link
                                        href={login}
                                        className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-brand-700 transition"
                                    >
                                        Log in <ArrowRight className="w-4 h-4" />
                                    </Link>
                                    {signup && (
                                        <Link href={signup} className="h-10 px-3 inline-flex items-center rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100 transition">
                                            Sign up
                                        </Link>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── Call to action ── */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-24">
                <div className="relative isolate overflow-hidden rounded-3xl bg-brand-950 px-8 py-14 sm:px-14 text-center">
                    <div aria-hidden className="absolute inset-0 -z-10 bg-grid-light [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
                    <div aria-hidden className="absolute -top-24 left-1/2 -translate-x-1/2 -z-10 w-[40rem] h-72 rounded-full bg-brand-500/40 blur-3xl" />
                    <ClipboardList className="mx-auto w-10 h-10 text-brand-300" />
                    <h2 className="mt-5 text-3xl sm:text-4xl font-extrabold !text-white">Seen a problem on your street?</h2>
                    <p className="mt-4 text-brand-100/80 max-w-xl mx-auto">
                        Reporting takes a couple of minutes. You&apos;ll get a complaint number straight away.
                    </p>
                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                        <Link href="/citizen/register" className="inline-flex items-center gap-2 h-12 px-6 rounded-xl font-semibold text-brand-950 bg-white hover:bg-brand-50 transition">
                            Create a free account <ArrowRight className="w-4 h-4" />
                        </Link>
                        <Link href="/track" className="inline-flex items-center gap-2 h-12 px-6 rounded-xl font-semibold text-white ring-1 ring-white/30 hover:bg-white/10 transition">
                            Track a complaint
                        </Link>
                    </div>
                </div>
            </section>
        </>
    );
}
