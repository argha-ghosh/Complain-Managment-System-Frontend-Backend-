// Server-side helper for the public landing/about numbers (GET /citizen/stats)

const API_URL = process.env.NEXT_PUBLIC_API_ENDPOINT || "http://localhost:3000";

export type PublicStats = {
    total: number;
    pending: number;
    inProgress: number;
    resolved: number;
    areas: number;
    averageRating: number | null;
};

/** Returns null when the backend can't be reached, so pages still render. */
export async function getPublicStats(): Promise<PublicStats | null> {
    try {
        const res = await fetch(`${API_URL}/citizen/stats`, { cache: "no-store" });
        return res.ok ? ((await res.json()) as PublicStats) : null;
    } catch {
        return null;
    }
}
