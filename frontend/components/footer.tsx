import Link from "next/link";
import Logo from "@/components/Logo";
import { getT } from "@/lib/i18n.server";

const COLUMNS = [
    {
        title: "Account",
        links: [
            { href: "/login", label: "Sign in" },
            { href: "/register", label: "Create an account" },
        ],
    },
    {
        title: "Explore",
        links: [
            { href: "/track", label: "Track a complaint" },
            { href: "/flooding", label: "Waterlogging map" },
            { href: "/transparency", label: "Transparency numbers" },
            { href: "/About", label: "About the project" },
        ],
    },
];

export default async function Footer() {
    const t = await getT();
    return (
        <footer className="mt-20 border-t border-slate-200 bg-surface text-slate-600">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid gap-10 md:grid-cols-[1.6fr_1fr_1fr]">
                <div>
                    <Logo />
                    <p className="mt-4 max-w-sm text-sm leading-relaxed">
                        {t("Report potholes, broken roads and blocked drains anywhere in Dhaka. Every report reaches a zone officer, is assigned to a field engineer, and stays visible until it's fixed.")}
                    </p>
                    <p className="mt-4 text-sm text-slate-700">
                        {t("Someone in danger, or a road collapse right now?")}{" "}
                        <a href="tel:999" className="font-semibold text-red-700 underline underline-offset-2 whitespace-nowrap">{t("Call 999")}</a>
                    </p>
                </div>
                {COLUMNS.map((col) => (
                    <div key={col.title}>
                        <h3 className="text-sm font-semibold text-slate-900">{t(col.title)}</h3>
                        <ul className="mt-3 space-y-2.5 text-sm">
                            {col.links.map((l) => (
                                <li key={l.href}>
                                    <Link href={l.href} className="hover:text-slate-900 hover:underline underline-offset-2">{t(l.label)}</Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
            <div className="border-t border-slate-200">
                <p className="max-w-6xl mx-auto px-4 sm:px-6 py-5 text-xs text-slate-500">
                    © {new Date().getFullYear()} Dhaka Road &amp; Drainage Issue Reporting System · {t("A student project for AIUB, Advanced Programming in Web Technologies")}
                </p>
            </div>
        </footer>
    );
}
