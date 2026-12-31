"use client";

import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import { BellRing, Clock, KeyRound, LogOut, MailCheck, MailWarning, ShieldCheck } from "lucide-react";
import api, { apiErrorMessage, clearSession, getSessionRole, ROLE_LOGIN } from "@/lib/api";
import { passwordProblem, type AccountInfo } from "@/lib/account";
import { Alert, Badge, Button, Card, CardTitle, Field, Input, Skeleton, formatDate } from "@/components/ui";
import { confirmDialog, toast } from "@/components/feedback";
import PhoneSmsCard from "@/components/PhoneSmsCard";

function GoogleMark() {
    return (
        <svg viewBox="0 0 48 48" className="w-5 h-5" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
    );
}

/** Sign-in security and email settings, shown on every role's profile page. */
export default function AccountPanel() {
    const [info, setInfo] = useState<AccountInfo | null>(null);
    const [error, setError] = useState("");
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [pwError, setPwError] = useState("");
    const [saving, setSaving] = useState(false);
    const [busy, setBusy] = useState("");

    const load = useCallback(() => {
        api.get<AccountInfo>("/account/me")
            .then((r) => setInfo(r.data))
            .catch((err) => setError(apiErrorMessage(err, "Couldn't load your account settings.")));
    }, []);
    useEffect(load, [load]);

    function toggleEmail() {
        if (!info) return;
        const value = !info.emailNotifications;
        setBusy("email");
        api.patch("/account/preferences", { emailNotifications: value })
            .then(() => {
                setInfo({ ...info, emailNotifications: value });
                toast.success(value ? "Email updates turned on" : "Email updates turned off");
            })
            .catch((err) => toast.error(apiErrorMessage(err, "Couldn't save that.")))
            .finally(() => setBusy(""));
    }

    function resend() {
        setBusy("verify");
        api.post<{ message: string }>("/account/resend-verification")
            .then((r) => toast.success(r.data.message))
            .catch((err) => toast.error(apiErrorMessage(err, "Couldn't send the link.")))
            .finally(() => setBusy(""));
    }

    function changePassword(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setPwError("");
        const problem = passwordProblem(next);
        if (problem) return setPwError(problem);
        if (info?.hasPassword && !current) return setPwError("Enter your current password.");
        setSaving(true);
        api.post("/account/change-password", { ...(info?.hasPassword ? { current } : {}), next })
            .then(() => {
                toast.success(info?.hasPassword ? "Password changed" : "Password set. You can now sign in with it too.");
                setCurrent("");
                setNext("");
                load();
            })
            .catch((err) => setPwError(apiErrorMessage(err, "Couldn't change the password.")))
            .finally(() => setSaving(false));
    }

    async function unlinkGoogle() {
        const ok = await confirmDialog({ title: "Unlink Google?", message: "You'll sign in with your email and password only.", confirmLabel: "Unlink", danger: true });
        if (!ok) return;
        setBusy("google");
        api.delete("/account/google")
            .then(() => {
                toast.success("Google unlinked");
                load();
            })
            .catch((err) => toast.error(apiErrorMessage(err, "Couldn't unlink Google.")))
            .finally(() => setBusy(""));
    }

    async function signOutEverywhere() {
        const ok = await confirmDialog({
            title: "Sign out of every device?",
            message: "Every browser and phone signed in to this account, including this one, will need to sign in again.",
            confirmLabel: "Sign out everywhere",
            danger: true,
        });
        if (!ok) return;
        setBusy("signout");
        const role = getSessionRole();
        api.post("/account/sign-out-everywhere")
            .then(() => {
                clearSession();
                window.location.href = role ? ROLE_LOGIN[role] : "/login";
            })
            .catch((err) => {
                toast.error(apiErrorMessage(err, "Couldn't sign out other devices."));
                setBusy("");
            });
    }

    if (error) return <Alert kind="error">{error}</Alert>;
    if (!info)
        return (
            <Card>
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-24 w-full mt-4" />
            </Card>
        );

    return (
        <Card>
            <CardTitle icon={<ShieldCheck />}>Sign-in &amp; security</CardTitle>
            <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-4">
                    {/* Email confirmation */}
                    <div className="flex items-start gap-3 rounded-xl ring-1 ring-slate-200 p-4">
                        {info.emailVerified ? <MailCheck className="w-5 h-5 text-brand-600 mt-0.5" /> : <MailWarning className="w-5 h-5 text-amber-600 mt-0.5" />}
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold break-all">{info.email}</p>
                            <p className="text-sm text-slate-500">{info.emailVerified ? "Confirmed" : "Not confirmed yet"}</p>
                        </div>
                        {!info.emailVerified && info.emailEnabled && (
                            <Button variant="secondary" loading={busy === "verify"} onClick={resend}>Send link</Button>
                        )}
                    </div>

                    {/* Google */}
                    <div className="flex items-center gap-3 rounded-xl ring-1 ring-slate-200 p-4">
                        <GoogleMark />
                        <div className="flex-1">
                            <p className="font-semibold">Google</p>
                            <p className="text-sm text-slate-500">{info.googleLinked ? "Linked: you can use Sign in with Google" : "Not linked. Use Sign in with Google once to link it."}</p>
                        </div>
                        {info.googleLinked ? (
                            info.hasPassword ? (
                                <Button variant="ghost" loading={busy === "google"} onClick={unlinkGoogle}>Unlink</Button>
                            ) : (
                                <Badge tone="brand">Only sign-in</Badge>
                            )
                        ) : null}
                    </div>

                    {/* Email notifications */}
                    <label className="flex items-center gap-3 rounded-xl ring-1 ring-slate-200 p-4 cursor-pointer">
                        <BellRing className="w-5 h-5 text-slate-500" />
                        <span className="flex-1">
                            <span className="block font-semibold">Email me updates</span>
                            <span className="block text-sm text-slate-500">
                                {info.emailEnabled ? "Status changes, new jobs and messages also arrive by email." : "Email isn't set up on this server yet."}
                            </span>
                        </span>
                        <input
                            type="checkbox"
                            role="switch"
                            className="peer sr-only"
                            checked={info.emailNotifications}
                            disabled={busy === "email"}
                            onChange={toggleEmail}
                        />
                        <span aria-hidden className="relative h-6 w-11 shrink-0 rounded-full bg-slate-300 transition-colors peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
                    </label>

                    {info.role === "citizen" && <PhoneSmsCard info={info} onChange={load} />}

                    {info.lastLoginAt && (
                        <p className="flex items-center gap-2 text-sm text-slate-500">
                            <Clock className="w-4 h-4" /> Last sign-in {formatDate(info.lastLoginAt)}
                            {info.lastLoginIp ? ` from ${info.lastLoginIp}` : ""}
                        </p>
                    )}
                </div>

                <div className="space-y-4">
                    <form onSubmit={changePassword} className="space-y-3 rounded-xl ring-1 ring-slate-200 p-4" noValidate>
                        <p className="flex items-center gap-2 font-semibold">
                            <KeyRound className="w-4 h-4" /> {info.hasPassword ? "Change password" : "Set a password"}
                        </p>
                        {info.hasPassword && (
                            <Field label="Current password">
                                <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
                            </Field>
                        )}
                        <Field label="New password" hint="At least 8 characters with letters and numbers">
                            <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
                        </Field>
                        <Alert kind="error">{pwError}</Alert>
                        <Button type="submit" loading={saving}>{info.hasPassword ? "Change password" : "Set password"}</Button>
                    </form>
                    <div className="rounded-xl ring-1 ring-red-200 bg-red-50/40 p-4 flex flex-wrap items-center gap-3">
                        <div className="flex-1 min-w-48">
                            <p className="font-semibold">Lost a phone or used a shared computer?</p>
                            <p className="text-sm text-slate-500">Sign out every device at once.</p>
                        </div>
                        <Button variant="danger" loading={busy === "signout"} onClick={signOutEverywhere}>
                            <LogOut className="w-4 h-4" /> Sign out everywhere
                        </Button>
                    </div>
                </div>
            </div>
        </Card>
    );
}
