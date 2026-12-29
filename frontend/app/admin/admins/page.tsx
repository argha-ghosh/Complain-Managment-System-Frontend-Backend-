"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import api, { apiErrorMessage, uploadUrl } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import type { Admin } from "@/lib/types";
import AdminForm from "@/components/AdminForm";
import { ChevronRight, Landmark, Search, Trash2, UserPlus, Users } from "lucide-react";
import { Alert, Avatar, Badge, Button, Card, CardTitle, EmptyState, Input, PageHeader, PageShell } from "@/components/ui";
import { confirmDialog } from "@/components/feedback";

export default function AdminsPage() {
    const [admins, setAdmins] = useState<Admin[] | null>(null);
    const myId = useSessionUser()?.id ?? null;
    const [error, setError] = useState("");
    const [query, setQuery] = useState("");

    // Whole list, or a name search (GET /admin/search?name=)
    const load = useCallback((q = "") => {
        const request = q.trim() ? api.get<Admin[]>("/admin/search", { params: { name: q.trim() } }) : api.get<Admin[]>("/admin/getAllAdmin");
        request
            .then((res) => {
                setAdmins(res.data);
                setError("");
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not load admins.")));
    }, []);

    useEffect(() => {
        const t = setTimeout(() => load(query), query ? 300 : 0);
        return () => clearTimeout(t);
    }, [query, load]);

    async function remove(a: Admin) {
        if (!(await confirmDialog({ title: `Delete admin ${a.name}?`, message: "They will no longer be able to sign in. This cannot be undone.", confirmLabel: "Delete admin", danger: true }))) return;
        api.delete(`/admin/delete/${a.id}`)
            .then(() => load(query))
            .catch((err) => setError(apiErrorMessage(err, "Could not delete admin.")));
    }

    return (
        <PageShell>
            <PageHeader eyebrow="Administrator" icon={<Landmark />} title="Admins" subtitle="People who can manage the whole system." />
            <div className="grid lg:grid-cols-5 gap-6 items-start">
                <Card className="lg:col-span-3">
                    <CardTitle icon={<Users />} action={admins && <Badge>{admins.length}</Badge>}>All admins</CardTitle>
                    <label className="relative block mb-4">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search admins by name" className="pl-10" aria-label="Search admins by name" />
                    </label>
                    <Alert kind="error">{error}</Alert>
                    {admins === null && !error && <EmptyState loading>Loading admins…</EmptyState>}
                    {admins?.length === 0 && <EmptyState icon={<Search />}>No admin matches “{query}”.</EmptyState>}
                    <ul className="divide-y divide-slate-100 -my-2">
                        {admins?.map((a) => {
                            const photo = a.filename ? uploadUrl(a.filename) : null;
                            return (
                                <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                                    <Link href={a.id === myId ? "/admin/profile" : `/admin/admins/${a.id}`} className="group flex items-center gap-3 min-w-0 flex-1 rounded-lg -mx-2 px-2 py-1 hover:bg-slate-50 transition">
                                        <Avatar name={a.name} src={photo} size="w-11 h-11" />
                                        <div className="min-w-0">
                                            <p className="font-semibold text-slate-900 flex items-center gap-2">
                                                {a.name} {a.id === myId && <Badge tone="brand">You</Badge>}
                                            </p>
                                            <p className="text-sm text-slate-500 break-words">{a.email} · {a.phone_number}</p>
                                        </div>
                                        <ChevronRight className="ml-auto w-4 h-4 shrink-0 text-slate-300 group-hover:text-slate-500" />
                                    </Link>
                                    {a.id !== myId && <Button variant="danger" onClick={() => remove(a)}><Trash2 /> <span className="max-sm:sr-only">Delete</span></Button>}
                                </li>
                            );
                        })}
                    </ul>
                </Card>
                <Card className="lg:col-span-2">
                    <CardTitle icon={<UserPlus />}>Add admin</CardTitle>
                    <AdminForm
                        submitLabel="Create admin"
                        allowPhoto
                        onSubmit={(values, photo) => {
                            // multipart/form-data — the backend reads the photo from the "file" field
                            const data = new FormData();
                            Object.entries(values).forEach(([k, v]) => data.append(k, v));
                            if (photo) data.append("file", photo);
                            return api.post("/admin/createAdmin", data)
                                .then(() => { load(query); return `Admin ${values.name} created.`; })
                                .catch((err) => Promise.reject(apiErrorMessage(err, "Could not create admin.")));
                        }}
                    />
                </Card>
            </div>
        </PageShell>
    );
}
