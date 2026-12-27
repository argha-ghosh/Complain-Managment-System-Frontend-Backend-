import Link from "next/link";
import { ArrowRight, Camera, Clock, MapPin, Users } from "lucide-react";
import { getPublicStats } from "@/lib/publicStats";
import { getT } from "@/lib/i18n.server";
import DhakaStreet from "@/components/art/DhakaStreet";
import { FixArt, MapPinArt, RateArt, ReportArt, ReviewArt } from "@/components/art/StepArt";

const REPORTABLE = [
    "Potholes and broken road surface",
    "Waterlogging that doesn't drain",
    "Blocked or overflowing drains",
    "Open or broken manhole covers",
    "Damaged footpaths and kerbs",
    "Collapsed culverts and road edges",
];

const STEPS = [
    { Art: ReportArt, title: "You report it", text: "Choose the city corporation, zone and ward, say what's wrong and add a photo. You get a complaint number straight away." },
    { Art: ReviewArt, title: "An officer reviews it", text: "The zone officer for that area checks the report, sets how urgent it is and gives it to a field engineer." },
    { Art: FixArt, title: "An engineer fixes it", text: "The engineer posts notes and photos from the site, so you can see the work moving." },
    { Art: RateArt, title: "You rate the repair", text: "When it's marked fixed you're told, and you can say whether the job was done well." },
];

const TIPS = [
    { Icon: Camera, title: "Take a clear photo", text: "In daylight if you can, with something in the frame that shows the size, like a shoe or a rickshaw wheel." },
    { Icon: MapPin, title: "Say exactly where", text: "Name the road and the nearest landmark: a mosque, school, market or bus stop. Pin it on the map too." },
    { Icon: Users, title: "Check if it's already reported", text: "Look at the problem map first. If a neighbour beat you to it, press \"Me too\" so it moves up the list." },
    { Icon: Clock, title: "Keep your number", text: "Your complaint number lets anyone check progress on the Track page, no sign-in needed." },
];

