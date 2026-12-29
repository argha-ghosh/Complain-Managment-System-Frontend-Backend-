"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type SyntheticEvent } from "react";
import { CheckCircle2, CloudRain, Crosshair, Droplets, History, Loader2, LogIn, MapPin, RefreshCw, Waves, X } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import { useHasToken } from "@/lib/useSession";
import { useRealtime } from "@/lib/realtime";
import { DEPTHS, DEPTH_INFO, RISK_INFO, dhakaWhen, timeAgo, type AreaRisk, type Depth, type FloodOutlook, type Hotspot, type MapMode, type WaterSpot } from "@/lib/waterlog";
import type { LatLng } from "@/components/maps";
import WaterlogMap from "@/components/WaterlogMap";
import { Alert, Button, Card, CardTitle, EmptyState, Field, Input } from "@/components/ui";
import { toast } from "@/components/feedback";

/** Live spots refresh at least this often, even without a live connection */
const POLL_MS = 60_000;
/** The rain forecast changes about once an hour */
const FORECAST_POLL_MS = 10 * 60_000;
const NO_RISKS: AreaRisk[] = [];

function DepthDot({ depth, size = "w-3 h-3" }: { depth: Depth; size?: string }) {
    return <span aria-hidden className={`inline-block ${size} shrink-0 rounded-full ring-2 ring-white shadow`} style={{ background: DEPTH_INFO[depth].color }} />;
}

function Legend() {
    return (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-label="Water depth">
            {DEPTHS.map((d) => (
                <li key={d} className="flex items-center gap-1.5">
                    <DepthDot depth={d} /> <span className="font-semibold text-slate-800">{DEPTH_INFO[d].label}</span> · {DEPTH_INFO[d].meaning}
                </li>
            ))}
        </ul>
    );
}

/** Why an area is on the list, in one line */
function riskReason(r: AreaRisk) {
    if (r.learned) return `Usually floods after about ${Math.round(r.triggerMm)} mm in 3 hours`;
    return `Flooded on ${r.floodedDays} ${r.floodedDays === 1 ? "day" : "days"} in the past year`;
}

