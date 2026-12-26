import type { Metadata } from "next";
import { ClipboardList } from "lucide-react";
import CitizenComplaintsManager from "@/components/CitizenComplaintsManager";
import { PageHeader, PageShell } from "@/components/ui";

export const metadata: Metadata = { title: "Citizen complaints" };

export default function ZoneOfficerCitizenComplaintsPage() {
    return (
        <PageShell>
            <PageHeader
                eyebrow="Zone officer"
                icon={<ClipboardList />}
                title="Citizen complaints"
                subtitle="Problems reported by citizens — update their status and assign field engineers."
            />
            <CitizenComplaintsManager />
        </PageShell>
    );
}
