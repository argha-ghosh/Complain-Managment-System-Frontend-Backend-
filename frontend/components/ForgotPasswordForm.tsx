"use client";

import Link from "next/link";
import { useState, type SyntheticEvent } from "react";
import { HardHat, House, KeyRound, Landmark, Mail, MailCheck, ShieldCheck } from "lucide-react";
import api, { apiErrorMessage, ROLE_LABEL, type Role } from "@/lib/api";
import AuthShell from "@/components/AuthShell";
import { Alert, Button } from "@/components/ui";
import { AuthField, AuthInput, RolePicker } from "@/components/authKit";

const OPTIONS = [
    { value: "citizen" as Role, label: "Citizen", blurb: "Reports problems", Icon: House },
    { value: "zone_officer" as Role, label: "Zone Officer", blurb: "Reviews reports", Icon: ShieldCheck },
    { value: "field_engineer" as Role, label: "Field Engineer", blurb: "Fixes problems", Icon: HardHat },
    { value: "admin" as Role, label: "Admin", blurb: "Runs the system", Icon: Landmark },
];

export default function ForgotPasswordForm({ initialRole }: { initialRole: Role }) {
    const [role, setRole] = useState<Role>(initialRole);
    const [email, setEmail] = useState("");
    const [error, setError] = useState("");
    const [sent, setSent] = useState("");
    const [loading, setLoading] = useState(false);

    function submit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        const trimmed = email.trim();
        if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
            setError("Enter the email address you sign in with.");
            return;
        }
        setLoading(true);
        api.post<{ message: string }>("/account/forgot-password", { role, email: trimmed })
            .then((res) => setSent(res.data.message))
            .catch((err) => setError(apiErrorMessage(err, "Something went wrong. Please try again.")))
            .finally(() => setLoading(false));
    }

    return (
        <AuthShell
            wide
            icon={<KeyRound />}
            eyebrow="Account help"
            title="Forgot your password?"
            subtitle="We'll email you a link to choose a new one. The link works for 30 minutes."
            points={["The link can be used only once", "Signing in with Google still works while you wait", "After 5 wrong passwords an account is paused for 15 minutes"]}
            footer={<>Remembered it? <Link href={`/login?role=${role}`}>Back to sign in</Link></>}
        >
            {sent ? (
                <div className="text-center space-y-4 py-4">
                    <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center">
                        <MailCheck className="w-7 h-7" />
                    </div>
                    <h2 className="text-xl font-bold">Check your inbox</h2>
                    <p className="text-slate-600">{sent}</p>
                    <p className="text-sm text-slate-500">Nothing there after a few minutes? Look in spam, or check you chose the right role.</p>
                    <Button variant="secondary" onClick={() => setSent("")}>Try another email</Button>
                </div>
            ) : (
                <form onSubmit={submit} className="space-y-6" noValidate>
                    <RolePicker legend="My account is a" options={OPTIONS} value={role} onChange={(r) => { setRole(r); setError(""); }} />
                    <AuthField label="Email">
                        <AuthInput icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="The email you sign in with" autoComplete="email" autoFocus />
                    </AuthField>
                    <Alert kind="error">{error}</Alert>
                    <Button type="submit" loading={loading} className="w-full h-12 text-base">
                        {loading ? "Sending…" : `Email me a reset link (${ROLE_LABEL[role]})`}
                    </Button>
                </form>
            )}
        </AuthShell>
    );
}
