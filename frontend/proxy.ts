import { NextRequest, NextResponse } from "next/server";
import { ROLE_HOME, ROLE_LOGIN, roleForPath, type Role } from "./lib/roles";

// Pages anyone can open (exact match)
const publicRoutes = [
    "/", "/About", "/track",
    "/login", "/ZoneOfficer/SignUp",
    "/citizen/login", "/citizen/register",
    "/field-engineer/login",
    "/admin/login", "/admin/setup",
];

// Login / sign-up pages — a logged-in user is sent to their home instead
const authRoutes = publicRoutes.filter((r) => r.includes("login") || r.includes("SignUp") || r.includes("register") || r.includes("setup"));

function isRole(value: string | undefined): value is Role {
    return !!value && value in ROLE_HOME;
}

export function proxy(request: NextRequest) {
    const token = request.cookies.get("token")?.value;
    const roleCookie = request.cookies.get("role")?.value;
    // Sessions saved before roles existed were zone officer logins
    const role: Role | null = token ? (isRole(roleCookie) ? roleCookie : "zone_officer") : null;
    const { pathname } = request.nextUrl;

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
            return NextResponse.redirect(new URL(ROLE_LOGIN[needed], request.url));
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
        "/((?!_next/static|_next/image|favicon.ico|service-worker.js|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)",
    ],
};
