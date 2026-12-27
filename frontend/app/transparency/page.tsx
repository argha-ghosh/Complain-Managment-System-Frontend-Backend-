import type { Metadata } from "next";
import { Scale } from "lucide-react";
import { PageHeader, PageShell, Alert } from "@/components/ui";
import TransparencyView from "@/components/TransparencyView";
import type { Transparency } from "@/lib/types";
import { getT } from "@/lib/i18n.server";

export const metadata: Metadata = {
    title: "Transparency",
    description: "How fast Dhaka's road and drainage complaints get fixed, zone by zone. Public numbers, no personal data.",
};

const API_URL = process.env.NEXT_PUBLIC_API_ENDPOINT || "http://localhost:3000";

async function load(): Promise<Transparency | null> {
    try {
        const res = await fetch(`${API_URL}/citizen/transparency`, { next: { revalidate: 60 } });
        return res.ok ? ((await res.json()) as Transparency) : null;
    } catch {
        return null;
    }
}

export default async function TransparencyPage() {
    const [data, t] = await Promise.all([load(), getT()]);
    return (
        <PageShell width="max-w-6xl">
            <PageHeader
                eyebrow={t("Public")}
                icon={<Scale />}
                title={t("How well are problems getting fixed?")}
                subtitle={t("Live numbers from every report, zone by zone. Anyone can see them; no names or contact details are shown.")}
            />
            {data ? <TransparencyView data={data} /> : <Alert kind="error">The numbers can&apos;t be loaded right now. Please try again in a minute.</Alert>}
        </PageShell>
    );
}
