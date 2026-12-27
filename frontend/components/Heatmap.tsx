"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as LeafletMap, Layer } from "leaflet";
import { DHAKA } from "@/components/maps";

export type HeatPoint = { lat: number; lng: number; weight: number };

/** One hue, light → dark: more reports in a spot = deeper red-orange. */
export const HEAT_GRADIENT: Record<number, string> = {
    0.15: "#fde3cf",
    0.35: "#f9b98c",
    0.55: "#f28a4f",
    0.75: "#d9541e",
    1: "#9a2a0b",
};

const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Where reports cluster. Leaflet loads only in the browser. */
export default function Heatmap({ points, height = "h-[26rem]" }: { points: HeatPoint[]; height?: string }) {
    const box = useRef<HTMLDivElement>(null);
    const map = useRef<LeafletMap | null>(null);
    const layer = useRef<Layer | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const L = (await import("leaflet")).default;
            const { HeatLayer } = await import("leaflet.heat");
            if (cancelled || !box.current) return;
            if (!map.current) {
                map.current = L.map(box.current, { center: [DHAKA.lat, DHAKA.lng], zoom: 12, scrollWheelZoom: false });
                L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map.current);
            }
            layer.current?.remove();
            const latlngs = points.map((p) => [p.lat, p.lng, p.weight] as [number, number, number]);
            const heat = new HeatLayer(latlngs, { radius: 22, blur: 18, max: 1.5, minOpacity: 0.25, maxZoom: 12, gradient: HEAT_GRADIENT }) as unknown as Layer;
            layer.current = heat.addTo(map.current);
            if (points.length > 1) map.current.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [30, 30], maxZoom: 15 });
            else if (points.length === 1) map.current.setView([points[0].lat, points[0].lng], 15);
        })();
        return () => {
            cancelled = true;
        };
    }, [points]);

    useEffect(
        () => () => {
            map.current?.remove();
            map.current = null;
        },
        [],
    );

    return <div ref={box} className={`${height} w-full rounded-xl overflow-hidden ring-1 ring-slate-200 isolate`} role="img" aria-label={`Heatmap of ${points.length} pinned reports`} />;
}
