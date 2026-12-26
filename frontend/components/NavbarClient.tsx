"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { LogIn, LogOut, Menu, X } from "lucide-react";
import { clearSession, ROLE_LABEL, ROLE_LOGIN, type Role } from "@/lib/api";
import { ROLE_PROFILE } from "@/lib/roles";
import { useHasToken, useSessionRole, useSessionUser } from "@/lib/useSession";
import Logo from "@/components/Logo";
import { Avatar } from "@/components/ui";

// The token cookie expires together with the backend token
const noSubscribe = () => () => {};
function useHasTokenCookie() {
    return useSyncExternalStore(
        noSubscribe,
        () => document.cookie.split("; ").some((c) => c.startsWith("token=")),
        () => false,
    );
}

// `also` marks sub-pages that belong to this link (e.g. a complaint's detail page)
type NavLink = { href: string; label: string; exact?: boolean; also?: RegExp };

// Links shown to each logged-in role
const ROLE_LINKS: Record<Role, NavLink[]> = {
    zone_officer: [
        { href: "/ZoneOfficer/Dashboard", label: "Dashboard" },
        { href: "/ZoneOfficer/CitizenComplaints", label: "Citizen Complaints" },
        { href: "/ZoneOfficer/Complaint/EditComplain", label: "My Reports" },
        { href: "/ZoneOfficer", label: "Officers", exact: true, also: /^\/ZoneOfficer\/(\d+|EditOfficer)/ },
    ],
    citizen: [
        { href: "/citizen/dashboard", label: "My Complaints", also: /^\/citizen\/complaints\/\d+/ },
        { href: "/citizen/complaints/new", label: "Report a Problem" },
        { href: "/track", label: "Track" },
    ],
    field_engineer: [{ href: "/field-engineer/dashboard", label: "My Jobs", also: /^\/field-engineer\/assignments\// }],
    admin: [
        { href: "/admin", label: "Overview", exact: true },
        { href: "/admin/complaints", label: "Complaints" },
        { href: "/admin/officers", label: "Officers" },
        { href: "/admin/engineers", label: "Engineers" },
        { href: "/admin/admins", label: "Admins" },
        { href: "/admin/mail", label: "Mail" },
    ],
};

const PUBLIC_LINKS: NavLink[] = [
    { href: "/", label: "Home", exact: true },
    { href: "/track", label: "Track a Complaint" },
    { href: "/About", label: "About" },
];

function isActive(pathname: string, link: NavLink) {
    if (link.also?.test(pathname)) return true;
    return link.exact ? pathname === link.href : pathname === link.href || pathname.startsWith(link.href + "/");
}

export default function Navbar() {
    const pathname = usePathname();
    const user = useSessionUser();
    const storedRole = useSessionRole();
    const hasToken = useHasToken();
    const hasCookie = useHasTokenCookie();
    const [menuOpen, setMenuOpen] = useState(false);
    const [lastPath, setLastPath] = useState(pathname);

    // Close the mobile menu after navigating
    if (lastPath !== pathname) {
        setLastPath(pathname);
        setMenuOpen(false);
    }

    const loggedIn = hasToken && !!user && hasCookie;
    // Sessions saved before roles existed were zone officer logins
    const role: Role | null = loggedIn ? storedRole ?? "zone_officer" : null;
    const links = role ? ROLE_LINKS[role] : PUBLIC_LINKS;

    // Expired cookie but leftover localStorage → clean it up
    useEffect(() => {
        if (!loggedIn && (hasToken || user)) clearSession();
    }, [loggedIn, hasToken, user]);

    function handleLogout() {
        const loginPage = role ? ROLE_LOGIN[role] : "/";
        clearSession();
        // Full reload so the proxy and server pages see the cleared cookie
        window.location.href = loginPage;
    }

    const linkClass = (link: NavLink) =>
        `relative px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition ${
            isActive(pathname, link) ? "text-brand-700 bg-brand-50" : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
        }`;

    return (
        <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-lg border-b border-slate-200/80">
            <nav className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
                <Logo compact={links.length > 4} />

                {/* Desktop */}
                <div className="hidden lg:flex items-center gap-1">
                    {links.map((l) => (
                        <Link key={l.href} href={l.href} className={linkClass(l)} aria-current={isActive(pathname, l) ? "page" : undefined}>
                            {l.label}
                        </Link>
                    ))}
                </div>

                <div className="hidden lg:flex items-center gap-3">
                    {role && user ? (
                        <>
                            <Link
                                href={ROLE_PROFILE[role]}
                                className={`flex items-center gap-2.5 pl-3 pr-2 py-1 border-l border-slate-200 rounded-r-lg transition hover:bg-slate-50 ${pathname === ROLE_PROFILE[role] ? "bg-brand-50/70" : ""}`}
                                title={`My profile · ${user.name || user.email}`}
                                aria-label="My profile"
                            >
                                <Avatar name={user.name || user.email} size="w-9 h-9" />
                                <div className={`leading-tight ${links.length > 3 ? "hidden xl:block" : ""}`}>
                                    <p className="text-sm font-semibold text-slate-800 max-w-40 truncate">{user.name || user.email}</p>
                                    <p className="text-xs text-brand-700 font-medium">{ROLE_LABEL[role]}</p>
                                </div>
                            </Link>
                            <button
                                onClick={handleLogout}
                                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-semibold whitespace-nowrap text-slate-600 hover:text-red-600 hover:bg-red-50 transition"
                            >
                                <LogOut className="w-4 h-4" /> Log out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link href="/register" className="h-9 px-3 inline-flex items-center rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100 transition">
                                Sign up
                            </Link>
                            <Link
                                href="/login"
                                className="h-9 px-4 inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-b from-brand-500 to-brand-700 shadow-glow hover:from-brand-600 hover:to-brand-800 transition"
                            >
                                <LogIn className="w-4 h-4" /> Log in
                            </Link>
                        </>
                    )}
                </div>

                {/* Mobile toggle */}
                <button
                    className="lg:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
                    onClick={() => setMenuOpen((o) => !o)}
                    aria-expanded={menuOpen}
                    aria-controls="mobile-menu"
                    aria-label={menuOpen ? "Close menu" : "Open menu"}
                >
                    {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
            </nav>

            {/* Mobile menu */}
            {menuOpen && (
                <div id="mobile-menu" className="lg:hidden border-t border-slate-200 bg-white animate-fade-up">
                    <div className="px-4 py-4 space-y-1">
                        {role && user && (
                            <Link href={ROLE_PROFILE[role]} className="flex items-center gap-3 px-3 pb-3 mb-2 border-b border-slate-100">
                                <Avatar name={user.name || user.email} />
                                <div className="flex-1">
                                    <p className="font-semibold text-slate-800">{user.name || user.email}</p>
                                    <p className="text-xs text-brand-700 font-medium">{ROLE_LABEL[role]} · My profile</p>
                                </div>
                            </Link>
                        )}
                        {links.map((l) => (
                            <Link key={l.href} href={l.href} className={`block ${linkClass(l)}`}>
                                {l.label}
                            </Link>
                        ))}
                        <div className="pt-3 mt-2 border-t border-slate-100">
                            {role ? (
                                <button onClick={handleLogout} className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-red-600 hover:bg-red-50">
                                    Log out
                                </button>
                            ) : (
                                <div className="grid grid-cols-2 gap-2">
                                    <Link href="/register" className="text-center px-3 py-2 rounded-lg text-sm font-semibold ring-1 ring-slate-300 text-slate-700">Sign up</Link>
                                    <Link href="/login" className="text-center px-3 py-2 rounded-lg text-sm font-semibold text-white bg-brand-600">Log in</Link>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </header>
    );
}
