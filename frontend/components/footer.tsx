import Link from "next/link";
import Logo from "@/components/Logo";

const COLUMNS = [
    {
        title: "Portals",
        links: [
            { href: "/citizen/login", label: "Citizens" },
            { href: "/login", label: "Zone Officers" },
            { href: "/field-engineer/login", label: "Field Engineers" },
            { href: "/admin/login", label: "Administrators" },
        ],
    },
    {
        title: "Get started",
        links: [
            { href: "/citizen/register", label: "Create an account" },
            { href: "/track", label: "Track a complaint" },
            { href: "/About", label: "About the project" },
        ],
    },
];

export default function Footer() {
    return (
        <footer className="relative mt-16 bg-slate-950 text-slate-400 overflow-hidden">
            <div aria-hidden className="absolute inset-0 bg-grid-light [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
            <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-14 grid gap-10 md:grid-cols-[1.5fr_1fr_1fr]">
                <div>
                    <Logo light />
                    <p className="mt-5 max-w-sm text-sm leading-relaxed">
                        Report potholes, broken roads and blocked drains anywhere in Dhaka. Every report reaches a zone
                        officer, is assigned to a field engineer, and stays visible until it&apos;s fixed.
                    </p>
                    <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1 text-xs font-semibold text-brand-300 ring-1 ring-white/10">
                        Smart Dhaka · Clean Dhaka
                    </p>
                </div>
                {COLUMNS.map((col) => (
                    <div key={col.title}>
                        <h3 className="text-sm font-semibold text-white">{col.title}</h3>
                        <ul className="mt-4 space-y-3 text-sm">
                            {col.links.map((l) => (
                                <li key={l.href}>
                                    <Link href={l.href} className="hover:text-brand-300 transition">{l.label}</Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
            <div className="relative border-t border-white/10">
                <p className="max-w-6xl mx-auto px-4 sm:px-6 py-6 text-xs">
                    © {new Date().getFullYear()} Dhaka Road &amp; Drainage Issue Reporting System · AIUB Advanced Programming in Web Technologies project
                </p>
            </div>
        </footer>
    );
}
