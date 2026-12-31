"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { LayerGroup, Map as LeafletMap, Marker } from "leaflet";
import { DHAKA, type LatLng } from "@/components/maps";
import { DEPTH_INFO, RISK_INFO, dhakaWhen, timeAgo, type AreaRisk, type Hotspot, type MapMode, type WaterSpot } from "@/lib/waterlog";

const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

type Props = {
    mode: MapMode;
    spots: WaterSpot[];
    hotspots: Hotspot[];
    risks: AreaRisk[];
    /** When set, tapping the map places this pin (reporting a spot) */
    picking: boolean;
    pick: LatLng | null;
    onPick: (p: LatLng) => void;
    selected: number | null;
    onSelect: (id: number) => void;
    /** Pan here when it changes */
    focus?: LatLng | null;
};

function line(parent: HTMLElement, cls: string, text: string) {
    const p = document.createElement("p");
    p.className = cls;
    p.textContent = text;
    parent.append(p);
}

/** Live flooded spots (dots), areas at risk (shaded circles) or repeat-flooding hotspots (rings sized by flooded days). */
export default function WaterlogMap({ mode, spots, hotspots, risks, picking, pick, onPick, selected, onSelect, focus }: Props) {
    const box = useRef<HTMLDivElement>(null);
    const map = useRef<LeafletMap | null>(null);
    const layer = useRef<LayerGroup | null>(null);
    const pickMarker = useRef<Marker | null>(null);
    const L = useRef<typeof import("leaflet") | null>(null);
    const handlers = useRef({ onPick, onSelect, picking });
    const fitted = useRef<string>("");

    useEffect(() => {
        handlers.current = { onPick, onSelect, picking };
    }, [onPick, onSelect, picking]);

    // Create the map once
    useEffect(() => {
        let cancelled = false;
        import("leaflet").then(({ default: leaflet }) => {
            if (cancelled || !box.current || map.current) return;
            L.current = leaflet;
            const m = leaflet.map(box.current, { center: [DHAKA.lat, DHAKA.lng], zoom: 12, scrollWheelZoom: false });
            leaflet.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
            layer.current = leaflet.layerGroup().addTo(m);
            m.on("click", (e) => {
                if (handlers.current.picking) handlers.current.onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
            });
            map.current = m;
            setTimeout(() => m.invalidateSize(), 50);
            draw();
            drawPick();
        });
        return () => {
            cancelled = true;
            map.current?.remove();
            map.current = null;
            layer.current = null;
            pickMarker.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function draw() {
        const leaflet = L.current;
        const m = map.current;
        const group = layer.current;
        if (!leaflet || !m || !group) return;
        group.clearLayers();
        const now = Date.now();
        const points: [number, number][] = [];

        if (mode === "live") {
            // Shallow first so the deepest spots sit on top
            const ordered = [...spots].sort((a, b) => DEPTH_INFO[a.depth].rank - DEPTH_INFO[b.depth].rank || (a.id === selected ? 1 : 0) - (b.id === selected ? 1 : 0));
            for (const s of ordered) {
                const info = DEPTH_INFO[s.depth];
                const isSel = s.id === selected;
                // Soft halo shows the spot's reach; the dot is the spot
                leaflet.circle([s.latitude, s.longitude], { radius: 60, stroke: false, fillColor: info.color, fillOpacity: 0.18, interactive: false }).addTo(group);
                const dot = leaflet.circleMarker([s.latitude, s.longitude], {
                    radius: isSel ? 12 : 9 + info.rank,
                    color: "#ffffff",
                    weight: isSel ? 3 : 2,
                    fillColor: info.color,
                    fillOpacity: 1,
                });
                const el = document.createElement("div");
                el.className = "min-w-40";
                line(el, "text-[11px] font-semibold uppercase tracking-wide text-slate-400", "Waterlogged");
                line(el, "font-bold text-slate-900", `${info.label}${s.area ? ` · ${s.area}` : ""}`);
                line(el, "text-xs text-slate-600", info.meaning);
                line(el, "text-xs text-slate-500 mt-1", `Updated ${timeAgo(s.updatedAt, now)} · ${s.stillCount} ${s.stillCount === 1 ? "report" : "reports"}`);
                dot.bindPopup(el);
                dot.on("click", () => handlers.current.onSelect(s.id));
                dot.addTo(group);
                points.push([s.latitude, s.longitude]);
            }
        } else if (mode === "forecast") {
            // Likely areas last, so they sit on top
            for (const r of [...risks].reverse()) {
                const { color, label } = RISK_INFO[r.level];
                // The shaded circle is the area; the dot keeps it visible when zoomed out
                const zone = leaflet.circle([r.latitude, r.longitude], { radius: 500, color, weight: 1.5, fillColor: color, fillOpacity: 0.18 });
                const dot = leaflet.circleMarker([r.latitude, r.longitude], { radius: r.level === "likely" ? 10 : 8, color: "#ffffff", weight: 2, fillColor: color, fillOpacity: 1 });
                const el = document.createElement("div");
                el.className = "min-w-40";
                line(el, "text-[11px] font-semibold uppercase tracking-wide text-slate-400", "Next 24 hours");
                line(el, "font-bold text-slate-900", `${label}${r.area ? ` · ${r.area}` : ""}`);
                line(el, "text-xs text-slate-600", `${Math.round(r.rainMm)} mm of rain in 3 hours, ${dhakaWhen(r.rainAt, now)}`);
                line(el, "text-xs text-slate-500 mt-1", `Flooded on ${r.floodedDays} ${r.floodedDays === 1 ? "day" : "days"} in the past year`);
                for (const shape of [zone, dot]) shape.bindPopup(el).addTo(group);
                points.push([r.latitude, r.longitude]);
            }
        } else {
            const maxDays = Math.max(1, ...hotspots.map((h) => h.floodedDays));
            for (const h of hotspots) {
                const info = DEPTH_INFO[h.worstDepth];
                const ring = leaflet.circleMarker([h.latitude, h.longitude], {
                    radius: 8 + (h.floodedDays / maxDays) * 18,
                    color: info.color,
                    weight: 2,
                    fillColor: info.color,
                    fillOpacity: 0.35,
                });
                const el = document.createElement("div");
                el.className = "min-w-40";
                line(el, "text-[11px] font-semibold uppercase tracking-wide text-slate-400", "Floods often");
                line(el, "font-bold text-slate-900", h.area ?? "Unnamed spot");
                line(el, "text-xs text-slate-600", `Flooded on ${h.floodedDays} ${h.floodedDays === 1 ? "day" : "days"} · worst ${info.label.toLowerCase()}`);
                line(el, "text-xs text-slate-500 mt-1", `Last ${timeAgo(h.lastFlooded, now)}`);
                ring.bindPopup(el);
                ring.addTo(group);
                points.push([h.latitude, h.longitude]);
            }
        }

        // Fit once per mode, so live refreshes don't move the map under the user
        if (fitted.current !== mode && points.length) {
            fitted.current = mode;
            if (points.length === 1) m.setView(points[0], mode === "forecast" ? 14 : 15);
            else m.fitBounds(leaflet.latLngBounds(points), { padding: [40, 40], maxZoom: 15 });
        }
    }

    function drawPick() {
        const leaflet = L.current;
        const m = map.current;
        if (!leaflet || !m) return;
        if (!pick) {
            pickMarker.current?.remove();
            pickMarker.current = null;
            return;
        }
        if (!pickMarker.current) {
            pickMarker.current = leaflet
                .marker([pick.lat, pick.lng], {
                    draggable: true,
                    title: "Flooded spot (drag to adjust)",
                    icon: leaflet.divIcon({ className: "", html: `<div class="map-pin" style="--pin:#2563eb"></div>`, iconSize: [26, 26], iconAnchor: [13, 26] }),
                })
                .addTo(m);
            pickMarker.current.on("dragend", () => {
                const p = pickMarker.current!.getLatLng();
                handlers.current.onPick({ lat: p.lat, lng: p.lng });
            });
            if (m.getZoom() < 15) m.setView([pick.lat, pick.lng], 16);
        } else {
            pickMarker.current.setLatLng([pick.lat, pick.lng]);
        }
    }

     
    useEffect(draw, [mode, spots, hotspots, risks, selected]);
     
    useEffect(drawPick, [pick]);

    useEffect(() => {
        if (focus && map.current) map.current.setView([focus.lat, focus.lng], Math.max(map.current.getZoom(), 16));
    }, [focus]);

    return (
        // The cursor class sits on the wrapper: Leaflet adds its own classes to the map box, and React must never rewrite them
        <div className={`relative ${picking ? "[&_.leaflet-container]:cursor-crosshair" : ""}`}>
            <div
                ref={box}
                className="h-[26rem] sm:h-[32rem] w-full rounded-xl ring-1 ring-slate-200 overflow-hidden z-0"
                role="application"
                aria-label={picking ? "Map: tap the flooded spot" : mode === "forecast" ? "Map of areas at risk of flooding" : "Map of waterlogged spots"}
            />
            {picking && !pick && (
                <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center z-[500]">
                    <span className="rounded-full bg-surface/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-soft ring-1 ring-slate-200">Tap the map where the water is</span>
                </div>
            )}
        </div>
    );
}
