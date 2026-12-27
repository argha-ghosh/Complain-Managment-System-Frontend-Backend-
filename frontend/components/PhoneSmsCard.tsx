"use client";

import { useState, type SyntheticEvent } from "react";
import { MessageSquareText, Smartphone } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import type { AccountInfo } from "@/lib/account";
import { Alert, Badge, Button, Field, Input } from "@/components/ui";
import { confirmDialog, toast } from "@/components/feedback";

/** Same rule as the backend: a Bangladeshi mobile (013–019), with or without +880. */
export function bdPhoneProblem(value: string): string | null {
    const digits = value.replace(/\D/g, "");
    const local = digits.startsWith("880") ? digits.slice(2) : digits.startsWith("0") ? digits : `0${digits}`;
    return /^01[3-9]\d{8}$/.test(local) ? null : "Enter a Bangladeshi mobile number, e.g. 01712-345678.";
}

/** Citizens: confirm a mobile number with a code, then get status updates by SMS. */
export default function PhoneSmsCard({ info, onChange }: { info: AccountInfo; onChange: () => void }) {
    const [phone, setPhone] = useState("");
    const [code, setCode] = useState("");
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState("");

    function sendCode(e?: SyntheticEvent<HTMLFormElement>) {
        e?.preventDefault();
        setError("");
        const number = sentTo ?? phone;
        const problem = bdPhoneProblem(number);
        if (problem) return setError(problem);
        setBusy("send");
        api.post<{ message: string; phone: string }>("/account/phone/send-code", { phone: number })
            .then((r) => {
                setSentTo(r.data.phone);
                setCode("");
                toast.success(r.data.message);
            })
            .catch((err) => setError(apiErrorMessage(err, "Couldn't send the code.")))
            .finally(() => setBusy(""));
    }

    function confirm(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        if (!/^\d{6}$/.test(code.trim())) return setError("Enter the 6-digit code from the text message.");
        setBusy("confirm");
        api.post<{ message: string }>("/account/phone/confirm", { code: code.trim() })
            .then((r) => {
                toast.success(r.data.message);
                setSentTo(null);
                setPhone("");
                setCode("");
                onChange();
            })
            .catch((err) => setError(apiErrorMessage(err, "Couldn't confirm the number.")))
            .finally(() => setBusy(""));
    }

    function toggle() {
        const value = !info.smsNotifications;
        setBusy("toggle");
        api.patch("/account/preferences", { smsNotifications: value })
            .then(() => {
                toast.success(value ? "Text updates turned on" : "Text updates turned off");
                onChange();
            })
            .catch((err) => toast.error(apiErrorMessage(err, "Couldn't save that.")))
            .finally(() => setBusy(""));
    }

    async function remove() {
        const ok = await confirmDialog({
            title: "Remove this number?",
            message: "You'll stop getting text messages and can't sign in with a code until you confirm a number again.",
            confirmLabel: "Remove",
            danger: true,
        });
        if (!ok) return;
        setBusy("remove");
        api.delete<{ message: string }>("/account/phone")
            .then((r) => {
                toast.success(r.data.message);
                onChange();
            })
            .catch((err) => toast.error(apiErrorMessage(err, "Couldn't remove the number.")))
            .finally(() => setBusy(""));
    }

    if (!info.smsEnabled) {
        return (
            <div className="flex items-start gap-3 rounded-xl ring-1 ring-slate-200 p-4">
                <MessageSquareText className="w-5 h-5 text-slate-400 mt-0.5" />
                <div>
                    <p className="font-semibold">Text message updates</p>
                    <p className="text-sm text-slate-500">Text messages aren&apos;t set up on this server yet.</p>
                </div>
            </div>
        );
    }

    // Confirmed number: on/off switch and remove
    if (info.phone && !sentTo) {
        return (
            <div className="rounded-xl ring-1 ring-slate-200 p-4 space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                    <MessageSquareText className="w-5 h-5 text-slate-500" />
                    <span className="flex-1">
                        <span className="block font-semibold">Text me updates</span>
                        <span className="block text-sm text-slate-500">When your report is assigned, fixed or needs you, we send a short SMS.</span>
                    </span>
                    <input type="checkbox" role="switch" className="peer sr-only" checked={info.smsNotifications} disabled={busy === "toggle"} onChange={toggle} />
                    <span aria-hidden className="relative h-6 w-11 shrink-0 rounded-full bg-slate-300 transition-colors peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
                </label>
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <Smartphone className="w-4 h-4 text-slate-500" />
                    <span className="font-semibold tabular-nums">{info.phone}</span>
                    <Badge tone="brand">Confirmed</Badge>
                    <span className="flex-1" />
                    <Button variant="ghost" onClick={() => setSentTo("")}>Change</Button>
                    <Button variant="ghost" loading={busy === "remove"} onClick={remove}>Remove</Button>
                </div>
                <p className="text-xs text-slate-500">You can also sign in with a code sent to this number.</p>
            </div>
        );
    }

    // Step 2: enter the code
    if (sentTo) {
        return (
            <form onSubmit={confirm} className="rounded-xl ring-1 ring-slate-200 p-4 space-y-3" noValidate>
                <p className="flex items-center gap-2 font-semibold">
                    <MessageSquareText className="w-4 h-4" /> Enter the code sent to {sentTo}
                </p>
                <Field label="6-digit code" hint="It expires in 10 minutes">
                    <Input
                        value={code}
                        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        className="tracking-[0.4em] font-semibold tabular-nums"
                        placeholder="••••••"
                        autoFocus
                    />
                </Field>
                <Alert kind="error">{error}</Alert>
                <div className="flex flex-wrap gap-2">
                    <Button type="submit" loading={busy === "confirm"}>Confirm number</Button>
                    <Button type="button" variant="ghost" loading={busy === "send"} onClick={() => sendCode()}>Send again</Button>
                    <Button type="button" variant="ghost" onClick={() => { setSentTo(null); setError(""); }}>Use another number</Button>
                </div>
            </form>
        );
    }

    // Step 1: enter a number (also used for "Change", where sentTo === "")
    return (
        <form onSubmit={sendCode} className="rounded-xl ring-1 ring-slate-200 p-4 space-y-3" noValidate>
            <p className="flex items-center gap-2 font-semibold">
                <MessageSquareText className="w-4 h-4" /> Get updates by text message
            </p>
            <p className="text-sm text-slate-500">No smartphone or data needed. We text you when your report moves forward.</p>
            <Field label="Mobile number">
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="01712-345678" />
            </Field>
            <Alert kind="error">{error}</Alert>
            <Button type="submit" loading={busy === "send"}>Send code</Button>
        </form>
    );
}
