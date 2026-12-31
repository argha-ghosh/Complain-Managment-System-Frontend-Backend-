import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BriefcaseBusiness, CalendarDays, Hash, IdCard, Mail, Pencil, ShieldCheck } from "lucide-react";
import DeleteOfficerButton from "@/components/DeleteOfficerButton";
import { serverGet } from "@/lib/serverApi";
import { Avatar, Badge, ButtonLink, Card, PageShell, formatDay } from "@/components/ui";
import type { OfficerProfile } from "@/lib/types";

type Officer = { id: number; name: string; email: string; nid?: string };

export default async function OfficerDetail({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    // GET /zone-officer/:id (sends the JWT from the `token` cookie)
    const officer = await serverGet<Officer>(`/zone-officer/${encodeURIComponent(id)}`);
    if (!officer) notFound();
    // Officers can only change their own account, and only they see their NID here
    const me = await serverGet<Officer>("/auth/me");
    const isMe = me?.id === officer.id;
    // Work details are optional: null when the officer hasn't added them
    const profile = await serverGet<OfficerProfile>(`/zone-officer/officer/${officer.id}/profile`);

    return (
        <PageShell width="max-w-2xl">
            <Link href="/ZoneOfficer" className="tap inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 mb-6">
                <ArrowLeft className="w-4 h-4" /> All officers
            </Link>

            <Card className="!p-0 overflow-hidden">
                <div className="px-6 sm:px-8 py-7">
                    <Avatar name={officer.name} size="w-16 h-16 text-xl" />
                    <h1 className="mt-4 font-display text-3xl font-bold">{officer.name}</h1>
                    <div className="mt-1"><Badge tone="brand">Zone officer</Badge></div>

                    <dl className="mt-8 divide-y divide-slate-100">
                        <DetailRow icon={<Hash />} label="Officer ID" value={`#${officer.id}`} />
                        <DetailRow icon={<Mail />} label="Email" value={officer.email} />
                        {isMe && <DetailRow icon={<IdCard />} label="NID" value={officer.nid} />}
                        {profile && (
                            <>
                                <DetailRow icon={<BriefcaseBusiness />} label="Department" value={profile.department ?? "—"} />
                                <DetailRow icon={<ShieldCheck />} label="Experience" value={profile.experienceYears != null ? `${profile.experienceYears} years` : "—"} />
                                <DetailRow icon={<CalendarDays />} label="Joined" value={profile.joinDate ? formatDay(profile.joinDate) : "—"} />
                            </>
                        )}
                    </dl>

                    {isMe && (
                        <div className="mt-8 grid grid-cols-2 gap-3">
                            <ButtonLink href="/ZoneOfficer/EditOfficer">
                                <Pencil /> Edit
                            </ButtonLink>
                            <DeleteOfficerButton id={String(officer.id)} />
                        </div>
                    )}
                </div>
            </Card>
        </PageShell>
    );
}

function DetailRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-4 py-3.5">
            <dt className="flex items-center gap-2 text-sm text-slate-500 [&>svg]:w-4 [&>svg]:h-4">
                {icon}
                {label}
            </dt>
            <dd className="text-sm font-semibold text-slate-800 min-w-0 break-words text-right">{value}</dd>
        </div>
    );
}
