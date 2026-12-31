"use client";

import z from "zod";
import Link from "next/link";
import { useEffect, useState, type ReactNode, type SyntheticEvent } from "react";
import {
    ArrowRight, BadgeCheck, CheckCircle2, CreditCard, HardHat, House, KeyRound, Landmark, LockKeyhole,
    Mail, MailCheck, Phone, ShieldCheck, User, UserPlus, Users, type LucideIcon,
} from "lucide-react";
import api, { apiErrorMessage, type Role } from "@/lib/api";
import AuthShell from "@/components/AuthShell";
import { AdminSchema } from "@/components/AdminForm";
import { AuthField, AuthInput, RolePicker, type RoleOption } from "@/components/authKit";
import GoogleButton from "@/components/GoogleButton";
import { Alert, Button, ButtonLink, Spinner } from "@/components/ui";

const GMAIL = /^[a-zA-Z0-9._+-]+@gmail\.com$/;
const LETTERS = /^[a-zA-Z\s]+$/;

const OPTIONS: RoleOption<Role>[] = [
    { value: "citizen", label: "Citizen", blurb: "Report & track problems", Icon: House },
    { value: "zone_officer", label: "Zone Officer", blurb: "Review & assign", Icon: ShieldCheck },
    { value: "field_engineer", label: "Field Engineer", blurb: "Added by an admin", Icon: HardHat, muted: true },
    { value: "admin", label: "Admin", blurb: "First admin only", Icon: Landmark },
];

const POINTS: Record<Role, string[]> = {
    citizen: ["Free for every resident of Dhaka", "Get a complaint number you can track any time", "See which engineer is fixing it, and rate the result"],
    zone_officer: ["Every citizen complaint in your zone, in one list", "Assign field engineers and follow their progress", "Log your own field reports"],
    field_engineer: ["Every job assigned to you, with the officer's instructions", "Upload before and after photos", "Mark a job resolved and the citizen is updated instantly"],
    admin: ["Admins add zone officers and field engineers", "Admins see and assign every citizen complaint", "Use an official @citycorporation.bd email"],
};

const LABEL: Record<Role, string> = { citizen: "Citizen", zone_officer: "Zone Officer", field_engineer: "Field Engineer", admin: "Admin" };

export default function RegisterForm({ initialRole }: { initialRole: Role }) {
    const [role, setRole] = useState<Role>(initialRole);

    function chooseRole(next: Role) {
        setRole(next);
        // Keep the choice in the address bar so a refresh or shared link opens the same role
        window.history.replaceState(null, "", `/register?role=${next}`);
    }

    return (
        <AuthShell
            wide
            icon={<UserPlus />}
            eyebrow={`${LABEL[role]} sign up`}
            title="Create your account"
            subtitle="Choose who you are, then fill in your details."
            points={POINTS[role]}
            footer={<>Already have an account? <Link href={`/login?role=${role}`}>Sign in</Link></>}
        >
            <div className="space-y-6">
                <RolePicker legend="I am signing up as" options={OPTIONS} value={role} onChange={chooseRole} />
                {/* key resets each form's state when the role changes */}
                <div key={role} className="animate-fade-up">
                    {role === "citizen" && <CitizenForm />}
                    {role === "zone_officer" && <OfficerForm />}
                    {role === "field_engineer" && <EngineerNote />}
                    {role === "admin" && <AdminSetupForm />}
                </div>
            </div>
        </AuthShell>
    );
}

/* ── Shared bits ─────────────────────────────────────────────────────── */

function Done({ role, title, children }: { role: Role; title: string; children: ReactNode }) {
    return (
        <div className="rounded-md border-l-4 border-brand-600 bg-brand-50 p-5">
            <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <CheckCircle2 className="w-5 h-5 text-brand-700" aria-hidden /> {title}
            </h3>
            <p className="mt-1 text-sm text-slate-600">{children}</p>
            <ButtonLink href={`/login?role=${role}`} className="mt-4">
                Sign in now <ArrowRight />
            </ButtonLink>
        </div>
    );
}

function Note({ Icon, title, children }: { Icon: LucideIcon; title: string; children: ReactNode }) {
    return (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-5">
            <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Icon className="w-5 h-5 text-slate-500" aria-hidden /> {title}
            </h3>
            <div className="mt-1 text-sm text-slate-600">{children}</div>
        </div>
    );
}

function SubmitButton({ loading, disabled, children }: { loading: boolean; disabled?: boolean; children: ReactNode }) {
    return (
        <Button type="submit" loading={loading} disabled={disabled} className="w-full h-12 text-base">
            {loading ? "Creating account…" : <>{children} <ArrowRight className="transition-transform group-hover:translate-x-0.5" /></>}
        </Button>
    );
}

