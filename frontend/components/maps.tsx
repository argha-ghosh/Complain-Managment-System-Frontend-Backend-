"use client";

// OpenStreetMap maps through Leaflet (no API key). Leaflet touches `window`,
// so it is imported inside effects and never runs during the server render.

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker, LayerGroup } from "leaflet";
import { Crosshair, Loader2, MapPinOff } from "lucide-react";

export type LatLng = { lat: number; lng: number };

export const DHAKA: LatLng = { lat: 23.8103, lng: 90.4125 };

export const STATUS_COLOR: Record<string, string> = {
    Pending: "#f59e0b",
    "In Progress": "#6366f1",
    Resolved: "#019c87",
    Rejected: "#ef4444",
};

const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

async function loadLeaflet() {
    return (await import("leaflet")).default;
}

function pinIcon(L: typeof import("leaflet"), color: string) {
    return L.divIcon({
        className: "",
        html: `<div class="map-pin" style="--pin:${color}"></div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 26],
        popupAnchor: [0, -24],
    });
}

/* ── Picker: click, drag or use GPS to place one pin ─────────────────── */

export function LocationPicker({ value, onChange, height = "h-72", center }: { value: LatLng | null; onChange: (v: LatLng | null) => void; height?: string; center?: LatLng }) {
    const box = useRef<HTMLDivElement>(null);
    const map = useRef<LeafletMap | null>(null);
    const marker = useRef<Marker | null>(null);
    const onChangeRef = useRef(onChange);
    const [locating, setLocating] = useState(false);
    const [geoError, setGeoError] = useState("");

    useEffect(() => {
        onChangeRef.current = onChange;
    }, [onChange]);

    // Create the map once
    useEffect(() => {
        let cancelled = false;
        loadLeaflet().then((L) => {
            if (cancelled || !box.current || map.current) return;
            const m = L.map(box.current, { center: [DHAKA.lat, DHAKA.lng], zoom: 12, scrollWheelZoom: false });
            L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
            m.on("click", (e) => onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
            map.current = m;
            // Containers that were hidden or resized while loading need a nudge
            setTimeout(() => m.invalidateSize(), 50);
        });
        return () => {
            cancelled = true;
            map.current?.remove();
            map.current = null;
            marker.current = null;
        };
    }, []);

    // Without a pin yet, follow the chosen city (e.g. jump to Chattogram)
    useEffect(() => {
        if (!center || value) return;
        const timer = setTimeout(() => map.current?.setView([center.lat, center.lng], 12), 0);
        return () => clearTimeout(timer);
        // Only when the city changes, not on every pin move
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [center?.lat, center?.lng]);

    // Keep the marker in step with `value`
    useEffect(() => {
        let cancelled = false;
        loadLeaflet().then((L) => {
            const m = map.current;
            if (cancelled || !m) return;
            if (!value) {
                marker.current?.remove();
                marker.current = null;
                return;
            }
            if (!marker.current) {
                marker.current = L.marker([value.lat, value.lng], { draggable: true, icon: pinIcon(L, "#019c87"), keyboard: true, title: "Problem location (drag to adjust)" }).addTo(m);
                marker.current.on("dragend", () => {
                    const p = marker.current!.getLatLng();
                    onChangeRef.current({ lat: p.lat, lng: p.lng });
                });
                if (m.getZoom() < 15) m.setView([value.lat, value.lng], 16);
            } else {
                marker.current.setLatLng([value.lat, value.lng]);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [value]);

    function useMyLocation() {
        setGeoError("");
        if (!("geolocation" in navigator)) {
            setGeoError("Your browser can't share its location. Tap the map instead.");
            return;
        }
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setLocating(false);
                const v = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                onChange(v);
                map.current?.setView([v.lat, v.lng], 17);
            },
            (err) => {
                setLocating(false);
                setGeoError(err.code === err.PERMISSION_DENIED ? "Location access was blocked. Tap the map to place the pin instead." : "Couldn't find your location. Tap the map instead.");
            },
            { enableHighAccuracy: true, timeout: 10000 },
        );
    }

    return (
        <div className="space-y-3">
            <div className="relative">
                <div ref={box} className={`${height} w-full rounded-xl ring-1 ring-slate-200 overflow-hidden z-0`} role="application" aria-label="Map: click to place the problem's location" />
                {!value && (
                    <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center z-[500]">
                        <span className="rounded-full bg-surface/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-soft ring-1 ring-slate-200">Tap the map where the problem is</span>
                    </div>
                )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={useMyLocation} disabled={locating} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-semibold text-brand-700 bg-brand-50 ring-1 ring-brand-200 hover:bg-brand-100 disabled:opacity-60">
                    {locating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crosshair className="w-4 h-4" />} Use my location
                </button>
                {value && (
                    <>
                        <span className="text-xs text-slate-500 tabular-nums">{value.lat.toFixed(5)}, {value.lng.toFixed(5)}</span>
                        <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1 h-9 px-3 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100">
                            <MapPinOff className="w-4 h-4" /> Remove pin
                        </button>
                    </>
                )}
            </div>
            {geoError && <p className="text-xs text-amber-700">{geoError}</p>}
        </div>
    );
}

/* ── Read-only map of many complaints ────────────────────────────────── */

export type MapPoint = { id: number; lat: number; lng: number; status: string; title: string; subtitle?: string; href?: string };

export function ComplaintsMap({ points, height = "h-[28rem]", onSelect, selected }: { points: MapPoint[]; height?: string; onSelect?: (id: number) => void; selected?: number | null }) {
    const box = useRef<HTMLDivElement>(null);
    const map = useRef<LeafletMap | null>(null);
    const layer = useRef<LayerGroup | null>(null);
    const markers = useRef(new Map<number, Marker>());
    const onSelectRef = useRef(onSelect);
    const fitted = useRef(false);

    useEffect(() => {
        onSelectRef.current = onSelect;
    }, [onSelect]);

    useEffect(() => {
        let cancelled = false;
        const markerMap = markers.current;
        loadLeaflet().then((L) => {
            if (cancelled || !box.current || map.current) return;
            const m = L.map(box.current, { center: [DHAKA.lat, DHAKA.lng], zoom: 12, scrollWheelZoom: false });
            L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
            layer.current = L.layerGroup().addTo(m);
            map.current = m;
            setTimeout(() => m.invalidateSize(), 50);
            // Draw anything that arrived before the map was ready
            draw(L);
        });
        return () => {
            cancelled = true;
            map.current?.remove();
            map.current = null;
            layer.current = null;
            markerMap.clear();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function draw(L: typeof import("leaflet")) {
        const m = map.current;
        const group = layer.current;
        if (!m || !group) return;
        group.clearLayers();
        markers.current.clear();
        for (const p of points) {
            const marker = L.marker([p.lat, p.lng], { icon: pinIcon(L, STATUS_COLOR[p.status] ?? "#64748b"), title: p.title, keyboard: true });
            // Built with DOM APIs: titles are user input and must never be parsed as HTML
            const el = document.createElement("div");
            el.className = "min-w-44 max-w-60";
            const meta = document.createElement("p");
            meta.className = "text-[11px] font-semibold text-slate-400";
            meta.textContent = `#${p.id} · ${p.status}`;
            const title = document.createElement("p");
            title.className = "font-bold text-slate-900 leading-snug";
            title.textContent = p.title;
            el.append(meta, title);
            if (p.subtitle) {
                const sub = document.createElement("p");
                sub.className = "text-xs text-slate-500 mt-0.5";
                sub.textContent = p.subtitle;
                el.append(sub);
            }
            if (p.href) {
                const a = document.createElement("a");
                a.href = p.href;
                a.className = "inline-block mt-2 text-xs font-semibold !text-brand-700";
                a.textContent = "View details →";
                el.append(a);
            }
            marker.bindPopup(el);
            marker.on("click", () => onSelectRef.current?.(p.id));
            marker.addTo(group);
            markers.current.set(p.id, marker);
        }
        if (!fitted.current && points.length) {
            fitted.current = true;
            if (points.length === 1) m.setView([points[0].lat, points[0].lng], 16);
            else m.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 16 });
        }
    }

    useEffect(() => {
        let cancelled = false;
        loadLeaflet().then((L) => !cancelled && draw(L));
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [points]);

    // Fly to the selected complaint
    useEffect(() => {
        if (selected == null) return;
        const marker = markers.current.get(selected);
        if (marker && map.current) {
            map.current.setView(marker.getLatLng(), Math.max(map.current.getZoom(), 16));
            marker.openPopup();
        }
    }, [selected]);

    return <div ref={box} className={`${height} w-full rounded-2xl ring-1 ring-slate-200 overflow-hidden z-0`} role="region" aria-label="Map of reported problems" />;
}
