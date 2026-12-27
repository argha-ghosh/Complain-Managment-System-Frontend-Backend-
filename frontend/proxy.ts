import { NextRequest, NextResponse } from "next/server";
import { ROLE_HOME, ROLE_LOGIN, roleForPath, type Role } from "./lib/roles";

// Pages anyone can open (exact match)
const publicRoutes = [
    "/", "/About", "/track", "/map",
    "/login", "/register", "/forgot-password", "/reset-password", "/verify-email",
    "/transparency", "/offline",
];

// Old sign-in / sign-up addresses → the shared pages
const LEGACY: Record<string, string> = {
    "/citizen/login": "/login?role=citizen",
    "/field-engineer/login": "/login?role=field_engineer",
    "/admin/login": "/login?role=admin",
    "/citizen/register": "/register?role=citizen",
    "/ZoneOfficer/SignUp": "/register?role=zone_officer",
    "/admin/setup": "/register?role=admin",
};

// Login / sign-up pages — a logged-in user is sent to their home instead
const authRoutes = ["/login", "/register"];

function isRole(value: string | undefined): value is Role {
    return !!value && value in ROLE_HOME;
}

export function proxy(request: NextRequest) {
    const token = request.cookies.get("token")?.value;
    const roleCookie = request.cookies.get("role")?.value;
    // Sessions saved before roles existed were zone officer logins
    const role: Role | null = token ? (isRole(roleCookie) ? roleCookie : "zone_officer") : null;
    const { pathname } = request.nextUrl;

    if (LEGACY[pathname]) {
        return NextResponse.redirect(new URL(LEGACY[pathname], request.url));
    }

    // Logged in and opening a login/sign-up page → your own home
    if (role && authRoutes.includes(pathname)) {
        return NextResponse.redirect(new URL(ROLE_HOME[role], request.url));
    }

    if (publicRoutes.includes(pathname)) {
        return NextResponse.next();
    }

    const needed = roleForPath(pathname);
    if (needed) {
        // Not logged in → that area's login page
        if (!role) {
            // Remember the page so sign-in can bring them back to it
            const login = new URL(ROLE_LOGIN[needed], request.url);
            login.searchParams.set("next", pathname + request.nextUrl.search);
            return NextResponse.redirect(login);
        }
        // Logged in as a different role → your own home
        if (role !== needed) {
            return NextResponse.redirect(new URL(ROLE_HOME[role], request.url));
        }
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|service-worker.js|manifest.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)",
    ],
};