/* ── Citizen ─────────────────────────────────────────────────────────── */

const CitizenSchema = z.object({
    name: z.string().trim().min(1, "Name is required").regex(LETTERS, "Name must contain only letters and spaces"),
    email: z.string().trim().email("Enter a valid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    phone: z.string().regex(/^(|[0-9]{11})$/, "Phone must be 11 digits"),
    nid: z.string().regex(/^(|[0-9]{10,17})$/, "NID must be 10–17 digits"),
});

function CitizenForm() {
    const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", nid: "" });
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);
    const [doneMessage, setDoneMessage] = useState("");

    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

    function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        const result = CitizenSchema.safeParse(form);
        if (!result.success) {
            setError(result.error.issues[0]?.message || "Validation error");
            return;
        }
        // Optional fields are left out when empty
        const { phone, nid, ...rest } = result.data;
        setLoading(true);
        api.post("/citizen/register", { ...rest, ...(phone ? { phone } : {}), ...(nid ? { nid } : {}) })
            .then((res) => {
                setDoneMessage((res.data as { message?: string })?.message ?? "");
                setDone(true);
            })
            .catch((err) => setError(apiErrorMessage(err, "Registration failed. Please try again.")))
            .finally(() => setLoading(false));
    }

    if (done)
        return (
            <Done role="citizen" title="Your account is ready">
                {doneMessage.includes("confirmation") ? <>{doneMessage} Open it, then sign in to report your first problem.</> : <>Sign in with {form.email.trim()} to report your first problem.</>}
            </Done>
        );

    return (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <AuthField label="Full name">
                <AuthInput icon={User} value={form.name} onChange={set("name")} placeholder="Enter your full name" autoComplete="name" />
            </AuthField>
            <AuthField label="Email">
                <AuthInput icon={Mail} type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" autoComplete="email" />
            </AuthField>
            <AuthField label="Password" hint="At least 6 characters">
                <AuthInput icon={LockKeyhole} type="password" value={form.password} onChange={set("password")} placeholder="Create a password" autoComplete="new-password" />
            </AuthField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <AuthField label={<>Phone <span className="font-normal text-slate-400">(optional)</span></>}>
                    <AuthInput icon={Phone} value={form.phone} onChange={set("phone")} placeholder="01XXXXXXXXX" maxLength={11} inputMode="numeric" autoComplete="tel" />
                </AuthField>
                <AuthField label={<>NID <span className="font-normal text-slate-400">(optional)</span></>}>
                    <AuthInput icon={CreditCard} value={form.nid} onChange={set("nid")} placeholder="10–17 digits" maxLength={17} inputMode="numeric" />
                </AuthField>
            </div>
            <Alert kind="error">{error}</Alert>
            <SubmitButton loading={loading}>Create citizen account</SubmitButton>
            <GoogleButton role="citizen" mode="signup" onError={setError} />
        </form>
    );
}

/* ── Zone officer (Gmail verified with a one-time code) ──────────────── */

const OfficerSchema = z.object({
    name: z.string().trim().min(1, "Name is required").regex(LETTERS, "Name must contain only letters and spaces"),
    email: z.string().regex(GMAIL, "Email must be a valid Gmail address"),
    password: z.string().min(8, "Password must be at least 8 characters").max(25, "Password cannot exceed 25 characters"),
    nid: z.string().regex(/^[0-9]{10,17}$/, "NID must be 10–17 digits"),
});

const STEPS = [
    { n: 1, label: "Send code", Icon: MailCheck },
    { n: 2, label: "Verify email", Icon: ShieldCheck },
    { n: 3, label: "Your details", Icon: BadgeCheck },
];

