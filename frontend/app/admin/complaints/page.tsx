import type { Metadata } from "next";
import { ClipboardList } from "lucide-react";
import CitizenComplaintsManager from "@/components/CitizenComplaintsManager";
import { PageHeader, PageShell } from "@/components/ui";

export const metadata: Metadata = { title: "Citizen complaints" };

export default function AdminComplaintsPage() {
    return (
        <PageShell>
            <PageHeader eyebrow="Administrator" icon={<ClipboardList />} title="Citizen complaints" subtitle="Change status and assign field engineers." />
            <CitizenComplaintsManager />
        </PageShell>
    );
}
