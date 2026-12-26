import type { Metadata } from "next";
import TrackComplaint from "@/components/TrackComplaint";

export const metadata: Metadata = { title: "Track a complaint" };

export default async function TrackComplaintPage({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
    const { id } = await searchParams;
    return <TrackComplaint initialId={typeof id === "string" ? id.replace(/^#/, "") : ""} />;
}
