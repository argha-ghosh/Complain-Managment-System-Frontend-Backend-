// Shared by browser code and proxy.ts (no browser APIs here)

export type Role = "zone_officer" | "citizen" | "field_engineer" | "admin";

/** Where each role lands after logging in. */
export const ROLE_HOME: Record<Role, string> = {
    zone_officer: "/ZoneOfficer/Dashboard",
    citizen: "/citizen/dashboard",
    field_engineer: "/field-engineer/dashboard",
    admin: "/admin",
};

/** The shared sign-in page, with each role preselected. */
export const ROLE_LOGIN: Record<Role, string> = {
    zone_officer: "/login?role=zone_officer",
    citizen: "/login?role=citizen",
    field_engineer: "/login?role=field_engineer",
    admin: "/login?role=admin",
};

/** Each role's own profile page. */
export const ROLE_PROFILE: Record<Role, string> = {
    zone_officer: "/ZoneOfficer/Profile",
    citizen: "/citizen/profile",
    field_engineer: "/field-engineer/profile",
    admin: "/admin/profile",
};

export const ROLE_LABEL: Record<Role, string> = {
    zone_officer: "Zone Officer",
    citizen: "Citizen",
    field_engineer: "Field Engineer",
    admin: "Admin",
};

/** Which role owns a protected path, by its first segment. */
export function roleForPath(pathname: string): Role | null {
    if (pathname.startsWith("/ZoneOfficer")) return "zone_officer";
    if (pathname.startsWith("/citizen")) return "citizen";
    if (pathname.startsWith("/field-engineer")) return "field_engineer";
    if (pathname.startsWith("/admin")) return "admin";
    return null;
}

/**
 * Where to go after signing in: the page the person was trying to open
 * (?next=, set by the proxy) when it belongs to the role they signed in as,
 * otherwise that role's home. Only same-site paths are accepted.
 */
export function homeAfterSignIn(role: Role, search: string): string {
    const next = new URLSearchParams(search).get("next");
    if (next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") && roleForPath(next) === role) return next;
    return ROLE_HOME[role];
}
