"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode, type SyntheticEvent } from "react";
import { ArrowRight, HardHat, House, Landmark, LogIn, Mail, ShieldCheck, LockKeyhole, type LucideIcon } from "lucide-react";
import api, { apiErrorMessage, saveSession, type Role, type SessionUser } from "@/lib/api";
import { homeAfterSignIn } from "@/lib/roles";
import AuthShell from "@/components/AuthShell";
import { Alert, Button } from "@/components/ui";
import { AuthField, AuthInput, RolePicker } from "@/components/authKit";
import GoogleButton from "@/components/GoogleButton";
import SmsSignIn from "@/components/SmsSignIn";
import { useT } from "@/components/i18n";

type RoleConfig = {
    label: string;
    blurb: string;
    Icon: LucideIcon;
    endpoint: string;
    emailPlaceholder: string;
    points: string[];
    /** Optional extra check before calling the backend; returns an error message or null */
    validate?: (email: string) => string | null;
    /** Turns the backend's login response into a token + user */
    readSession: (data: Record<string, unknown>, email: string) => { token: string; user: SessionUser };
};

const GMAIL = /^[a-zA-Z0-9._+-]+@gmail\.com$/;

// Each role signs in against its own backend endpoint
const ROLES: Record<Role, RoleConfig> = {
    citizen: {
        label: "Citizen",
        blurb: "Report & track problems",
        Icon: House,
        endpoint: "/citizen/login",
        emailPlaceholder: "you@example.com",
        points: ["Report potholes, broken roads and blocked drains with a photo", "Follow every step from Pending to Resolved", "Rate the repair once it's done"],
        readSession: (data) => ({ token: data.token as string, user: data.citizen as SessionUser }),
    },
    zone_officer: {
        label: "Zone Officer",
        blurb: "Review & assign",
        Icon: ShieldCheck,
        endpoint: "/auth/login",
        emailPlaceholder: "yourname@gmail.com",
        points: ["Every citizen complaint in one searchable list", "Assign field engineers with instructions", "Log your own field reports"],
        validate: (email) => (GMAIL.test(email) ? null : "Zone officers sign in with their Gmail address."),
        readSession: (data) => ({ token: data.access_token as string, user: data.user as SessionUser }),
    },
    field_engineer: {
        label: "Field Engineer",
        blurb: "Fix & report progress",
        Icon: HardHat,
        endpoint: "/field-engineer/login",
        emailPlaceholder: "you@example.com",
        points: ["Every job assigned to you, with the officer's instructions", "Upload before and after photos", "Mark a job resolved and the citizen is updated instantly"],
        readSession: (data) => ({ token: data.token as string, user: data.engineer as SessionUser }),
    },
    admin: {
        label: "Admin",
        blurb: "Run the system",
        Icon: Landmark,
        endpoint: "/admin/signin",
        emailPlaceholder: "name@citycorporation.bd",
        points: ["Add zone officers, field engineers and admins", "See and assign every citizen complaint", "Email any officer, engineer or citizen"],
        // Admin sign-in returns { access_token, id, name } — no email
        readSession: (data, email) => ({
            token: data.access_token as string,
            user: { id: data.id as number, name: data.name as string, email },
        }),
    },
};

const ORDER: Role[] = ["citizen", "zone_officer", "field_engineer", "admin"];

export default function SignInForm({ initialRole }: { initialRole: Role }) {
    const [role, setRole] = useState<Role>(initialRole);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
    const config = ROLES[role];
    const t = useT();
    const showError = useCallback((message: string) => setError(message), []);

    // Offer first-admin setup when no admin account exists yet
    useEffect(() => {
        api.get<{ needsSetup: boolean }>("/admin/setup-status")
            .then((res) => setNeedsAdminSetup(res.data.needsSetup))
            .catch(() => setNeedsAdminSetup(false));
    }, []);

    function chooseRole(next: Role) {
        setRole(next);
        setError("");
        // Keep the choice in the address bar so a refresh or shared link opens the same role
        window.history.replaceState(null, "", `/login?role=${next}`);
    }

    function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        const trimmed = email.trim();
        if (!trimmed || !password) {
            setError("Enter your email and password.");
            return;
        }
        const problem = config.validate?.(trimmed);
        if (problem) {
            setError(problem);
            return;
        }
        setLoading(true);
        api.post(config.endpoint, { email: trimmed, password })
            .then((res) => {
                const { token, user } = config.readSession(res.data, trimmed);
                saveSession(token, user, role);
                window.location.href = homeAfterSignIn(role, window.location.search);
            })
            .catch((err) => {
                setError(apiErrorMessage(err, `No ${config.label.toLowerCase()} account matches that email and password.`));
                setLoading(false);
            });
    }

    let footer: ReactNode;
    if (role === "citizen") footer = <>New here? <Link href="/register?role=citizen">Create a citizen account</Link></>;
    else if (role === "zone_officer") footer = <>New zone officer? <Link href="/register?role=zone_officer">Create an officer account</Link></>;
    else if (role === "admin" && needsAdminSetup) footer = <>No admin account exists yet. <Link href="/register?role=admin">Create the first admin</Link></>;
    else if (role === "admin") footer = <>New admins are added by an existing admin.</>;
    else footer = <>Engineer accounts are created by a city corporation admin.</>;

    return (
        <AuthShell
            wide
            icon={<LogIn />}
            eyebrow={`${config.label} sign in`}
            title={t("Welcome back")}
            subtitle={t("Choose who you are, then sign in with your email and password.")}
            points={config.points}
            footer={footer}
        >
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                <RolePicker
                    legend={t("I am signing in as")}
                    options={ORDER.map((r) => ({ value: r, label: t(ROLES[r].label), blurb: ROLES[r].blurb, Icon: ROLES[r].Icon }))}
                    value={role}
                    onChange={chooseRole}
                />

                <AuthField label={t("Email")}>
                    <AuthInput icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={config.emailPlaceholder} autoComplete="email" autoFocus />
                </AuthField>

                <AuthField
                    label={
                        <span className="flex items-center justify-between gap-2">
                            {t("Password")}
                            <Link href={`/forgot-password?role=${role}`} className="tap text-xs font-semibold text-brand-700 hover:underline">
                                {t("Forgot password?")}
                            </Link>
                        </span>
                    }
                >
                    <AuthInput icon={LockKeyhole} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("Enter your password")} autoComplete="current-password" />
                </AuthField>

                <Alert kind="error">{error}</Alert>

                <Button type="submit" loading={loading} className="w-full h-12 text-base group">
                    {loading ? t("Signing in…") : <>{t("Sign in")} · {t(config.label)} <ArrowRight className="transition-transform group-hover:translate-x-0.5" /></>}
                </Button>
            </form>
            <div className="mt-6">
                <GoogleButton role={role} onError={showError} />
                {role === "citizen" && <SmsSignIn />}
            </div>
        </AuthShell>
    );
}
