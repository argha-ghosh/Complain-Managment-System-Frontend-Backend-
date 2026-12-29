"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ChevronsLeft, LogOut, Menu, UserRound, X } from "lucide-react";
import { clearSession, ROLE_LABEL, ROLE_LOGIN, type Role } from "@/lib/api";
import { ROLE_PROFILE, roleForPath } from "@/lib/roles";
import { ROLE_NAV, isActive, type NavLink } from "@/lib/nav";
import { useSessionUser } from "@/lib/useSession";
import { LogoMark } from "@/components/Logo";
import { Avatar } from "@/components/ui";
import { ThemeToggle } from "@/components/theme";
import { LanguageSwitch, useT } from "@/components/i18n";
import NotificationBell from "@/components/NotificationBell";

/**
 * Picks the page frame: the member workspace (sidebar) for /citizen, /ZoneOfficer,
 * /field-engineer and /admin pages — the proxy guarantees those are signed in —
 * and the public site (top navbar + footer) for everything else.
 */
export default function AppShell({ navbar, footer, children }: { navbar: ReactNode; footer: ReactNode; children: ReactNode }) {
    const role = roleForPath(usePathname());
    if (!role) {
        return (
            <>
                {navbar}
                <main id="main" className="flex-1">{children}</main>
                {footer}
            </>
        );
    }
    return <Workspace role={role}>{children}</Workspace>;
}

function toggleCollapsed() {
    const root = document.documentElement;
    const next = root.dataset.sidebar === "collapsed" ? "open" : "collapsed";
    root.dataset.sidebar = next;
    localStorage.setItem("sidebar", next);
}

