import type { Metadata } from "next";
import { Waves } from "lucide-react";
import { PageHeader, PageShell } from "@/components/ui";
import WaterlogView from "@/components/WaterlogView";

export const metadata: Metadata = {
    title: "Waterlogging map",
    description: "Live map of flooded roads in Dhaka, marked by people standing there, areas likely to flood in the next 24 hours, and the places that flood most often.",
};

export default async function FloodingPage({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
    // Flood warnings link straight to the forecast
    const { view } = await searchParams;
    return (
        <PageShell width="max-w-7xl">
            <PageHeader
                eyebrow="Live · Open to everyone"
                icon={<Waves />}
                title="Where is the water right now?"
                subtitle="Flooded roads marked by people on the spot. Each mark fades after 3 hours unless someone says the water is still there."
            />
            <WaterlogView initialMode={view === "forecast" ? "forecast" : "live"} />
        </PageShell>
    );
}
