"use client";

import z from "zod";
import Link from "next/link";
import { useState, type SyntheticEvent } from "react";
import api, { apiErrorMessage } from "@/lib/api";
import { UserPlus } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import { Alert, Button, Field, Input } from "@/components/ui";

const RegisterSchema = z.object({
    name: z.string().trim().min(1, "Name is required").regex(/^[a-zA-Z\s]+$/, "Name must contain only letters and spaces"),
    email: z.string().trim().email("Enter a valid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    phone: z.string().regex(/^(|[0-9]{11})$/, "Phone must be 11 digits"),
    nid: z.string().regex(/^(|[0-9]{10,17})$/, "NID must be 10–17 digits"),
});

export default function CitizenRegisterPage() {
    const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", nid: "" });
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);

    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value }));

    function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        setSuccess("");
        const result = RegisterSchema.safeParse(form);
        if (!result.success) {
            setError(result.error.issues[0]?.message || "Validation error");
            return;
        }
        // Optional fields are left out when empty
        const { phone, nid, ...rest } = result.data;
        const payload = { ...rest, ...(phone ? { phone } : {}), ...(nid ? { nid } : {}) };

        setLoading(true);
        api.post("/citizen/register", payload)
            .then(() => {
                setSuccess("Account created! You can now log in.");
                setForm({ name: "", email: "", password: "", phone: "", nid: "" });
            })
            .catch((err) => setError(apiErrorMessage(err, "Registration failed. Please try again.")))
            .finally(() => setLoading(false));
    }

    return (
        <AuthShell
            wide
            icon={<UserPlus />}
            eyebrow="Citizen portal"
            title="Create your account"
            subtitle="It takes a minute. Then report any road or drainage problem in your area."
            points={["Free for every resident of Dhaka", "Get a complaint number you can track any time", "See which engineer is fixing it, and rate the result"]}
            footer={<>Already have an account? <Link href="/citizen/login">Log in</Link></>}
        >
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <Field label="Full name">
                    <Input value={form.name} onChange={set("name")} placeholder="Enter your full name" autoComplete="name" autoFocus />
                </Field>
                <Field label="Email">
                    <Input type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" autoComplete="email" />
                </Field>
                <Field label="Password" hint="At least 6 characters">
                    <Input type="password" value={form.password} onChange={set("password")} placeholder="Create a password" autoComplete="new-password" />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Phone (optional)">
                        <Input value={form.phone} onChange={set("phone")} placeholder="01XXXXXXXXX" maxLength={11} inputMode="numeric" autoComplete="tel" />
                    </Field>
                    <Field label="NID (optional)">
                        <Input value={form.nid} onChange={set("nid")} placeholder="10–17 digits" maxLength={17} inputMode="numeric" />
                    </Field>
                </div>
                <Alert kind="error">{error}</Alert>
                <Alert kind="success">
                    {success && (
                        <>
                            {success} <Link href="/citizen/login" className="font-semibold underline">Log in</Link>
                        </>
                    )}
                </Alert>
                <Button type="submit" loading={loading} className="w-full">
                    {loading ? "Creating account…" : "Create account"}
                </Button>
            </form>
        </AuthShell>
    );
}
