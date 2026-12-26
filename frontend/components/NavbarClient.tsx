"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { LayoutDashboard, LogIn, LogOut, Menu, X } from "lucide-react";
import { clearSession, ROLE_HOME, ROLE_LABEL, ROLE_LOGIN, type Role } from "@/lib/api";
import { ROLE_PROFILE } from "@/lib/roles";
import { ThemeToggle } from "@/components/theme";
import NotificationBell from "@/components/NotificationBell";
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

type NavLink = { href: string; label: string; exact?: boolean };

// The public site; signed-in members reach their own pages through the workspace button
const PUBLIC_LINKS: NavLink[] = [
    { href: "/", label: "Home", exact: true },
    { href: "/map", label: "Problem Map" },
    { href: "/track", label: "Track a Complaint" },
    { href: "/About", label: "About" },
];

function isActive(pathname: string, link: NavLink) {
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
    const links = PUBLIC_LINKS;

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
        <header className="sticky top-0 z-50 bg-surface/80 backdrop-blur-lg border-b border-slate-200/80">
            <nav className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
                <Logo compact={!!role} />

                {/* Desktop */}
                <div className="hidden lg:flex items-center gap-1">
                    {links.map((l) => (
                        <Link key={l.href} href={l.href} className={linkClass(l)} aria-current={isActive(pathname, l) ? "page" : undefined}>
                            {l.label}
                        </Link>
                    ))}
                </div>

                <div className="hidden lg:flex items-center gap-2">
                    <ThemeToggle />
                    {role && user ? (
                        <>
                            <NotificationBell />
                            <Link
                                href={ROLE_HOME[role]}
                                className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-brand-700 bg-brand-50 ring-1 ring-brand-200 hover:bg-brand-100 transition whitespace-nowrap"
                            >
                                <LayoutDashboard className="w-4 h-4" /> My workspace
                            </Link>
                            <Link
                                href={ROLE_PROFILE[role]}
                                className={`flex items-center gap-2.5 pl-3 pr-2 py-1 border-l border-slate-200 rounded-r-lg transition hover:bg-slate-50 ${pathname === ROLE_PROFILE[role] ? "bg-brand-50/70" : ""}`}
                                title={`My profile · ${user.name || user.email}`}
                                aria-label="My profile"
                            >
                                <Avatar name={user.name || user.email} size="w-9 h-9" />
                                <div className="leading-tight hidden xl:block">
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
                <div className="lg:hidden flex items-center gap-1">
                <ThemeToggle />
                {role && user && <NotificationBell />}
                <button
                    className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
                    onClick={() => setMenuOpen((o) => !o)}
                    aria-expanded={menuOpen}
                    aria-controls="mobile-menu"
                    aria-label={menuOpen ? "Close menu" : "Open menu"}
                >
                    {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
                </div>
            </nav>

            {/* Mobile menu */}
            {menuOpen && (
                <div id="mobile-menu" className="lg:hidden border-t border-slate-200 bg-surface animate-fade-up">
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
                        {role && (
                            <Link href={ROLE_HOME[role]} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-brand-700 bg-brand-50">
                                <LayoutDashboard className="w-4 h-4" /> My workspace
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
