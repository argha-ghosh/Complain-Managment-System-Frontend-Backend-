import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, IdCard, Mail, UserPlus, Users } from "lucide-react";
import { serverGet } from "@/lib/serverApi";
import { Alert, Avatar, Card, EmptyState, PageHeader, PageShell } from "@/components/ui";

export const metadata: Metadata = { title: "Zone officers" };

type Officer = { id: number; name: string; email: string; nid: string };

export default async function AllOfficers() {
    // GET /zone-officer/all (sends the JWT from the `token` cookie)
    const officers = await serverGet<Officer[]>("/zone-officer/all");

    return (
        <PageShell width="max-w-5xl">
            <PageHeader
                eyebrow="Zone officer"
                icon={<Users />}
                title="Officer directory"
                subtitle={officers ? `${officers.length} zone officer${officers.length === 1 ? "" : "s"} registered` : "Everyone working in the zones"}
            />

            {officers === null && <Alert kind="error">Couldn&apos;t load zone officers. Please try again later.</Alert>}

            {officers && officers.length === 0 && (
                <Card>
                    <EmptyState icon={<UserPlus />}>No zone officers yet.</EmptyState>
                </Card>
            )}

            {officers && officers.length > 0 && (
                <ul className="grid sm:grid-cols-2 gap-4">
                    {officers.map((officer) => (
                        <li key={officer.id}>
                            <Link
                                href={`/ZoneOfficer/${officer.id}`}
                                className="group flex items-center gap-4 rounded-2xl bg-surface ring-1 ring-slate-200 shadow-soft p-5 transition hover:-translate-y-0.5 hover:ring-brand-300 hover:shadow-lift"
                            >
                                <Avatar name={officer.name} size="w-12 h-12" />
                                <div className="flex-1 min-w-0">
                                    <p className="font-bold text-slate-900 truncate">{officer.name}</p>
                                    <p className="flex items-center gap-1.5 text-sm text-slate-500 truncate">
                                        <Mail className="w-3.5 h-3.5 shrink-0" /> {officer.email}
                                    </p>
                                    <p className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                                        <IdCard className="w-3.5 h-3.5 shrink-0" /> NID {officer.nid} · #{officer.id}
                                    </p>
                                </div>
                                <ChevronRight className="w-5 h-5 text-slate-300 transition group-hover:text-brand-600 group-hover:translate-x-0.5" />
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </PageShell>
    );
}
