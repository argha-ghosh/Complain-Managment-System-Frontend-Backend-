"use client";

import Link from "next/link";
import z from "zod";
import { useState, useEffect, SyntheticEvent } from "react";
import { ArrowLeft, BadgeCheck, Search, UserCog } from "lucide-react";
import { Alert, Button, Card, CardTitle, Field, Input, PageHeader, PageShell } from "@/components/ui";
import api, { apiErrorMessage, getSessionUser, saveSession } from "@/lib/api";

const GMAIL_REGEX = /^[a-zA-Z0-9._+-]+@gmail\.com$/;

const UpdateZoneOfficerSchema = z.object({
    name: z
        .string()
        .min(1, "Name is required")
        .regex(/^[a-zA-Z\s]+$/, "Name must contain only letters and spaces"),
    email: z
        .string()
        .min(1, "Email is required")
        .regex(GMAIL_REGEX, "Email must be a valid Gmail address"),
    // Optional — leave blank to keep the current password
    password: z
        .string()
        .refine((v) => v === "" || (v.length >= 8 && v.length <= 25), {
            message: "Password must be 8–25 characters (or leave blank to keep it)",
        }),
    nid: z
        .string()
        .min(1, "NID is required")
        .regex(/^[0-9]{10,17}$/, "NID must be 10–17 digits"),
});