export default async function Home() {
    const [stats, t] = await Promise.all([getPublicStats(), getT()]);
    const resolvedRate = stats && stats.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : null;

    const numbers = [
        { label: "Problems reported", value: stats?.total ?? "—" },
        { label: "Fixed so far", value: stats ? stats.resolved : "—" },
        { label: "Being worked on", value: stats ? stats.pending + stats.inProgress : "—" },
        stats?.averageRating
            ? { label: "Average repair rating", value: `${stats.averageRating} / 5` }
            : { label: "Wards with reports", value: stats?.areas ?? "—" },
    ];

    return (
        <>
            {/* ── Hero: the two things people come here to do ── */}
            <section className="border-b border-slate-200 bg-surface">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 lg:pt-20 pb-6 grid lg:grid-cols-[1.25fr_1fr] gap-12 lg:gap-16">
                    <div>
                        <span className="road-mark" aria-hidden />
                        <p className="mt-4 text-sm font-semibold text-brand-700">{t("Dhaka North & South City Corporations")}</p>
                        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold leading-[1.1]">
                            {t("Report a broken road or blocked drain in Dhaka.")}
                        </h1>
                        <p className="mt-5 text-lg text-slate-600 max-w-xl leading-relaxed">
                            {t("Your report goes straight to the zone officer for your area. You can follow the repair step by step, and so can your neighbours.")}
                        </p>
                        <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
                            <Link
                                href="/citizen/complaints/new"
                                className="inline-flex items-center gap-2 h-12 px-6 rounded-md font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors"
                            >
                                {t("Report a problem")} <ArrowRight className="w-4 h-4" />
                            </Link>
                            <Link href="/map" className="font-semibold text-slate-800 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-800">
                                {t("See problems near you")}
                            </Link>
                        </div>
                        <p className="mt-4 text-sm text-slate-500">
                            {t("Free. You'll be asked to sign in or create an account first.")}
                        </p>
                    </div>

                    {/* Track box: works without signing in */}
                    <div className="self-start rounded-lg border border-slate-200 bg-slate-50 p-6">
                        <h2 className="text-lg font-bold">{t("Already reported something?")}</h2>
                        <p className="mt-1 text-sm text-slate-600">{t("Enter your complaint number to see where it's up to.")}</p>
                        <form action="/track" method="get" className="mt-4 flex gap-2">
                            <label htmlFor="home-track" className="sr-only">{t("Complaint number")}</label>
                            <input
                                id="home-track"
                                name="id"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                required
                                placeholder={t("e.g. 1042")}
                                className="min-w-0 flex-1 h-11 rounded-md border border-slate-300 bg-surface px-3.5 text-[15px] focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
                            />
                            <button type="submit" className="h-11 px-5 rounded-md font-semibold text-slate-900 bg-surface border border-slate-300 hover:border-slate-500 transition-colors">
                                {t("Track")}
                            </button>
                        </form>

                        <h3 className="mt-7 text-sm font-semibold text-slate-900">{t("What you can report here")}</h3>
                        <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                            {REPORTABLE.map((item) => (
                                <li key={item} className="flex gap-2.5">
                                    <span className="mt-[7px] w-1.5 h-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden />
                                    {t(item)}
                                </li>
                            ))}
                        </ul>
                        <p className="mt-4 text-xs text-slate-500">
                            {t("Garbage, streetlights and water supply are handled by other departments.")}
                        </p>
                    </div>
                </div>
                {/* Original drawing of a Dhaka street, full width under the hero */}
                <DhakaStreet className="block w-full h-[200px] sm:h-[260px] lg:h-[330px]" />
            </section>

            {/* ── Live numbers ── */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">{t("Across Dhaka so far")}</h2>
                    <Link href="/transparency" className="text-sm font-semibold text-brand-700 hover:underline underline-offset-2">
                        {t("See the full numbers by zone")} →
                    </Link>
                </div>
                <dl className="mt-4 grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 divide-slate-200 max-lg:[&>div:nth-child(odd)]:border-r lg:divide-x max-lg:[&>div:nth-child(-n+2)]:border-b">
                    {numbers.map((s) => (
                        <div key={s.label} className="py-5 px-1 lg:px-6 lg:first:pl-0">
                            <dt className="text-sm text-slate-600">{t(s.label)}</dt>
                            <dd className="mt-1 text-3xl font-bold text-slate-900 tabular-nums">{s.value}</dd>
                        </div>
                    ))}
                </dl>
                {resolvedRate !== null && (
                    <p className="mt-3 text-sm text-slate-600">
                        <span className="font-semibold text-slate-900">{resolvedRate}%</span> {t("of reported problems have been resolved.")}
                    </p>
                )}
            </section>

            {/* ── How it works ── */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20">
                <h2 className="font-display text-3xl font-bold">{t("What happens after you report")}</h2>
                <p className="mt-2 text-slate-600 max-w-2xl">{t("Everyone involved sees the same complaint, so nothing gets lost between offices.")}</p>
                <ol className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-8">
                    {STEPS.map(({ Art, title, text }, i) => (
                        <li key={title}>
                            <Art />
                            <div className="mt-4 border-t-2 border-slate-900 pt-4">
                                <p className="font-display text-2xl font-bold text-brand-700">{i + 1}</p>
                                <h3 className="mt-1 font-bold">{t(title)}</h3>
                                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{t(text)}</p>
                            </div>
                        </li>
                    ))}
                </ol>
            </section>

            {/* ── Practical tips ── */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20">
                <h2 className="font-display text-3xl font-bold">{t("Get it fixed faster")}</h2>
                <p className="mt-2 text-slate-600 max-w-2xl">{t("Officers deal with a lot of reports. These four things make yours easy to act on.")}</p>
                <div className="mt-8 grid sm:grid-cols-2 gap-x-10 gap-y-7">
                    {TIPS.map(({ Icon, title, text }) => (
                        <div key={title} className="flex gap-4">
                            <Icon className="w-5 h-5 mt-0.5 shrink-0 text-brand-700" aria-hidden />
                            <div>
                                <h3 className="font-bold">{t(title)}</h3>
                                <p className="mt-1 text-sm text-slate-600 leading-relaxed">{t(text)}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* ── Closing prompt ── */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20">
                <div className="flex flex-wrap items-center justify-between gap-6 rounded-lg border border-slate-200 bg-surface px-6 py-7 sm:px-8">
                    <div className="flex items-center gap-5">
                        <MapPinArt className="hidden sm:block w-28 h-auto shrink-0" />
                        <div>
                        <h2 className="text-xl font-bold">{t("Seen a problem on your street?")}</h2>
                        <p className="mt-1 text-slate-600">{t("It takes about two minutes. You don't need to know which office is responsible.")}</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <Link href="/citizen/complaints/new" className="inline-flex items-center h-11 px-5 rounded-md font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors">
                            {t("Report a problem")}
                        </Link>
                        <Link href="/register" className="inline-flex items-center h-11 px-5 rounded-md font-semibold text-slate-800 border border-slate-300 hover:border-slate-500 transition-colors">
                            {t("Create an account")}
                        </Link>
                    </div>
                </div>
            </section>
        </>
    );
}
