import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";
import AnalyticsView from "@/components/AnalyticsView";
import { PageHeader, PageShell } from "@/components/ui";

export const metadata: Metadata = { title: "Analytics" };

export default function OfficerAnalyticsPage() {
    return (
        <PageShell>
            <PageHeader eyebrow="Zone officer" icon={<BarChart3 />} title="Analytics" subtitle="How many problems come in, where, and how fast they get fixed." />
            <AnalyticsView complaintsHref="/ZoneOfficer/CitizenComplaints" />
        </PageShell>
    );
}
