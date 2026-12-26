"use client";

import { useCallback, useEffect, useState } from "react";
import api, { apiErrorMessage, uploadUrl } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import type { Admin } from "@/lib/types";
import AdminForm from "@/components/AdminForm";
import { Landmark, Trash2, UserPlus, Users } from "lucide-react";
import { Alert, Avatar, Badge, Button, Card, CardTitle, EmptyState, PageHeader, PageShell } from "@/components/ui";

export default function AdminsPage() {
    const [admins, setAdmins] = useState<Admin[] | null>(null);
    const myId = useSessionUser()?.id ?? null;
    const [error, setError] = useState("");

    const load = useCallback(() => {
        api.get<Admin[]>("/admin/getAllAdmin")
            .then((res) => setAdmins(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load admins.")));
    }, []);

    useEffect(load, [load]);

    function remove(a: Admin) {
        if (!confirm(`Delete admin ${a.name}?`)) return;
        api.delete(`/admin/delete/${a.id}`)
            .then(load)
            .catch((err) => setError(apiErrorMessage(err, "Could not delete admin.")));
    }

    return (
        <PageShell>
            <PageHeader eyebrow="Administrator" icon={<Landmark />} title="Admins" subtitle="People who can manage the whole system." />
            <div className="grid lg:grid-cols-5 gap-6 items-start">
                <Card className="lg:col-span-3">
                    <CardTitle icon={<Users />} action={admins && <Badge>{admins.length}</Badge>}>All admins</CardTitle>
                    <Alert kind="error">{error}</Alert>
                    {admins === null && !error && <EmptyState loading>Loading admins…</EmptyState>}
                    <ul className="divide-y divide-slate-100 -my-2">
                        {admins?.map((a) => {
                            const photo = a.filename ? uploadUrl(a.filename) : null;
                            return (
                                <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <Avatar name={a.name} src={photo} size="w-11 h-11" />
                                        <div className="min-w-0">
                                            <p className="font-semibold text-slate-900 flex items-center gap-2">
                                                {a.name} {a.id === myId && <Badge tone="brand">You</Badge>}
                                            </p>
                                            <p className="text-sm text-slate-500 truncate">{a.email} · {a.phone_number}</p>
                                        </div>
                                    </div>
                                    {a.id !== myId && <Button variant="danger" onClick={() => remove(a)}><Trash2 /> Delete</Button>}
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
                                .then(() => { load(); return `Admin ${values.name} created.`; })
                                .catch((err) => Promise.reject(apiErrorMessage(err, "Could not create admin.")));
                        }}
                    />
                </Card>
            </div>
        </PageShell>
    );
}
