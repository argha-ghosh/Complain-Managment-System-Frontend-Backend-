"use client";

import z from "zod";
import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import api, { apiErrorMessage } from "@/lib/api";
import type { ZoneOfficer } from "@/lib/types";
import { Check, Clock, MapPinned, ShieldCheck, Trash2, UserPlus, Users, X } from "lucide-react";
import { Alert, Avatar, Badge, Button, ButtonLink, Card, CardTitle, EmptyState, Field, Input, PageHeader, PageShell } from "@/components/ui";
import { confirmDialog, toast } from "@/components/feedback";

// Mirrors the backend's CreateZoneOfficerDto
const OfficerSchema = z.object({
    name: z.string().trim().min(1, "Name is required").regex(/^[a-zA-Z\s]+$/, "Name must contain only letters and spaces"),
    email: z.string().trim().regex(/^[a-zA-Z0-9._+-]+@gmail\.com$/, "Email must be a Gmail address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    nid: z.string().regex(/^\d{10,17}$/, "NID must be 10–17 digits"),
});

const empty = { name: "", email: "", password: "", nid: "" };

export default function AdminOfficersPage() {
    const [officers, setOfficers] = useState<ZoneOfficer[] | null>(null);
    const [form, setForm] = useState(empty);
    const [error, setError] = useState("");
    const [formError, setFormError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);
    const [approving, setApproving] = useState<number | null>(null);

    const load = useCallback(() => {
        api.get<ZoneOfficer[]>("/zone-officer/all")
            .then((res) => setOfficers(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load zone officers.")));
    }, []);

    useEffect(load, [load]);

    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value }));

    function create(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setFormError("");
        setSuccess("");
        const result = OfficerSchema.safeParse(form);
        if (!result.success) {
            setFormError(result.error.issues[0]?.message || "Validation error");
            return;
        }
        setLoading(true);
        api.post("/zone-officer/admin-create", result.data)
            .then(() => {
                setSuccess(`Zone officer ${result.data.name} created.`);
                setForm(empty);
                load();
            })
            .catch((err) => setFormError(apiErrorMessage(err, "Could not create the officer.")))
            .finally(() => setLoading(false));
    }

    function approve(o: ZoneOfficer) {
        setError("");
        setApproving(o.id);
        api.patch(`/zone-officer/approve/${o.id}`)
            .then(() => {
                toast.success(`${o.name} can now sign in.`);
                load();
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not approve the officer.")))
            .finally(() => setApproving(null));
    }

    async function reject(o: ZoneOfficer) {
        if (!(await confirmDialog({ title: `Reject ${o.name}?`, message: "Their request is deleted. They can sign up again later.", confirmLabel: "Reject request", danger: true }))) return;
        api.delete(`/zone-officer/delete-zone-officer/${o.id}`)
            .then(load)
            .catch((err) => setError(apiErrorMessage(err, "Could not reject the request.")));
    }

    async function remove(o: ZoneOfficer) {
        if (!(await confirmDialog({ title: `Delete zone officer ${o.name}?`, message: "Their account and the complaints they filed are deleted too. This cannot be undone.", confirmLabel: "Delete officer", danger: true }))) return;
        api.delete(`/zone-officer/delete-zone-officer/${o.id}`)
            .then(load)
            .catch((err) => setError(apiErrorMessage(err, "Could not delete the officer.")));
    }

    const waiting = officers?.filter((o) => o.pendingApproval) ?? [];
    const approved = officers?.filter((o) => !o.pendingApproval);

    return (
        <PageShell>
            <PageHeader eyebrow="Administrator" icon={<ShieldCheck />} title="Zone officers"
                subtitle="Officers review complaints in their zones and assign engineers."
                action={<ButtonLink href="/admin/zones" variant="secondary"><MapPinned /> Zone roster</ButtonLink>}
            />
            {waiting.length > 0 && (
                <Card className="mb-6">
                    <CardTitle icon={<Clock />} action={<Badge tone="amber">{waiting.length}</Badge>}>Waiting for approval</CardTitle>
                    <p className="text-sm text-slate-600 mb-2">
                        These people signed up on the website. Approve only people you know work here: officers can see every citizen report, with the reporter&apos;s name and email.
                    </p>
                    <ul className="divide-y divide-slate-100">
                        {waiting.map((o) => (
                            <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <Avatar name={o.name} size="w-11 h-11" />
                                    <div className="min-w-0">
                                        <p className="font-semibold text-slate-900">{o.name} <span className="text-xs font-medium text-slate-400">#{o.id}</span></p>
                                        <p className="text-sm text-slate-500 break-words">{o.email} · NID {o.nid}</p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Button onClick={() => approve(o)} loading={approving === o.id}>{approving !== o.id && <Check />} Approve</Button>
                                    <Button variant="danger" onClick={() => reject(o)} disabled={approving === o.id}><X /> Reject</Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </Card>
            )}
            <div className="grid lg:grid-cols-5 gap-6 items-start">
                <Card className="lg:col-span-3">
                    <CardTitle icon={<Users />} action={approved && <Badge>{approved.length}</Badge>}>All zone officers</CardTitle>
                    <Alert kind="error">{error}</Alert>
                    {officers === null && !error && <EmptyState loading>Loading officers…</EmptyState>}
                    {approved?.length === 0 && <EmptyState icon={<ShieldCheck />}>No zone officers yet. Add the first one on the right.</EmptyState>}
                    <ul className="divide-y divide-slate-100 -my-2">
                        {approved?.map((o) => (
                            <li key={o.id} className="flex items-center justify-between gap-3 py-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <Avatar name={o.name} size="w-11 h-11" />
                                    <div className="min-w-0">
                                        <p className="font-semibold text-slate-900">{o.name} <span className="text-xs font-medium text-slate-400">#{o.id}</span></p>
                                        <p className="text-sm text-slate-500 break-words">{o.email} · NID {o.nid}</p>
                                    </div>
                                </div>
                                <Button variant="danger" onClick={() => remove(o)}><Trash2 /> <span className="max-sm:sr-only">Delete</span></Button>
                            </li>
                        ))}
                    </ul>
                </Card>
                <Card className="lg:col-span-2">
                    <CardTitle icon={<UserPlus />}>Add zone officer</CardTitle>
                    <form onSubmit={create} className="space-y-4">
                        <Field label="Full name"><Input value={form.name} onChange={set("name")} placeholder="Full name" /></Field>
                        <Field label="Email"><Input type="email" value={form.email} onChange={set("email")} placeholder="name@gmail.com" /></Field>
                        <Field label="Password" hint="At least 8 characters">
                            <Input type="password" value={form.password} onChange={set("password")} placeholder="Initial password" autoComplete="new-password" />
                        </Field>
                        <Field label="NID"><Input value={form.nid} onChange={set("nid")} placeholder="10–17 digits" maxLength={17} /></Field>
                        <Alert kind="error">{formError}</Alert>
                        <Alert kind="success">{success}</Alert>
                        <Button type="submit" loading={loading} className="w-full">{loading ? "Creating…" : "Create officer"}</Button>
                    </form>
                </Card>
            </div>
        </PageShell>
    );
}
