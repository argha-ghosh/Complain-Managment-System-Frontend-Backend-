// Shared by browser code and proxy.ts (no browser APIs here)

export type Role = "zone_officer" | "citizen" | "field_engineer" | "admin";

/** Where each role lands after logging in. */
export const ROLE_HOME: Record<Role, string> = {
    zone_officer: "/ZoneOfficer/Dashboard",
    citizen: "/citizen/dashboard",
    field_engineer: "/field-engineer/dashboard",
    admin: "/admin",
};

/** Each role's login page. */
export const ROLE_LOGIN: Record<Role, string> = {
    zone_officer: "/login",
    citizen: "/citizen/login",
    field_engineer: "/field-engineer/login",
    admin: "/admin/login",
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
