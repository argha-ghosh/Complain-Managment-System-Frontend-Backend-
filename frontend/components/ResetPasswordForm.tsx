"use client";

import Link from "next/link";
import { useState, type SyntheticEvent } from "react";
import { CheckCircle2, KeyRound, LockKeyhole } from "lucide-react";
import api, { apiErrorMessage, clearSession, ROLE_LOGIN, type Role } from "@/lib/api";
import { passwordProblem } from "@/lib/account";
import AuthShell from "@/components/AuthShell";
import { Alert, Button, ButtonLink } from "@/components/ui";
import { AuthField, AuthInput } from "@/components/authKit";

export default function ResetPasswordForm({ token }: { token: string }) {
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState(token ? "" : "This link is incomplete. Open the newest email we sent, or ask for a new link.");
    const [doneRole, setDoneRole] = useState<Role | null>(null);
    const [loading, setLoading] = useState(false);

    function submit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        const problem = passwordProblem(password);
        if (problem) return setError(problem);
        if (password !== confirm) return setError("The two passwords don't match.");
        setLoading(true);
        api.post<{ message: string; role: Role }>("/account/reset-password", { token, password })
            .then((res) => {
                // Every old session was signed out, this browser's too
                clearSession();
                setDoneRole(res.data.role);
            })
            .catch((err) => setError(apiErrorMessage(err, "This link has expired or was already used. Ask for a new one.")))
            .finally(() => setLoading(false));
    }

    return (
        <AuthShell
            icon={<KeyRound />}
            eyebrow="Account help"
            title="Choose a new password"
            subtitle="Use at least 8 characters with letters and numbers."
            points={["Every device signed in to this account is signed out", "We'll email you to confirm the change"]}
            footer={<>Link expired? <Link href="/forgot-password">Ask for a new one</Link></>}
        >
            {doneRole ? (
                <div className="text-center space-y-4 py-4">
                    <CheckCircle2 className="mx-auto w-12 h-12 text-brand-600" />
                    <h2 className="text-xl font-bold">Password changed</h2>
                    <p className="text-slate-600">Sign in with your new password.</p>
                    <ButtonLink href={ROLE_LOGIN[doneRole]}>Go to sign in</ButtonLink>
                </div>
            ) : (
                <form onSubmit={submit} className="space-y-5" noValidate>
                    <AuthField label="New password">
                        <AuthInput icon={LockKeyhole} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus disabled={!token} />
                    </AuthField>
                    <AuthField label="Type it again">
                        <AuthInput icon={LockKeyhole} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" disabled={!token} />
                    </AuthField>
                    <Alert kind="error">{error}</Alert>
                    <Button type="submit" loading={loading} disabled={!token} className="w-full h-12 text-base">
                        {loading ? "Saving…" : "Save new password"}
                    </Button>
                </form>
            )}
        </AuthShell>
    );
}
