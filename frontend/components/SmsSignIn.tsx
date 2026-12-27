"use client";

import { useState, type SyntheticEvent } from "react";
import { KeyRound, MessageSquareText, Smartphone } from "lucide-react";
import api, { apiErrorMessage, saveSession, type SessionUser } from "@/lib/api";
import { homeAfterSignIn } from "@/lib/roles";
import { usePublicConfig } from "@/lib/account";
import { Alert, Button } from "@/components/ui";
import { AuthField, AuthInput } from "@/components/authKit";
import { bdPhoneProblem } from "@/components/PhoneSmsCard";

/** Citizens with a confirmed mobile can sign in with a 6-digit code instead of a password. */
export default function SmsSignIn() {
    const config = usePublicConfig();
    const [open, setOpen] = useState(false);
    const [phone, setPhone] = useState("");
    const [code, setCode] = useState("");
    const [sent, setSent] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState("");

    if (!config?.smsEnabled) return null;

    if (!open) {
        return (
            <Button type="button" variant="secondary" className="w-full h-12 mt-3" onClick={() => setOpen(true)}>
                <MessageSquareText className="w-4 h-4" /> Sign in with a code by SMS
            </Button>
        );
    }

    function sendCode(e?: SyntheticEvent<HTMLFormElement>) {
        e?.preventDefault();
        setError("");
        const problem = bdPhoneProblem(phone);
        if (problem) return setError(problem);
        setBusy("send");
        api.post<{ message: string }>("/account/sms-login/send-code", { phone })
            .then((r) => {
                setSent(r.data.message);
                setCode("");
            })
            .catch((err) => setError(apiErrorMessage(err, "Couldn't send the code.")))
            .finally(() => setBusy(""));
    }

    function signIn(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from the text message.");
        setBusy("signin");
        api.post<{ token: string; user: SessionUser }>("/account/sms-login", { phone, code })
            .then((r) => {
                saveSession(r.data.token, r.data.user, "citizen");
                window.location.href = homeAfterSignIn("citizen", window.location.search);
            })
            .catch((err) => {
                setError(apiErrorMessage(err, "That code didn't work."));
                setBusy("");
            });
    }

    return (
        <div className="mt-3 rounded-2xl ring-1 ring-slate-200 p-4 space-y-4">
            <p className="flex items-center gap-2 font-semibold">
                <MessageSquareText className="w-4 h-4" /> Sign in with a code by SMS
            </p>
            {!sent ? (
                <form onSubmit={sendCode} className="space-y-4" noValidate>
                    <AuthField label="Confirmed mobile number">
                        <AuthInput icon={Smartphone} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="01712-345678" autoFocus />
                    </AuthField>
                    <p className="text-xs text-slate-500">Only works for a number you confirmed on your profile page.</p>
                    <Alert kind="error">{error}</Alert>
                    <div className="flex gap-2">
                        <Button type="submit" loading={busy === "send"} className="flex-1">Send code</Button>
                        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                    </div>
                </form>
            ) : (
                <form onSubmit={signIn} className="space-y-4" noValidate>
                    <p className="text-sm text-slate-600">{sent}</p>
                    <AuthField label="6-digit code">
                        <AuthInput
                            icon={KeyRound}
                            value={code}
                            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            placeholder="••••••"
                            className="tracking-[0.4em] font-semibold"
                            autoFocus
                        />
                    </AuthField>
                    <Alert kind="error">{error}</Alert>
                    <Button type="submit" loading={busy === "signin"} className="w-full">Sign in</Button>
                    <div className="flex flex-wrap gap-2 text-sm">
                        <Button type="button" variant="ghost" loading={busy === "send"} onClick={() => sendCode()}>Send again</Button>
                        <Button type="button" variant="ghost" onClick={() => { setSent(""); setError(""); }}>Use another number</Button>
                    </div>
                </form>
            )}
        </div>
    );
}
