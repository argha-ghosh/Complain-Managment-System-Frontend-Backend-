import type { Metadata } from "next";
import { Waves } from "lucide-react";
import { PageHeader, PageShell } from "@/components/ui";
import WaterlogView from "@/components/WaterlogView";

export const metadata: Metadata = {
    title: "Waterlogging map",
    description: "Live map of flooded roads in Dhaka, marked by people standing there, and the places that flood most often.",
};

export default function FloodingPage() {
    return (
        <PageShell width="max-w-7xl">
            <PageHeader
                eyebrow="Live · Open to everyone"
                icon={<Waves />}
                title="Where is the water right now?"
                subtitle="Flooded roads marked by people on the spot. Each mark fades after 3 hours unless someone says the water is still there."
            />
            <WaterlogView />
        </PageShell>
    );
}
