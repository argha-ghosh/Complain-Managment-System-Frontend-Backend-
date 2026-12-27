export type Depth = "ankle" | "knee" | "waist";

export type WaterSpot = {
    id: number;
    latitude: number;
    longitude: number;
    depth: Depth;
    area: string | null;
    createdAt: string;
    updatedAt: string;
    expiresAt: string;
    stillCount: number;
    goneCount: number;
};

export type Hotspot = {
    latitude: number;
    longitude: number;
    reports: number;
    floodedDays: number;
    worstDepth: Depth;
    area: string | null;
    lastFlooded: string;
};

/** Deeper water = darker blue (one hue, light to dark). */
export const DEPTH_INFO: Record<Depth, { label: string; short: string; meaning: string; color: string; rank: number }> = {
    ankle: { label: "Ankle-deep", short: "Ankle", meaning: "Walkable, slow traffic", color: "#60a5fa", rank: 1 },
    knee: { label: "Knee-deep", short: "Knee", meaning: "Cars stall, rickshaws only", color: "#2563eb", rank: 2 },
    waist: { label: "Waist-deep", short: "Waist", meaning: "Road closed, avoid", color: "#1e3a8a", rank: 3 },
};

export const DEPTHS: Depth[] = ["ankle", "knee", "waist"];

/** "5 min ago", "2 h ago", "3 days ago" */
export function timeAgo(iso: string, now = Date.now()): string {
    const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} h ago`;
    const days = Math.round(hours / 24);
    return `${days} ${days === 1 ? "day" : "days"} ago`;
}
