import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BriefcaseBusiness, CalendarDays, Hash, IdCard, Mail, Pencil, ShieldCheck } from "lucide-react";
import DeleteOfficerButton from "@/components/DeleteOfficerButton";
import { serverGet } from "@/lib/serverApi";
import { Avatar, Badge, ButtonLink, Card, PageShell, formatDay } from "@/components/ui";
import type { OfficerProfile } from "@/lib/types";

type Officer = { id: number; name: string; email: string; nid: string };

export default async function OfficerDetail({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    // GET /zone-officer/:id (sends the JWT from the `token` cookie)
    const officer = await serverGet<Officer>(`/zone-officer/${encodeURIComponent(id)}`);
    if (!officer) notFound();
    // Work details are optional: null when the officer hasn't added them
    const profile = await serverGet<OfficerProfile>(`/zone-officer/officer/${officer.id}/profile`);

    return (
        <PageShell width="max-w-2xl">
            <Link href="/ZoneOfficer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 mb-6">
                <ArrowLeft className="w-4 h-4" /> All officers
            </Link>

            <Card className="!p-0 overflow-hidden">
                <div className="h-24 bg-gradient-to-r from-brand-600 via-brand-500 to-amber-400" />
                <div className="px-6 sm:px-8 pb-8">
                    <div className="-mt-10">
                        <Avatar name={officer.name} size="w-20 h-20 text-2xl ring-4" />
                    </div>
                    <h1 className="mt-4 text-2xl font-extrabold">{officer.name}</h1>
                    <div className="mt-1"><Badge tone="brand">Zone officer</Badge></div>

                    <dl className="mt-8 divide-y divide-slate-100">
                        <DetailRow icon={<Hash />} label="Officer ID" value={`#${officer.id}`} />
                        <DetailRow icon={<Mail />} label="Email" value={officer.email} />
                        <DetailRow icon={<IdCard />} label="NID" value={officer.nid} />
                        {profile && (
                            <>
                                <DetailRow icon={<BriefcaseBusiness />} label="Department" value={profile.department ?? "—"} />
                                <DetailRow icon={<ShieldCheck />} label="Experience" value={profile.experienceYears != null ? `${profile.experienceYears} years` : "—"} />
                                <DetailRow icon={<CalendarDays />} label="Joined" value={profile.joinDate ? formatDay(profile.joinDate) : "—"} />
                            </>
                        )}
                    </dl>

                    <div className="mt-8 grid grid-cols-2 gap-3">
                        <ButtonLink href={`/ZoneOfficer/EditOfficer?id=${officer.id}`}>
                            <Pencil /> Edit
                        </ButtonLink>
                        <DeleteOfficerButton id={id} />
                    </div>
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
            <dd className="text-sm font-semibold text-slate-800 truncate">{value}</dd>
        </div>
    );
}