export default function EditZoneOfficer() {
    const [searchId, setSearchId] = useState<number>(0);
    const [name, setName] = useState<string>("");
    const [email, setEmail] = useState<string>("");
    const [originalEmail, setOriginalEmail] = useState<string>("");
    const [password, setPassword] = useState<string>("");
    const [nid, setNID] = useState<string>("");
    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");
    const [fetched, setFetched] = useState<boolean>(false);
    const [fetchLoading, setFetchLoading] = useState<boolean>(false);
    const [updateLoading, setUpdateLoading] = useState<boolean>(false);

    // OTP states
    const [otp, setOtp] = useState<string>("");
    const [otpSent, setOtpSent] = useState<boolean>(false);
    const [otpVerified, setOtpVerified] = useState<boolean>(false);
    const [otpLoading, setOtpLoading] = useState<boolean>(false);

    // Check if email has changed from original
    const emailChanged = email !== originalEmail;

    // GET /zone-officer/:id — fills the form once the officer is found
    function loadOfficer(id: number) {
        return api.get(`/zone-officer/${id}`)
            .then((response) => {
                const jsonData = response.data;
                setSearchId(id);
                setName(jsonData.name ?? "");
                setEmail(jsonData.email ?? "");
                setOriginalEmail(jsonData.email ?? "");
                setNID(String(jsonData.nid ?? ""));
                setPassword("");
                setFetched(true);
            })
            .catch((error) => {
                console.error(error);
                setError(apiErrorMessage(error, "Officer not found. Please check the ID."));
            });
    }

    // Prefill from ?id= (detail page link), otherwise from the logged-in officer
    useEffect(() => {
        const fromQuery = Number(new URLSearchParams(window.location.search).get("id"));
        const initialId = fromQuery > 0 ? fromQuery : getSessionUser()?.id ?? 0;
        if (initialId > 0) loadOfficer(initialId);
    }, []);

    function handleFetch(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        setSuccess("");
        setFetched(false);
        setOtp("");
        setOtpSent(false);
        setOtpVerified(false);
        if (searchId <= 0) {
            setError("Please enter a valid Officer ID.");
            return;
        }
        setFetchLoading(true);
        loadOfficer(searchId).finally(() => setFetchLoading(false));
    }

    // Send OTP to new email
    const handleSendOtp = () => {
        setError("");
        setSuccess("");

        const emailCheck = z
            .string()
            .email()
            .regex(GMAIL_REGEX)
            .safeParse(email);

        if (!emailCheck.success) {
            setError("Please enter a valid Gmail address.");
            return;
        }

        setOtpLoading(true);
        api.post("/zone-officer/send-otp", { email })
            .then(() => {
                setOtpSent(true);
                setSuccess("OTP sent to new email! Check your Gmail inbox.");
            })
            .catch((err) => {
                console.error(err);
                setError(apiErrorMessage(err, "Failed to send OTP. Please try again."));
            })
            .finally(() => setOtpLoading(false));
    };

    // Verify OTP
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
                setSuccess("New email verified.");
            })
            .catch((err) => {
                console.error(err);
                setError("Invalid or expired OTP. Please try again.");
            })
            .finally(() => setOtpLoading(false));
    };

    // Axios Call — PUT /zone-officer/update/:id
    const handleSubmit = (e: SyntheticEvent<HTMLFormElement>): void => {
        e.preventDefault();
        setError("");
        setSuccess("");

        // Block update if email changed but OTP not verified
        if (emailChanged && !otpVerified) {
            setError("Please verify your new email with OTP before updating.");
            return;
        }

        const result = UpdateZoneOfficerSchema.safeParse({ name, email, password, nid });
        if (!result.success) {
            setError(result.error.issues[0]?.message || "Validation error");
            return;
        }

        setUpdateLoading(true);
        // Only send the password when a new one was entered
        const { password: newPassword, ...rest } = result.data;
        const payload = newPassword ? { ...rest, password: newPassword } : rest;

        api.put(`/zone-officer/update/${searchId}`, payload)
            .then(() => {
                setSuccess("Officer details saved.");
                // Keep the navbar name in sync when editing your own account
                const me = getSessionUser();
                const token = localStorage.getItem("token");
                if (me && token && me.id === searchId) {
                    saveSession(token, { ...me, name: rest.name, email: rest.email }, "zone_officer");
                }
                setPassword("");
                setOriginalEmail(email);
                setOtpSent(false);
                setOtpVerified(false);
                setOtp("");
            })
            .catch((error) => {
                console.error(error);
                setError(apiErrorMessage(error, "Failed to update. Please try again."));
            })
            .finally(() => setUpdateLoading(false));
    };

    return (
        <PageShell width="max-w-3xl">
            <PageHeader
                eyebrow="Zone officer"
                icon={<UserCog />}
                title="Edit officer"
                subtitle="Find an officer by ID and update their details."
            />

            <Card className="mb-6">
                <CardTitle icon={<Search />}>Find officer</CardTitle>
                <form onSubmit={handleFetch} className="flex gap-2">
                    <Input type="number" min={1} placeholder="Officer ID" aria-label="Officer ID" value={searchId || ""} onChange={(e) => setSearchId(Number(e.target.value))} />
                    <Button type="submit" variant="secondary" loading={fetchLoading}>
                        {!fetchLoading && <Search />} Search
                    </Button>
                </form>
                {!fetched && <div className="mt-4"><Alert kind="error">{error}</Alert></div>}
            </Card>

            {fetched && (
                <Card className="sm:!p-8 animate-fade-up">
                    <CardTitle icon={<UserCog />} action={<span className="text-xs font-semibold text-slate-400">Officer #{searchId}</span>}>
                        Details
                    </CardTitle>
                    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                        <Field label="Full name">
                            <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                        </Field>

                        <Field
                            label="Gmail address"
                            hint={otpVerified ? "New email verified." : emailChanged ? "Changing the email needs a one-time code sent to the new address." : undefined}
                        >
                            <div className="flex gap-2">
                                <Input
                                    type="email"
                                    value={email}
                                    disabled={otpVerified}
                                    onChange={(e) => {
                                        setEmail(e.target.value);
                                        setOtpSent(false);
                                        setOtpVerified(false);
                                        setOtp("");
                                    }}
                                />
                                {emailChanged && (
                                    <Button variant={otpSent ? "secondary" : "primary"} onClick={handleSendOtp} disabled={otpVerified} loading={otpLoading && !otpSent}>
                                        {otpVerified ? <><BadgeCheck /> Verified</> : otpSent ? "Resend" : "Send code"}
                                    </Button>
                                )}
                            </div>
                        </Field>

                        {emailChanged && otpSent && !otpVerified && (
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

                        <div className="grid sm:grid-cols-2 gap-4">
                            <Field label="New password" hint="Leave blank to keep the current one">
                                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
                            </Field>
                            <Field label="NID" hint="10–17 digits">
                                <Input value={nid} onChange={(e) => setNID(e.target.value)} maxLength={17} inputMode="numeric" />
                            </Field>
                        </div>

                        {fetched && <Alert kind="error">{error}</Alert>}
                        <Alert kind="success">{success}</Alert>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <Link href={`/ZoneOfficer/${searchId}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
                                <ArrowLeft className="w-4 h-4" /> Back to profile
                            </Link>
                            <Button type="submit" loading={updateLoading} disabled={emailChanged && !otpVerified}>
                                {updateLoading ? "Saving…" : "Save changes"}
                            </Button>
                        </div>
                    </form>
                </Card>
            )}
        </PageShell>
    );
}
