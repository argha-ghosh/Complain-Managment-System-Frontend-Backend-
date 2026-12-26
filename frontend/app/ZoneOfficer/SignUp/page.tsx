"use client";

import z from "zod";
import { useState, SyntheticEvent } from "react";
import Link from "next/link";
import { BadgeCheck, MailCheck, ShieldCheck, UserPlus } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import { Alert, Button, Field, Input } from "@/components/ui";
import api, { apiErrorMessage } from "@/lib/api";

const GMAIL_REGEX = /^[a-zA-Z0-9._+-]+@gmail\.com$/;

const ZoneOfficerLogInSchema = z.object({
    name: z
        .string()
        .min(1, "Zone officer name is required")
        .regex(/^[a-zA-Z\s]+$/, "Name must contain only letters and spaces"),
    email: z
        .string()
        .min(1, "Zone officer email is required")
        .email("Zone officer email must be an email")
        .regex(GMAIL_REGEX, "Email must be a valid Gmail address"),
    password: z
        .string()
        .min(1, "Zone officer password is required")
        .min(8, "Zone officer password must be at least 8 characters long")
        .max(25, "Zone officer password cannot exceed 25 characters"),
    nid: z
        .string()
        .min(1, "Zone officer NID is required")
        .regex(/^[0-9]{10,17}$/, "Zone officer NID must be 10–17 digits"),
});

