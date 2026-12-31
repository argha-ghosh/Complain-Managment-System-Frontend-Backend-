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

/** What the waterlogging map shows */
export type MapMode = "live" | "forecast" | "hotspots";

export type RiskLevel = "likely" | "possible";

/** An area that flooded before and may flood in the next 24 hours */
export type AreaRisk = {
    latitude: number;
    longitude: number;
    area: string | null;
    level: RiskLevel;
    floodedDays: number;
    worstDepth: Depth;
    lastFlooded: string;
    /** Forecast rain in the wettest 3 hours, and when they start */
    rainMm: number;
    rainAt: string;
    chance: number | null;
    /** Rain in 3 hours that usually floods this area */
    triggerMm: number;
    /** The trigger comes from this area's own floods, not a default */
    learned: boolean;
};

export type FloodOutlook = {
    available: boolean;
    updatedAt: string | null;
    rain: { totalMm: number; peakMm: number; peakAt: string; chance: number | null } | null;
    checked: number;
    areas: AreaRisk[];
};

/** Warm colours, so a forecast is never mistaken for water that is there now (blue). */
export const RISK_INFO: Record<RiskLevel, { label: string; color: string }> = {
    likely: { label: "Likely to flood", color: "#dc2626" },
    possible: { label: "May flood", color: "#f59e0b" },
};

/** "around 4 pm today", always in Dhaka time */
export function dhakaWhen(iso: string, now = Date.now()): string {
    const at = new Date(iso);
    if (at.getTime() <= now) return "now";
    const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
    const clock = at.toLocaleTimeString("en-US", { timeZone: "Asia/Dhaka", hour: "numeric", hour12: true }).toLowerCase();
    return `around ${clock} ${day(at) === day(new Date(now)) ? "today" : "tomorrow"}`;
}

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