function Workspace({ role, children }: { role: Role; children: ReactNode }) {
    const t = useT();
    const pathname = usePathname();
    const user = useSessionUser();
    const [drawer, setDrawer] = useState(false);
    const [lastPath, setLastPath] = useState(pathname);
    if (lastPath !== pathname) {
        setLastPath(pathname);
        setDrawer(false);
    }

    useEffect(() => {
        if (!drawer) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [drawer]);

    const groups = ROLE_NAV[role];
    const current = groups.flatMap((g) => g.links).find((l) => isActive(pathname, l));

    function logout() {
        clearSession();
        window.location.href = ROLE_LOGIN[role];
    }

    return (
        <div className="flex-1 flex">
            {/* Desktop sidebar */}
            <aside className="hidden lg:flex fixed inset-y-0 left-0 z-40 w-64 collapsed:w-[4.75rem] flex-col bg-surface border-r border-slate-200 transition-[width] duration-300">
                <SidebarBody role={role} pathname={pathname} user={user} onLogout={logout} />
                <button
                    onClick={toggleCollapsed}
                    className="absolute top-[4.6rem] -right-3 w-6 h-6 rounded-full bg-surface border border-slate-300 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:border-slate-500 transition-colors"
                    aria-label="Collapse or expand the sidebar"
                    title="Collapse / expand"
                >
                    <ChevronsLeft className="w-3.5 h-3.5 transition-transform collapsed:rotate-180" />
                </button>
            </aside>

            {/* Mobile drawer */}
            {drawer && (
                <div className="lg:hidden fixed inset-0 z-[60]">
                    <div className="absolute inset-0 bg-slate-950/40 animate-fade-in" onClick={() => setDrawer(false)} aria-hidden />
                    <aside className="relative h-full w-72 max-w-[85vw] bg-surface shadow-lift flex flex-col animate-slide-in" aria-label="Menu">
                        <button onClick={() => setDrawer(false)} className="absolute top-4 right-3 w-9 h-9 rounded-lg inline-flex items-center justify-center text-slate-500 hover:bg-slate-100" aria-label="Close menu">
                            <X className="w-5 h-5" />
                        </button>
                        <SidebarBody role={role} pathname={pathname} user={user} onLogout={logout} mobile />
                    </aside>
                </div>
            )}

            <div className="flex-1 min-w-0 flex flex-col lg:pl-64 lg:collapsed:pl-[4.75rem] print:!pl-0 transition-[padding] duration-300">
                {/* Top bar */}
                <header className="sticky top-0 z-30 h-16 bg-surface border-b border-slate-200">
                    <div className="h-full px-4 sm:px-6 flex items-center gap-3">
                        <button onClick={() => setDrawer(true)} className="lg:hidden -ml-1 w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100" aria-label="Open menu">
                            <Menu className="w-5 h-5" />
                        </button>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-500">{t(ROLE_LABEL[role])}</p>
                            <p className="font-semibold text-slate-900 truncate leading-tight">{t(current?.label ?? (pathname === ROLE_PROFILE[role] ? "My profile" : "Workspace"))}</p>
                        </div>
                        {/* On phones these two live in the menu drawer instead */}
                        <div className="hidden sm:flex items-center">
                            <LanguageSwitch />
                            <ThemeToggle />
                        </div>
                        <NotificationBell />
                        <Link href={ROLE_PROFILE[role]} className="ml-1 rounded-full transition hover:ring-2 hover:ring-slate-300" aria-label={t("My profile")} title={t("My profile")}>
                            {user ? <Avatar name={user.name || user.email} size="w-9 h-9" /> : <span className="block w-9 h-9 rounded-full skeleton" />}
                        </Link>
                    </div>
                </header>
                <main id="main" className="flex-1">{children}</main>
                <footer className="px-6 py-5 text-xs text-slate-500 border-t border-slate-200 flex flex-wrap justify-between gap-2">
                    <span>© {new Date().getFullYear()} Dhaka Road &amp; Drainage Issue Reporting System</span>
                    <span className="flex gap-4">
                        <Link href="/" className="tap hover:text-slate-700">{t("Public site")}</Link>
                        <Link href="/About" className="tap hover:text-slate-700">{t("About")}</Link>
                    </span>
                </footer>
            </div>
        </div>
    );
}

function SidebarBody({ role, pathname, user, onLogout, mobile = false }: {
    role: Role;
    pathname: string;
    user: { name?: string; email: string } | null;
    onLogout: () => void;
    mobile?: boolean;
}) {
    const t = useT();
    // On desktop the labels hide when collapsed; the drawer always shows them
    const hideable = mobile ? "" : "collapsed:hidden";
    const item = (l: NavLink) => {
        const active = isActive(pathname, l);
        const Icon = l.icon;
        return (
            <li key={l.href}>
                <Link
                    href={l.href}
                    title={t(l.label)}
                    aria-current={active ? "page" : undefined}
                    className={`group relative flex items-center gap-3 h-10 px-3 rounded-md text-sm transition-colors ${
                        mobile ? "" : "collapsed:justify-center collapsed:px-0"
                    } ${active ? "bg-slate-100 text-slate-900 font-semibold" : "text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900"}`}
                >
                    {active && <span className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r bg-brand-600" aria-hidden />}
                    <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? "text-brand-700" : "text-slate-400 group-hover:text-slate-600"}`} />
                    <span className={`truncate ${hideable}`}>{t(l.label)}</span>
                </Link>
            </li>
        );
    };

    return (
        <>
            <Link href="/" className={`h-16 shrink-0 flex items-center gap-3 px-5 border-b border-slate-100 ${mobile ? "" : "collapsed:px-0 collapsed:justify-center"}`} aria-label="Dhaka Road & Drainage — home">
                <LogoMark className="w-9 h-9 shrink-0" />
                <span className={`leading-tight whitespace-nowrap ${hideable}`}>
                    <span className="block font-bold tracking-tight text-slate-900">Road &amp; Drainage</span>
                    <span className="block text-xs text-slate-500">Dhaka</span>
                </span>
            </Link>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main">
                {ROLE_NAV[role].map((g, i) => (
                    <div key={i}>
                        {g.title && <p className={`px-3 mb-1 text-xs font-semibold text-slate-500 ${hideable}`}>{t(g.title)}</p>}
                        {g.title && !mobile && <div className="hidden collapsed:block mx-3 mb-2 border-t border-slate-200" aria-hidden />}
                        <ul className="space-y-0.5">{g.links.map(item)}</ul>
                    </div>
                ))}
            </nav>

            <div className="border-t border-slate-100 p-3 space-y-1">
                {mobile && (
                    <div className="flex items-center gap-1 pb-2 mb-1 border-b border-slate-100">
                        <LanguageSwitch />
                        <ThemeToggle />
                    </div>
                )}
                <Link
                    href={ROLE_PROFILE[role]}
                    title={t("My profile")}
                    className={`flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-slate-100 ${pathname === ROLE_PROFILE[role] ? "bg-slate-100" : ""} ${mobile ? "" : "collapsed:justify-center"}`}
                >
                    {user ? <Avatar name={user.name || user.email} size="w-9 h-9" /> : <UserRound className="w-9 h-9 p-2 rounded-full bg-slate-100 text-slate-400" />}
                    <span className={`min-w-0 leading-tight ${hideable}`}>
                        <span className="block text-sm font-semibold text-slate-800 truncate">{user?.name || user?.email || t("My profile")}</span>
                        <span className="block text-xs text-slate-500">{t(ROLE_LABEL[role])}</span>
                    </span>
                </Link>
                <button
                    onClick={onLogout}
                    title={t("Log out")}
                    className={`w-full flex items-center gap-3 h-10 px-3 rounded-md text-sm font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors ${mobile ? "" : "collapsed:justify-center collapsed:px-0"}`}
                >
                    <LogOut className="w-[18px] h-[18px] shrink-0" />
                    <span className={hideable}>{t("Log out")}</span>
                </button>
            </div>
        </>
    );
}