function OfficerForm() {
    const [email, setEmail] = useState("");
    const [name, setName] = useState("");
    const [password, setPassword] = useState("");
    const [nid, setNid] = useState("");
    const [otp, setOtp] = useState("");
    const [otpSent, setOtpSent] = useState(false);
    const [otpVerified, setOtpVerified] = useState(false);
    const [otpLoading, setOtpLoading] = useState(false);
    const [error, setError] = useState("");
    const [info, setInfo] = useState("");
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);

    function sendOtp() {
        setError("");
        setInfo("");
        if (!GMAIL.test(email.trim())) {
            setError("Enter a valid Gmail address first.");
            return;
        }
        setOtpLoading(true);
        api.post("/zone-officer/send-otp", { email: email.trim() })
            .then(() => {
                setOtpSent(true);
                setInfo(`We sent a 6-digit code to ${email.trim()}.`);
            })
            .catch((err) => setError(apiErrorMessage(err, "Couldn't send the code. Please try again.")))
            .finally(() => setOtpLoading(false));
    }

    function verifyOtp() {
        setError("");
        if (otp.length !== 6) {
            setError("Enter the 6-digit code.");
            return;
        }
        setOtpLoading(true);
        api.post("/zone-officer/verify-otp", { email: email.trim(), otp })
            .then(() => {
                setOtpVerified(true);
                setInfo("");
            })
            .catch(() => setError("That code is wrong or has expired. Try again or resend it."))
            .finally(() => setOtpLoading(false));
    }

    function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        if (!otpVerified) {
            setError("Verify your email first.");
            return;
        }
        const result = OfficerSchema.safeParse({ name, email: email.trim(), password, nid });
        if (!result.success) {
            setError(result.error.issues[0]?.message || "Validation error");
            return;
        }
        setLoading(true);
        api.post("/zone-officer/create-ZoneOfficer", result.data)
            .then(() => setDone(true))
            .catch((err) => setError(apiErrorMessage(err, "Couldn't create the account. Please try again.")))
            .finally(() => setLoading(false));
    }

    if (done)
        return (
            <Note Icon={ShieldCheck} title="Waiting for approval">
                <p>Your request was sent. An admin has to approve it before you can sign in. We&apos;ll email {email.trim()} when that happens.</p>
            </Note>
        );

    const step = otpVerified ? 3 : otpSent ? 2 : 1;

    return (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Progress */}
            <ol className="flex items-center gap-2" aria-label="Sign-up progress">
                {STEPS.map(({ n, label, Icon }, i) => (
                    <li key={n} className="flex items-center gap-2 flex-1 last:flex-none">
                        <span
                            className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center transition ${
                                step > n ? "bg-brand-600 text-white" : step === n ? "bg-brand-50 text-brand-700 ring-2 ring-brand-500" : "bg-slate-100 text-slate-400"
                            }`}
                            aria-current={step === n ? "step" : undefined}
                        >
                            <Icon className="w-4 h-4" />
                        </span>
                        <span className={`hidden sm:block text-xs font-semibold whitespace-nowrap ${step >= n ? "text-slate-800" : "text-slate-400"}`}>{label}</span>
                        {i < STEPS.length - 1 && <span className={`flex-1 h-0.5 rounded-full ${step > n ? "bg-brand-500" : "bg-slate-200"}`} />}
                    </li>
                ))}
            </ol>

            <AuthField label="Gmail address" hint={otpVerified ? undefined : "Officers sign up with Gmail. We'll send you a code."}>
                <div className="flex gap-2">
                    <AuthInput
                        icon={Mail}
                        type="email"
                        value={email}
                        disabled={otpVerified}
                        placeholder="yourname@gmail.com"
                        autoComplete="email"
                        onChange={(e) => {
                            setEmail(e.target.value);
                            setOtpSent(false);
                            setOtp("");
                        }}
                    />
                    <Button
                        variant={otpSent || otpVerified ? "secondary" : "primary"}
                        onClick={sendOtp}
                        disabled={otpVerified}
                        loading={otpLoading && !otpSent}
                        className="h-12 shrink-0"
                    >
                        {otpVerified ? <><BadgeCheck className="text-brand-600" /> Verified</> : otpSent ? "Resend" : "Send code"}
                    </Button>
                </div>
            </AuthField>

            {otpSent && !otpVerified && (
                <div className="rounded-xl bg-brand-50/60 ring-1 ring-brand-200 p-4">
                    <AuthField label="6-digit code" hint={`${info} It expires in 5 minutes.`}>
                        <div className="flex gap-2">
                            <AuthInput
                                icon={KeyRound}
                                value={otp}
                                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                placeholder="••••••"
                                maxLength={6}
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                autoFocus
                                className="font-mono text-lg tracking-[0.4em]"
                            />
                            <Button onClick={verifyOtp} loading={otpLoading} className="h-12 shrink-0">Verify</Button>
                        </div>
                    </AuthField>
                </div>
            )}

            <fieldset disabled={!otpVerified} className={`space-y-5 transition ${otpVerified ? "" : "opacity-50"}`}>
                <AuthField label="Full name">
                    <AuthInput icon={User} value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your full name" autoComplete="name" />
                </AuthField>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <AuthField label="Password" hint="8–25 characters">
                        <AuthInput icon={LockKeyhole} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a password" autoComplete="new-password" />
                    </AuthField>
                    <AuthField label="NID" hint="10–17 digits">
                        <AuthInput icon={CreditCard} value={nid} onChange={(e) => setNid(e.target.value)} placeholder="National ID" maxLength={17} inputMode="numeric" />
                    </AuthField>
                </div>
            </fieldset>

            <Alert kind="error">{error}</Alert>
            <SubmitButton loading={loading} disabled={!otpVerified}>Request officer account</SubmitButton>
            {otpVerified && <p className="-mt-2 text-xs text-center text-slate-500">An admin approves new officers before they can sign in.</p>}
            {!otpVerified && <p className="-mt-2 text-xs text-center text-slate-400">Verify your email to unlock the rest of the form.</p>}
        </form>
    );
}

/* ── Field engineer (no self sign-up) ────────────────────────────────── */

function EngineerNote() {
    return (
        <Note Icon={Users} title="Engineers are added by an admin">
            <p>Field engineer accounts are created by a city corporation admin. Ask your admin for your login details, then sign in.</p>
            <ButtonLink href="/login?role=field_engineer" variant="secondary" className="mt-5 h-11">
                I have an account, sign in
            </ButtonLink>
        </Note>
    );
}

/* ── Admin (first admin only) ────────────────────────────────────────── */

function AdminSetupForm() {
    const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
    const [form, setForm] = useState({ name: "", email: "", password: "", gender: "", phone_number: "" });
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);

    useEffect(() => {
        api.get<{ needsSetup: boolean }>("/admin/setup-status")
            .then((res) => setNeedsSetup(res.data.needsSetup))
            .catch(() => setNeedsSetup(false));
    }, []);

    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

    function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        const result = AdminSchema.safeParse(form);
        if (!result.success) {
            setError(result.error.issues[0]?.message || "Validation error");
            return;
        }
        setLoading(true);
        api.post("/admin/setup", result.data)
            .then(() => setDone(true))
            .catch((err) => setError(apiErrorMessage(err, "Setup failed.")))
            .finally(() => setLoading(false));
    }

    if (done) return <Done role="admin" title="First admin created">Sign in with {form.email.trim()} to add officers and engineers.</Done>;
    if (needsSetup === null) return <div className="flex justify-center py-10"><Spinner className="w-6 h-6 text-brand-600" /></div>;
    if (!needsSetup) {
        return (
            <Note Icon={Landmark} title="Admins are added by an admin">
                <p>The system already has an admin. New admins are added from the admin dashboard.</p>
                <ButtonLink href="/login?role=admin" variant="secondary" className="mt-5 h-11">
                    I have an account, sign in
                </ButtonLink>
            </Note>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <Alert kind="info">No admin exists yet. This form creates the first one and then closes.</Alert>
            <AuthField label="Full name">
                <AuthInput icon={User} value={form.name} onChange={set("name")} placeholder="Enter your full name" autoComplete="name" />
            </AuthField>
            <AuthField label="Official email" hint="Must end with @citycorporation.bd">
                <AuthInput icon={Mail} type="email" value={form.email} onChange={set("email")} placeholder="name@citycorporation.bd" autoComplete="email" />
            </AuthField>
            <AuthField label="Password" hint="6+ characters with at least one uppercase letter">
                <AuthInput icon={LockKeyhole} type="password" value={form.password} onChange={set("password")} placeholder="Create a password" autoComplete="new-password" />
            </AuthField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <AuthField label="Gender">
                    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Gender">
                        {(["male", "female"] as const).map((g) => (
                            <button
                                key={g}
                                type="button"
                                role="radio"
                                aria-checked={form.gender === g}
                                onClick={() => setForm((f) => ({ ...f, gender: g }))}
                                className={`h-12 rounded-xl text-sm font-semibold capitalize transition ${
                                    form.gender === g ? "bg-brand-50 text-brand-800 ring-2 ring-brand-500" : "bg-surface text-slate-600 ring-1 ring-slate-300 hover:ring-slate-400"
                                }`}
                            >
                                {g}
                            </button>
                        ))}
                    </div>
                </AuthField>
                <AuthField label="Phone">
                    <AuthInput icon={Phone} value={form.phone_number} onChange={set("phone_number")} placeholder="01XXXXXXXXX" maxLength={11} inputMode="numeric" autoComplete="tel" />
                </AuthField>
            </div>
            <Alert kind="error">{error}</Alert>
            <SubmitButton loading={loading}>Create first admin</SubmitButton>
        </form>
    );
}