export default function ZoneOfficerLogInForm() {
    const [name, setName] = useState<string>("");
    const [email, setEmail] = useState<string>("");
    const [password, setPassword] = useState<string>("");
    const [nid, setNID] = useState<string>("");
    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");
    const [loading, setLoading] = useState<boolean>(false);

    // OTP states
    const [otp, setOtp] = useState<string>("");
    const [otpSent, setOtpSent] = useState<boolean>(false);
    const [otpVerified, setOtpVerified] = useState<boolean>(false);
    const [otpLoading, setOtpLoading] = useState<boolean>(false);

    // Step 1 — Send OTP
    const handleSendOtp = () => {
        setError("");
        setSuccess("");

        const emailCheck = z
            .string()
            .email()
            .regex(GMAIL_REGEX)
            .safeParse(email);

        if (!emailCheck.success) {
            setError("Please enter a valid Gmail address first.");
            return;
        }

        setOtpLoading(true);
        api.post("/zone-officer/send-otp", { email })
            .then(() => {
                setOtpSent(true);
                setSuccess("OTP sent! Check your Gmail inbox.");
            })
            .catch((err) => {
                console.error(err);
                setError(apiErrorMessage(err, "Failed to send OTP. Please try again."));
            })
            .finally(() => setOtpLoading(false));
    };

    // Step 2 — Verify OTP
    const handleVerifyOtp = () => {
        setError("");
        setSuccess("");

        if (otp.length !== 6) {
            setError("Please enter the 6-digit OTP.");
            return;
        }

        setOtpLoading(true);
        api.post("/zone-officer/verify-otp", { email, otp })
            .then(() => {
                setOtpVerified(true);
                setSuccess("Email verified! Finish the form to create your account.");
            })
            .catch((err) => {
                console.error(err);
                setError("Invalid or expired OTP. Please try again.");
            })
            .finally(() => setOtpLoading(false));
    };

    // Step 3 — Create Account
    const handleSubmit = (e: SyntheticEvent<HTMLFormElement>): void => {
        e.preventDefault();
        setError("");
        setSuccess("");

        if (!otpVerified) {
            setError("Please verify your email with OTP first.");
            return;
        }

        const result = ZoneOfficerLogInSchema.safeParse({ name, email, password, nid });
        if (!result.success) {
            setError(result.error.issues[0]?.message || "Validation error");
            return;
        }

        setLoading(true);
        // NID is sent as a string — the backend validates it as a 10–17 digit string
        api.post("/zone-officer/create-ZoneOfficer", result.data)
            .then(() => {
                setSuccess("Account created! You can now log in.");
                setName(""); setEmail(""); setPassword(""); setNID("");
                setOtp(""); setOtpSent(false); setOtpVerified(false);
            })
            .catch((error) => {
                console.error(error);
                setError(apiErrorMessage(error, "Failed to create zone officer. Please try again."));
            })
            .finally(() => setLoading(false));
    };

    const step = otpVerified ? 3 : otpSent ? 2 : 1;
    const STEPS = [
        { n: 1, label: "Send code", Icon: MailCheck },
        { n: 2, label: "Verify email", Icon: ShieldCheck },
        { n: 3, label: "Create account", Icon: BadgeCheck },
    ];

    return (
        <AuthShell
            wide
            icon={<UserPlus />}
            eyebrow="Zone officer portal"
            title="Create an officer account"
            subtitle="We verify your Gmail address with a one-time code first."
            points={["Every citizen complaint in your zone, in one list", "Assign field engineers and follow their progress", "Log your own field reports"]}
            footer={<>Already registered? <Link href="/login">Sign in</Link></>}
        >
            {/* Progress */}
            <ol className="flex items-center gap-2 mb-7" aria-label="Sign-up progress">
                {STEPS.map(({ n, label, Icon }, i) => (
                    <li key={n} className="flex items-center gap-2 flex-1 last:flex-none">
                        <span
                            className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-xs font-bold transition ${
                                step > n ? "bg-brand-600 text-white" : step === n ? "bg-brand-50 text-brand-700 ring-2 ring-brand-500" : "bg-slate-100 text-slate-400"
                            }`}
                            aria-current={step === n ? "step" : undefined}
                        >
                            <Icon className="w-4 h-4" />
                        </span>
                        <span className={`hidden sm:block text-xs font-semibold ${step >= n ? "text-slate-800" : "text-slate-400"}`}>{label}</span>
                        {i < STEPS.length - 1 && <span className={`flex-1 h-0.5 rounded-full ${step > n ? "bg-brand-500" : "bg-slate-200"}`} />}
                    </li>
                ))}
            </ol>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <Field label="Gmail address">
                    <div className="flex gap-2">
                        <Input
                            type="email"
                            placeholder="yourname@gmail.com"
                            value={email}
                            disabled={otpVerified}
                            autoComplete="email"
                            onChange={(e) => {
                                setEmail(e.target.value);
                                setOtpSent(false);
                                setOtpVerified(false);
                                setOtp("");
                            }}
                        />
                        <Button variant={otpSent ? "secondary" : "primary"} onClick={handleSendOtp} disabled={otpVerified} loading={otpLoading && !otpSent}>
                            {otpVerified ? <><BadgeCheck /> Verified</> : otpSent ? "Resend" : "Send code"}
                        </Button>
                    </div>
                </Field>

                {otpSent && !otpVerified && (
                    <div className="rounded-xl bg-brand-50/60 ring-1 ring-brand-200 p-4 animate-fade-up">
                        <Field label="6-digit code" hint={`Sent to ${email}. It expires in 5 minutes.`}>
                            <div className="flex gap-2">
                                <Input
                                    placeholder="••••••"
                                    value={otp}
                                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                    maxLength={6}
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    className="font-mono text-lg tracking-[0.5em] text-center"
                                />
                                <Button onClick={handleVerifyOtp} loading={otpLoading}>Verify</Button>
                            </div>
                        </Field>
                    </div>
                )}

                <fieldset disabled={!otpVerified} className="space-y-5 disabled:opacity-60 transition">
                    <Field label="Full name">
                        <Input placeholder="Enter full name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                    </Field>
                    <div className="grid sm:grid-cols-2 gap-4">
                        <Field label="Password" hint="8–25 characters">
                            <Input type="password" placeholder="Create a password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
                        </Field>
                        <Field label="NID" hint="10–17 digits">
                            <Input placeholder="National ID number" value={nid} onChange={(e) => setNID(e.target.value)} maxLength={17} inputMode="numeric" />
                        </Field>
                    </div>
                </fieldset>

                <Alert kind="error">{error}</Alert>
                <Alert kind="success">
                    {success}
                    {success.startsWith("Account created") && <> <Link href="/login" className="font-semibold underline">Sign in</Link></>}
                </Alert>

                <Button type="submit" loading={loading} disabled={!otpVerified} className="w-full">
                    {loading ? "Creating…" : "Create officer account"}
                </Button>
                {!otpVerified && <p className="text-xs text-center text-slate-400">Verify your email to unlock the rest of the form.</p>}
            </form>
        </AuthShell>
    );
}
