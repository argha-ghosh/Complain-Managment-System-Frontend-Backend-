import type { Metadata } from "next";
import { Map as MapIcon } from "lucide-react";
import { PageHeader, PageShell } from "@/components/ui";
import ProblemMap from "@/components/ProblemMap";

export const metadata: Metadata = {
    title: "Problem map",
    description: "Every pinned road and drainage problem in Dhaka, coloured by its repair status.",
};

export default function ProblemMapPage() {
    return (
        <PageShell width="max-w-7xl">
            <PageHeader eyebrow="Open to everyone" icon={<MapIcon />} title="Problem map" subtitle="Reported road and drainage problems across Dhaka, coloured by repair status." />
            <ProblemMap />
        </PageShell>
    );
}