function RiskList({ outlook, now, onPick }: { outlook: FloodOutlook; now: number; onPick: (p: LatLng) => void }) {
    if (!outlook.available || !outlook.rain) return <p className="text-sm text-slate-600">The rain forecast can&apos;t be reached right now. Please try again in a few minutes.</p>;
    const { rain, areas } = outlook;
    return (
        <>
            <p className="text-sm text-slate-600">
                {rain.totalMm < 1
                    ? "Little or no rain is expected over Dhaka in the next 24 hours."
                    : `About ${Math.round(rain.totalMm)} mm of rain is expected over central Dhaka, heaviest ${dhakaWhen(rain.peakAt, now)}.`}
            </p>
            {areas.length === 0 ? (
                <p className="mt-3 flex items-start gap-2 text-sm text-slate-600">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-brand-600" />
                    {outlook.checked ? "No area with past flooding is expected to flood." : "No flooding has been reported yet, so there is no history to compare with."}
                </p>
            ) : (
                <ul className="mt-4 space-y-4">
                    {areas.map((r) => (
                        <li key={`${r.latitude},${r.longitude}`}>
                            <button type="button" onClick={() => onPick({ lat: r.latitude, lng: r.longitude })} className="flex w-full items-start gap-3 text-left">
                                <span aria-hidden className="mt-1 w-3.5 h-3.5 shrink-0 rounded-full ring-2 ring-white shadow" style={{ background: RISK_INFO[r.level].color }} />
                                <span className="flex-1 min-w-0">
                                    <span className="block font-semibold text-slate-900 truncate">{r.area || `${r.latitude.toFixed(4)}, ${r.longitude.toFixed(4)}`}</span>
                                    <span className="block text-sm text-slate-700">
                                        {RISK_INFO[r.level].label} · {Math.round(r.rainMm)} mm in 3 hours, {dhakaWhen(r.rainAt, now)}
                                    </span>
                                    <span className="block text-xs text-slate-500">{riskReason(r)}</span>
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}

export default function WaterlogView({ initialMode = "live" }: { initialMode?: MapMode }) {
    const signedIn = useHasToken();
    const [mode, setMode] = useState<MapMode>(initialMode);
    const [spots, setSpots] = useState<WaterSpot[] | null>(null);
    const [hotspots, setHotspots] = useState<Hotspot[] | null>(null);
    const [outlook, setOutlook] = useState<FloodOutlook | null>(null);
    const [loadError, setLoadError] = useState("");
    const [loadedAt, setLoadedAt] = useState(0);
    const [now, setNow] = useState(Date.now);
    const [selected, setSelected] = useState<number | null>(null);
    const [focus, setFocus] = useState<LatLng | null>(null);

    // Reporting
    const [reporting, setReporting] = useState(false);
    const [pick, setPick] = useState<LatLng | null>(null);
    const [depth, setDepth] = useState<Depth | null>(null);
    const [area, setArea] = useState("");
    const [formError, setFormError] = useState("");
    const [busy, setBusy] = useState("");
    const [locating, setLocating] = useState(false);

    const loadLive = useCallback(() => {
        api.get<WaterSpot[]>("/waterlog")
            .then((r) => {
                setSpots(r.data);
                setLoadError("");
                setLoadedAt(Date.now());
            })
            .catch((err) => setLoadError(apiErrorMessage(err, "The live map can't be loaded right now.")));
    }, []);

    const loadHotspots = useCallback(() => {
        api.get<Hotspot[]>("/waterlog/hotspots", { params: { days: 30 } })
            .then((r) => setHotspots(r.data))
            .catch((err) => setLoadError(apiErrorMessage(err, "The flood history can't be loaded right now.")));
    }, []);

    const loadForecast = useCallback(() => {
        api.get<FloodOutlook>("/waterlog/forecast")
            .then((r) => setOutlook(r.data))
            // The live map matters most, so this only empties the forecast tab
            .catch(() => setOutlook((o) => o ?? { available: false, updatedAt: null, rain: null, checked: 0, areas: [] }));
    }, []);

    useEffect(() => {
        loadForecast();
        const poll = setInterval(loadForecast, FORECAST_POLL_MS);
        return () => clearInterval(poll);
    }, [loadForecast]);

    useEffect(() => {
        loadLive();
        const poll = setInterval(loadLive, POLL_MS);
        // Keeps "5 min ago" labels fresh
        const tick = setInterval(() => setNow(Date.now()), 30_000);
        return () => {
            clearInterval(poll);
            clearInterval(tick);
        };
    }, [loadLive]);

    useEffect(() => {
        if (mode === "hotspots" && hotspots === null) loadHotspots();
    }, [mode, hotspots, loadHotspots]);

    // Someone else reported or cleared a spot
    useRealtime("waterlog:changed", () => loadLive());

    const counts = useMemo(() => {
        const c: Record<Depth, number> = { ankle: 0, knee: 0, waist: 0 };
        for (const s of spots ?? []) c[s.depth] += 1;
        return c;
    }, [spots]);

    const ordered = useMemo(
        () => [...(spots ?? [])].sort((a, b) => DEPTH_INFO[b.depth].rank - DEPTH_INFO[a.depth].rank || +new Date(b.updatedAt) - +new Date(a.updatedAt)),
        [spots],
    );

    function startReport() {
        setMode("live");
        setReporting(true);
        setFormError("");
    }

    function cancelReport() {
        setReporting(false);
        setPick(null);
        setDepth(null);
        setArea("");
        setFormError("");
    }

    function useMyLocation() {
        setFormError("");
        if (!("geolocation" in navigator)) return setFormError("Your browser can't share its location. Tap the map instead.");
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setLocating(false);
                const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                setPick(p);
                setFocus(p);
            },
            (err) => {
                setLocating(false);
                setFormError(err.code === err.PERMISSION_DENIED ? "Location access was blocked. Tap the map instead." : "Couldn't find your location. Tap the map instead.");
            },
            { enableHighAccuracy: true, timeout: 10_000 },
        );
    }

    function submit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setFormError("");
        if (!pick) return setFormError("Tap the map where the water is, or use your location.");
        if (!depth) return setFormError("Choose how deep the water is.");
        setBusy("report");
        api.post<{ id: number; message: string }>("/waterlog", { latitude: pick.lat, longitude: pick.lng, depth, area: area.trim() || undefined })
            .then((r) => {
                toast.success(r.data.message);
                setSelected(r.data.id);
                cancelReport();
                loadLive();
                setHotspots(null);
            })
            .catch((err) => setFormError(apiErrorMessage(err, "Couldn't save the spot.")))
            .finally(() => setBusy(""));
    }

    function vote(spot: WaterSpot, v: "still" | "gone") {
        setBusy(`${v}-${spot.id}`);
        api.post<{ message: string }>(`/waterlog/${spot.id}/vote`, { vote: v })
            .then((r) => {
                toast.success(r.data.message);
                loadLive();
            })
            .catch((err) => toast.error(apiErrorMessage(err, "Couldn't save that.")))
            .finally(() => setBusy(""));
    }

    const total = spots?.length ?? 0;
    const likely = outlook?.areas.filter((a) => a.level === "likely") ?? [];

    return (
        <div className="space-y-6">
            {likely.length > 0 && mode !== "forecast" && (
                <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-amber-50 ring-1 ring-amber-200 px-4 py-3">
                    <CloudRain className="w-5 h-5 shrink-0 text-amber-700" />
                    <p className="flex-1 min-w-56 text-sm text-amber-900">
                        <span className="font-semibold">Flooding likely in {likely.length} {likely.length === 1 ? "area" : "areas"}.</span> Heavy rain is forecast {dhakaWhen(likely[0].rainAt, now)}.
                    </p>
                    <Button
                        variant="secondary"
                        onClick={() => {
                            setMode("forecast");
                            setReporting(false);
                        }}
                    >
                        See areas
                    </Button>
                </div>
            )}

            {/* Summary */}
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl bg-surface ring-1 ring-slate-200 p-4">
                    <p className="text-sm text-slate-500">Flooded spots now</p>
                    <p className="font-display text-3xl font-bold tabular-nums text-slate-900">{spots ? total : "–"}</p>
                </div>
                {DEPTHS.map((d) => (
                    <div key={d} className="rounded-2xl bg-surface ring-1 ring-slate-200 p-4">
                        <p className="flex items-center gap-2 text-sm text-slate-500">
                            <DepthDot depth={d} /> {DEPTH_INFO[d].label}
                        </p>
                        <p className="font-display text-3xl font-bold tabular-nums text-slate-900">{spots ? counts[d] : "–"}</p>
                    </div>
                ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
                <Card className="!p-4 sm:!p-5 space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <div role="tablist" aria-label="Map view" className="inline-flex rounded-xl bg-slate-100 p-1">
                            <button
                                role="tab"
                                aria-selected={mode === "live"}
                                onClick={() => setMode("live")}
                                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-semibold ${mode === "live" ? "bg-surface shadow-sm text-slate-900" : "text-slate-600 hover:text-slate-900"}`}
                            >
                                <Waves className="hidden sm:block w-4 h-4" /> Right now
                            </button>
                            <button
                                role="tab"
                                aria-selected={mode === "forecast"}
                                onClick={() => {
                                    setMode("forecast");
                                    setReporting(false);
                                }}
                                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-semibold ${mode === "forecast" ? "bg-surface shadow-sm text-slate-900" : "text-slate-600 hover:text-slate-900"}`}
                            >
                                <CloudRain className="hidden sm:block w-4 h-4" /> Next 24 h
                            </button>
                            <button
                                role="tab"
                                aria-selected={mode === "hotspots"}
                                onClick={() => {
                                    setMode("hotspots");
                                    setReporting(false);
                                }}
                                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-semibold ${mode === "hotspots" ? "bg-surface shadow-sm text-slate-900" : "text-slate-600 hover:text-slate-900"}`}
                            >
                                <History className="hidden sm:block w-4 h-4" /> Floods often
                            </button>
                        </div>
                        <span className="flex-1" />
                        {mode === "live" && loadedAt > 0 && <span className="text-xs text-slate-500">Updated {timeAgo(new Date(loadedAt).toISOString(), now)}</span>}
                        {mode === "forecast" && outlook?.updatedAt && <span className="text-xs text-slate-500">Updated {timeAgo(outlook.updatedAt, now)}</span>}
                        <Button variant="ghost" aria-label="Refresh" title="Refresh" onClick={() => (mode === "live" ? loadLive() : mode === "forecast" ? loadForecast() : loadHotspots())}>
                            <RefreshCw className="w-4 h-4" />
                        </Button>
                    </div>

                    <Alert kind="error">{loadError}</Alert>

                    <WaterlogMap
                        mode={mode}
                        spots={spots ?? []}
                        hotspots={hotspots ?? []}
                        risks={outlook?.areas ?? NO_RISKS}
                        picking={reporting}
                        pick={pick}
                        onPick={setPick}
                        selected={selected}
                        onSelect={setSelected}
                        focus={focus}
                    />

                    {mode === "live" ? (
                        <Legend />
                    ) : mode === "forecast" ? (
                        <div className="space-y-1.5 text-xs text-slate-600">
                            <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Flood risk">
                                {(["likely", "possible"] as const).map((l) => (
                                    <li key={l} className="flex items-center gap-1.5">
                                        <span aria-hidden className="w-3 h-3 rounded-full ring-2 ring-white shadow" style={{ background: RISK_INFO[l].color }} /> <span className="font-semibold text-slate-800">{RISK_INFO[l].label}</span>
                                    </li>
                                ))}
                            </ul>
                            <p>
                                An estimate from the rain forecast and past reports here. Places nobody has reported can flood too. Weather data by{" "}
                                <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="font-semibold underline">Open-Meteo.com</a>.
                            </p>
                        </div>
                    ) : (
                        <p className="text-xs text-slate-600">
                            Reports from the last 30 days, grouped into areas about 200 m across. Bigger rings flooded on more days; the colour shows the deepest water reported there.
                        </p>
                    )}
                    {mode === "live" && spots && total === 0 && !reporting && (
                        <p className="flex items-center gap-2 text-sm text-slate-600">
                            <CheckCircle2 className="w-4 h-4 text-brand-600" /> No waterlogging reported right now.
                        </p>
                    )}
                </Card>

                <div className="space-y-6">
                    {/* Report a spot */}
                    <Card>
                        <CardTitle icon={<Droplets />}>Mark a flooded spot</CardTitle>
                        {!signedIn ? (
                            <div className="space-y-3">
                                <p className="text-sm text-slate-600">Sign in to mark water on the map so others can take another road.</p>
                                <Link href="/login?role=citizen&next=/flooding" className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700">
                                    <LogIn className="w-4 h-4" /> Sign in to report
                                </Link>
                            </div>
                        ) : !reporting ? (
                            <div className="space-y-3">
                                <p className="text-sm text-slate-600">Standing in water? Mark it in two taps. It stays on the map for 3 hours unless people say it is still there.</p>
                                <Button onClick={startReport} className="w-full">
                                    <MapPin className="w-4 h-4" /> Mark a spot
                                </Button>
                            </div>
                        ) : (
                            <form onSubmit={submit} className="space-y-4" noValidate>
                                <div className="space-y-2">
                                    <p className="text-sm font-semibold text-slate-800">1. Where?</p>
                                    <p className="text-sm text-slate-600">{pick ? "Pin placed. Drag it to adjust." : "Tap the map, or:"}</p>
                                    <Button variant="secondary" onClick={useMyLocation} disabled={locating}>
                                        {locating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crosshair className="w-4 h-4" />} Use my location
                                    </Button>
                                </div>
                                <fieldset className="space-y-2">
                                    <legend className="text-sm font-semibold text-slate-800 mb-2">2. How deep?</legend>
                                    {DEPTHS.map((d) => (
                                        <label
                                            key={d}
                                            className={`flex items-center gap-3 rounded-xl p-3 cursor-pointer ring-1 transition ${depth === d ? "ring-2 ring-blue-600 bg-blue-50/60" : "ring-slate-200 hover:bg-slate-50"}`}
                                        >
                                            <input type="radio" name="depth" value={d} checked={depth === d} onChange={() => setDepth(d)} className="sr-only" />
                                            <DepthDot depth={d} size="w-4 h-4" />
                                            <span className="flex-1">
                                                <span className="block font-semibold text-slate-900">{DEPTH_INFO[d].label}</span>
                                                <span className="block text-xs text-slate-500">{DEPTH_INFO[d].meaning}</span>
                                            </span>
                                            {depth === d && <CheckCircle2 className="w-4 h-4 text-blue-700" />}
                                        </label>
                                    ))}
                                </fieldset>
                                <Field label="Place name (optional)">
                                    <Input value={area} onChange={(e) => setArea(e.target.value)} maxLength={120} placeholder="e.g. Mirpur 10 roundabout" />
                                </Field>
                                <Alert kind="error">{formError}</Alert>
                                <div className="flex gap-2">
                                    <Button type="submit" loading={busy === "report"} className="flex-1">Put it on the map</Button>
                                    <Button variant="ghost" onClick={cancelReport} aria-label="Cancel">
                                        <X className="w-4 h-4" />
                                    </Button>
                                </div>
                            </form>
                        )}
                    </Card>

                    {/* List */}
                    {mode === "live" ? (
                        <Card>
                            <CardTitle icon={<Waves />}>Flooded now</CardTitle>
                            {!spots ? (
                                <EmptyState loading>Loading…</EmptyState>
                            ) : ordered.length === 0 ? (
                                <p className="text-sm text-slate-500">Nothing reported. Roads look clear.</p>
                            ) : (
                                <ul className="divide-y divide-slate-100 -mx-1">
                                    {ordered.map((s) => (
                                        <li key={s.id} className={`px-1 py-3 ${s.id === selected ? "bg-blue-50/50 rounded-lg" : ""}`}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelected(s.id);
                                                    setFocus({ lat: s.latitude, lng: s.longitude });
                                                }}
                                                className="flex w-full items-start gap-3 text-left"
                                            >
                                                <DepthDot depth={s.depth} size="w-3.5 h-3.5 mt-1" />
                                                <span className="flex-1 min-w-0">
                                                    <span className="block font-semibold text-slate-900 truncate">{s.area || `${s.latitude.toFixed(4)}, ${s.longitude.toFixed(4)}`}</span>
                                                    <span className="block text-xs text-slate-500">
                                                        {DEPTH_INFO[s.depth].label} · updated {timeAgo(s.updatedAt, now)}
                                                        {s.stillCount > 1 ? ` · ${s.stillCount} people` : ""}
                                                    </span>
                                                </span>
                                            </button>
                                            {signedIn && (
                                                <div className="mt-2 ml-6 flex flex-wrap gap-2">
                                                    <Button variant="secondary" className="!h-8 !px-2.5 !text-xs" loading={busy === `still-${s.id}`} onClick={() => vote(s, "still")}>
                                                        Still flooded
                                                    </Button>
                                                    <Button variant="ghost" className="!h-8 !px-2.5 !text-xs" loading={busy === `gone-${s.id}`} onClick={() => vote(s, "gone")}>
                                                        Water&apos;s gone
                                                    </Button>
                                                </div>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Card>
                    ) : mode === "forecast" ? (
                        <Card>
                            <CardTitle icon={<CloudRain />}>Next 24 hours</CardTitle>
                            {outlook ? <RiskList outlook={outlook} now={now} onPick={setFocus} /> : <EmptyState loading>Loading…</EmptyState>}
                        </Card>
                    ) : (
                        <Card>
                            <CardTitle icon={<History />}>Floods most often</CardTitle>
                            {!hotspots ? (
                                <EmptyState loading>Loading…</EmptyState>
                            ) : hotspots.length === 0 ? (
                                <p className="text-sm text-slate-500">No flooding reported in the last 30 days.</p>
                            ) : (
                                <ol className="space-y-3">
                                    {hotspots.slice(0, 10).map((h, i) => (
                                        <li key={`${h.latitude},${h.longitude}`}>
                                            <button type="button" onClick={() => setFocus({ lat: h.latitude, lng: h.longitude })} className="flex w-full items-start gap-3 text-left">
                                                <span className="w-5 text-right text-sm font-semibold tabular-nums text-slate-400">{i + 1}</span>
                                                <span className="flex-1 min-w-0">
                                                    <span className="block font-semibold text-slate-900 truncate">{h.area || `${h.latitude.toFixed(4)}, ${h.longitude.toFixed(4)}`}</span>
                                                    <span className="block text-xs text-slate-500">
                                                        {h.floodedDays} {h.floodedDays === 1 ? "day" : "days"} · worst {DEPTH_INFO[h.worstDepth].label.toLowerCase()} · last {timeAgo(h.lastFlooded, now)}
                                                    </span>
                                                </span>
                                                <DepthDot depth={h.worstDepth} size="w-3.5 h-3.5 mt-1" />
                                            </button>
                                        </li>
                                    ))}
                                </ol>
                            )}
                            <p className="mt-4 text-xs text-slate-500">Places at the top are where drains most need clearing before the next heavy rain.</p>
                        </Card>
                    )}
                </div>
            </div>
        </div>
    );
}
