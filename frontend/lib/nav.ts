// Navigation for each signed-in role, shared by the sidebar and the top bar
import type { LucideIcon } from "lucide-react";
import {
    BarChart3, ClipboardList, FileText, HardHat, LayoutDashboard, Mail, Map, MapPinned,
    PlusCircle, Scale, Waves, ScrollText, Search, ShieldCheck, Users, Wrench,
} from "lucide-react";
import type { Role } from "./roles";

// `also` marks sub-pages that belong to this link (e.g. a complaint's detail page)
export type NavLink = { href: string; label: string; icon: LucideIcon; exact?: boolean; also?: RegExp };
export type NavGroup = { title?: string; links: NavLink[] };

const MAP: NavLink = { href: "/map", label: "Problem map", icon: Map };
const FLOOD: NavLink = { href: "/flooding", label: "Waterlogging", icon: Waves };

export const ROLE_NAV: Record<Role, NavGroup[]> = {
    citizen: [
        {
            links: [
                { href: "/citizen/dashboard", label: "My reports", icon: LayoutDashboard, also: /^\/citizen\/complaints\/\d+/ },
                { href: "/citizen/complaints/new", label: "Report a problem", icon: PlusCircle },
            ],
        },
        { title: "Explore", links: [MAP, FLOOD, { href: "/track", label: "Track a report", icon: Search }, { href: "/transparency", label: "Transparency", icon: Scale }] },
    ],
    zone_officer: [
        {
            links: [
                { href: "/ZoneOfficer/Dashboard", label: "Dashboard", icon: LayoutDashboard },
                { href: "/ZoneOfficer/CitizenComplaints", label: "Citizen complaints", icon: ClipboardList },
                { href: "/ZoneOfficer/Analytics", label: "Analytics", icon: BarChart3 },
            ],
        },
        {
            title: "Work",
            links: [
                { href: "/ZoneOfficer/Complaint/EditComplain", label: "My reports", icon: FileText, also: /^\/ZoneOfficer\/Complaint\// },
                { href: "/ZoneOfficer", label: "Officers", icon: Users, exact: true, also: /^\/ZoneOfficer\/(\d+|EditOfficer)/ },
                MAP, FLOOD,
            ],
        },
    ],
    field_engineer: [
        { links: [{ href: "/field-engineer/dashboard", label: "My jobs", icon: Wrench, also: /^\/field-engineer\/assignments\// }] },
        { title: "Explore", links: [MAP, FLOOD] },
    ],
    admin: [
        {
            links: [
                { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
                { href: "/admin/complaints", label: "Complaints", icon: ClipboardList },
                { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
            ],
        },
        {
            title: "People",
            links: [
                { href: "/admin/officers", label: "Zone officers", icon: Users },
                { href: "/admin/zones", label: "Zone roster", icon: MapPinned },
                { href: "/admin/engineers", label: "Engineers", icon: HardHat, also: /^\/admin\/engineers\// },
                { href: "/admin/admins", label: "Admins", icon: ShieldCheck, also: /^\/admin\/admins\// },
            ],
        },
        { title: "Tools", links: [{ href: "/admin/mail", label: "Mail", icon: Mail }, { href: "/admin/audit", label: "Audit log", icon: ScrollText }, MAP, FLOOD] },
    ],
};

export function isActive(pathname: string, link: NavLink) {
    if (link.also?.test(pathname)) return true;
    return link.exact ? pathname === link.href : pathname === link.href || pathname.startsWith(link.href + "/");
}
