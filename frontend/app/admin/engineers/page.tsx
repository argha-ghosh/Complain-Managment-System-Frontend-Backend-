"use client";

import z from "zod";
import Link from "next/link";
import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import api, { apiErrorMessage } from "@/lib/api";
import type { Engineer } from "@/lib/types";
import { ChevronRight, HardHat, UserPlus, Users } from "lucide-react";
import { Alert, Avatar, Badge, Button, Card, CardTitle, EmptyState, Field, Input, PageHeader, PageShell, formatDate } from "@/components/ui";

const EngineerSchema = z.object({
    name: z.string().trim().min(1, "Name is required"),
    email: z.string().trim().email("Enter a valid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    phone: z.string().regex(/^(|01[0-9]{9})$/, "Phone must start with 01 and be 11 digits"),
    specialization: z.string().trim(),
});

const empty = { name: "", email: "", password: "", phone: "", specialization: "" };

export default function AdminEngineersPage() {
    const [engineers, setEngineers] = useState<Engineer[] | null>(null);
    const [form, setForm] = useState(empty);
    const [error, setError] = useState("");
    const [formError, setFormError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);

    const load = useCallback(() => {
        api.get<Engineer[]>("/field-engineer/all")
            .then((res) => setEngineers(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load engineers.")));
    }, []);

    useEffect(load, [load]);

    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value }));

    function register(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setFormError("");
        setSuccess("");
        const result = EngineerSchema.safeParse(form);
        if (!result.success) {
            setFormError(result.error.issues[0]?.message || "Validation error");
            return;
        }
        const { phone, specialization, ...rest } = result.data;
        setLoading(true);
        api.post("/field-engineer/register", { ...rest, ...(phone ? { phone } : {}), ...(specialization ? { specialization } : {}) })
            .then(() => {
                setSuccess(`Engineer ${rest.name} registered. They can now sign in as a field engineer.`);
                setForm(empty);
                load();
            })
            .catch((err) => setFormError(apiErrorMessage(err, "Could not register the engineer.")))
            .finally(() => setLoading(false));
    }

    return (
        <PageShell>
            <PageHeader eyebrow="Administrator" icon={<HardHat />} title="Field engineers" subtitle="The people who carry out the repairs." />
            <div className="grid lg:grid-cols-5 gap-6 items-start">
                <Card className="lg:col-span-3">
                    <CardTitle icon={<Users />} action={engineers && <Badge>{engineers.length}</Badge>}>All engineers</CardTitle>
                    <Alert kind="error">{error}</Alert>
                    {engineers === null && !error && <EmptyState loading>Loading engineers…</EmptyState>}
                    {engineers?.length === 0 && <EmptyState icon={<HardHat />}>No engineers registered yet. Add the first one on the right.</EmptyState>}
                    <ul className="divide-y divide-slate-100 -my-2">
                        {engineers?.map((en) => (
                            <li key={en.id}>
                                <Link href={`/admin/engineers/${en.id}`} className="group flex items-center gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-slate-50 transition">
                                <Avatar name={en.name} size="w-11 h-11" />
                                <div className="min-w-0 flex-1">
                                    <p className="font-semibold text-slate-900 flex flex-wrap items-center gap-2">
                                        {en.name} <span className="text-xs font-medium text-slate-400">#{en.id}</span>
                                        {en.specialization && <Badge tone="amber">{en.specialization}</Badge>}
                                    </p>
                                    <p className="text-sm text-slate-500 truncate">
                                        {en.email}{en.phone ? ` · ${en.phone}` : ""} · joined {formatDate(en.createdAt)}
                                    </p>
                                </div>
                                <ChevronRight className="w-4 h-4 shrink-0 text-slate-300 group-hover:text-slate-500" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <p className="text-xs text-slate-400 mt-5">Engineer accounts can&apos;t be edited or removed yet — the backend has no endpoint for it.</p>
                </Card>
                <Card className="lg:col-span-2">
                    <CardTitle icon={<UserPlus />}>Register engineer</CardTitle>
                    <form onSubmit={register} className="space-y-4">
                        <Field label="Full name"><Input value={form.name} onChange={set("name")} placeholder="Full name" /></Field>
                        <Field label="Email"><Input type="email" value={form.email} onChange={set("email")} placeholder="engineer@example.com" /></Field>
                        <Field label="Password" hint="At least 6 characters">
                            <Input type="password" value={form.password} onChange={set("password")} placeholder="Initial password" autoComplete="new-password" />
                        </Field>
                        <Field label="Phone (optional)"><Input value={form.phone} onChange={set("phone")} placeholder="01XXXXXXXXX" maxLength={11} /></Field>
                        <Field label="Specialization (optional)"><Input value={form.specialization} onChange={set("specialization")} placeholder="e.g. Drainage, Road surface" /></Field>
                        <Alert kind="error">{formError}</Alert>
                        <Alert kind="success">{success}</Alert>
                        <Button type="submit" loading={loading} className="w-full">{loading ? "Registering…" : "Register engineer"}</Button>
                    </form>
                </Card>
            </div>
        </PageShell>
    );
}
