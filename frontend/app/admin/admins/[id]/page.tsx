"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Building2, Hash, Mail, MapPin, Phone, UserRound } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import type { Admin } from "@/lib/types";
import { DetailList, DetailRow, ProfileHero, useAuthedImage } from "@/components/profileKit";
import { Alert, Card, CardTitle, EmptyState, PageShell } from "@/components/ui";

// Read-only view of another admin (GET /admin/getAdminby/:id)
export default function AdminDetailPage() {
    const { id } = useParams<{ id: string }>();
    const [admin, setAdmin] = useState<Admin | null | undefined>(undefined);
    const [error, setError] = useState("");
    const { url: photo } = useAuthedImage(admin?.filename ? `/admin/getimage/${encodeURIComponent(admin.filename)}` : null);

    useEffect(() => {
        api.get<Admin | null>(`/admin/getAdminby/${encodeURIComponent(id)}`)
            .then((res) => setAdmin(res.data || null))
            .catch((err) => setError(apiErrorMessage(err, "Could not load this admin.")));
    }, [id]);

    return (
        <PageShell width="max-w-3xl">
            <Link href="/admin/admins" className="tap inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 mb-6">
                <ArrowLeft className="w-4 h-4" /> All admins
            </Link>
            <Alert kind="error">{error}</Alert>
            {admin === undefined && !error && <EmptyState loading>Loading…</EmptyState>}
            {admin === null && <EmptyState icon={<UserRound />}>This admin doesn&apos;t exist (it may have been deleted).</EmptyState>}
            {admin && (
                <div className="space-y-6">
                    <ProfileHero name={admin.name} role="Admin" photo={photo} meta={<span className="capitalize">{admin.gender}</span>} />
                    <Card>
                        <CardTitle icon={<UserRound />}>Details</CardTitle>
                        <DetailList>
                            <DetailRow icon={<Hash />} label="Admin ID" value={`#${admin.id}`} />
                            <DetailRow icon={<Mail />} label="Email" value={<a href={`mailto:${admin.email}`} className="hover:underline">{admin.email}</a>} />
                            <DetailRow icon={<Phone />} label="Phone" value={admin.phone_number} />
                            <DetailRow icon={<Building2 />} label="Department" value={admin.profile?.department} />
                            <DetailRow icon={<MapPin />} label="Office address" value={admin.profile?.address} />
                        </DetailList>
                    </Card>
                </div>
            )}
        </PageShell>
    );
}
