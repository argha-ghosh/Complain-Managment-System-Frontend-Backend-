"use client";

import z from "zod";
import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import api, { apiErrorMessage } from "@/lib/api";
import type { CitizenComplaint, LocationTree } from "@/lib/types";
import Link from "next/link";
import { Camera, FileText, LocateFixed, MapPin, Megaphone, Send, Users } from "lucide-react";
import dynamic from "next/dynamic";
import UpvoteButton from "@/components/Upvote";
import { useSessionUser } from "@/lib/useSession";
import type { LatLng } from "@/components/maps";

// Leaflet needs the browser, so the map loads on the client only
const LocationPicker = dynamic(() => import("@/components/maps").then((m) => m.LocationPicker), {
    ssr: false,
    loading: () => <div className="h-72 rounded-xl skeleton" />,
});
import PhotoPicker from "@/components/PhotoPicker";
import AiHelper from "@/components/AiHelper";
import VerifyBanner from "@/components/VerifyBanner";
import { useT } from "@/components/i18n";
import { usePublicConfig } from "@/lib/account";
import { QrCode } from "lucide-react";
import { Alert, Button, ButtonLink, Card, CardTitle, Field, Input, PageHeader, PageShell, Select, StatusBadge, TextArea, formatDay } from "@/components/ui";

const ComplaintSchema = z.object({
    corporation: z.string().min(1, "Select a city corporation"),
    zone: z.string().min(1, "Select a zone"),
    ward: z.string().min(1, "Select a ward"),
    title: z.string().trim().min(1, "Title is required").max(100, "Title cannot exceed 100 characters")
        .regex(/^[a-zA-Z0-9\s.,!?-]+$/, "Title can only contain letters, numbers, spaces and . , ! ? -"),
    description: z.string().trim().min(10, "Please describe the problem (at least 10 characters)"),
});

export default function NewCitizenComplaint() {
    const [tree, setTree] = useState<LocationTree | null>(null);
    const [corporation, setCorporation] = useState("");
    const [zone, setZone] = useState("");
    const [ward, setWard] = useState("");
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [image, setImage] = useState<File | null>(null);
    const [error, setError] = useState("");
    const [createdId, setCreatedId] = useState<number | null>(null);
    // Set when the new report looks like an existing one
    const [similar, setSimilar] = useState<{ id: number; reason: "photo" | "nearby" } | null>(null);
    const [loading, setLoading] = useState(false);
    const [pin, setPin] = useState<LatLng | null>(null);
    const [nearby, setNearby] = useState<CitizenComplaint[]>([]);
    const [myUpvotes, setMyUpvotes] = useState<number[]>([]);
    const me = useSessionUser();
    const config = usePublicConfig();
    const t = useT();
    const [blocked, setBlocked] = useState(false);
    const onVerifyStatus = useCallback((b: boolean) => setBlocked(b), []);

    // Open reports close to the pin (or in the chosen ward), so people can say
    // "me too" instead of filing a duplicate
    useEffect(() => {
        if (!pin && (!corporation || !zone || !ward)) return;
        let stale = false;
        const list = pin
            ? api.get<CitizenComplaint[]>("/citizen/nearby", { params: { lat: pin.lat.toFixed(6), lng: pin.lng.toFixed(6) } })
            : api.get<CitizenComplaint[]>("/citizen/map", { params: { corporation, zone, ward, open: true } });
        Promise.all([list, api.get<number[]>("/citizen/my-upvotes")])
            .then(([list, mine]) => {
                if (stale) return;
                setNearby(list.data);
                setMyUpvotes(mine.data);
            })
            .catch(() => !stale && setNearby([]));
        return () => {
            stale = true;
        };
    }, [corporation, zone, ward, pin]);

    useEffect(() => {
        api.get<LocationTree>("/citizen/locations")
            .then((res) => setTree(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load locations.")));
    }, []);

    const zones = tree?.corporations.find((c) => c.name === corporation)?.zones ?? [];
    const wards = zones.find((z) => z.name === zone)?.wards ?? [];

    function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        setCreatedId(null);
        const result = ComplaintSchema.safeParse({ corporation, zone, ward, title, description });
        if (!result.success) {
            setError(result.error.issues[0]?.message || "Validation error");
            return;
        }
        if (image && image.size > 3 * 1024 * 1024) {
            setError("Image must be 3 MB or smaller.");
            return;
        }

        // multipart/form-data — the backend reads the file from the "image" field
        const data = new FormData();
        Object.entries(result.data).forEach(([k, v]) => data.append(k, v));
        if (image) data.append("image", image);
        if (pin) {
            data.append("latitude", pin.lat.toFixed(6));
            data.append("longitude", pin.lng.toFixed(6));
        }

        setLoading(true);
        api.post("/citizen/complaint/submit", data)
            .then((res) => {
                setCreatedId(res.data.complaintId);
                setSimilar(res.data.duplicateOfId ? { id: res.data.duplicateOfId, reason: res.data.duplicateReason } : null);
                setTitle("");
                setDescription("");
                setImage(null);
                setPin(null);
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not submit the complaint.")))
            .finally(() => setLoading(false));
    }

    if (createdId) {
        return (
            <PageShell width="max-w-xl">
                <Card className="text-center sm:!p-10 animate-fade-up">
                    <div className="mx-auto w-16 h-16 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center">
                        <Send className="w-8 h-8" />
                    </div>
                    <h1 className="mt-6 font-display text-3xl font-bold">Thanks, we&apos;ve got it</h1>
                    <p className="mt-2 text-slate-600">Your complaint number is</p>
                    <p className="mt-2 font-display text-5xl font-bold text-brand-700 tabular-nums">#{createdId}</p>
                    <p className="mt-4 text-sm text-slate-500">A zone officer will review it soon. You can follow every step on its page.</p>
                    {similar && (
                        <div className="mt-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-left text-sm text-amber-900">
                            <p className="font-semibold">This may already be reported as #{similar.id}</p>
                            <p className="mt-1">
                                {similar.reason === "photo"
                                    ? "Your photo matches the one on that report."
                                    : "It was pinned only a few metres away."}{" "}
                                If it is the same problem, an officer will join the two and you&apos;ll get that report&apos;s updates.
                            </p>
                        </div>
                    )}
                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                        <ButtonLink href={`/citizen/complaints/${createdId}`}>Follow this complaint</ButtonLink>
                        <ButtonLink href={`/citizen/complaints/${createdId}/receipt`} variant="secondary"><QrCode /> Receipt with QR code</ButtonLink>
                        <Button variant="secondary" onClick={() => setCreatedId(null)}>Report another</Button>
                    </div>
                </Card>
            </PageShell>
        );
    }

    return (
        <PageShell width="max-w-3xl">
            <PageHeader
                eyebrow={t("Citizen")}
                icon={<Megaphone />}
                title={t("Report a problem")}
                subtitle={t("Road damage, a blocked drain or waterlogging — tell us where and what.")}
            />
            <VerifyBanner onStatus={onVerifyStatus} />
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                <Card>
                    <CardTitle icon={<MapPin />}>{t("Where is it?")}</CardTitle>
                    <div className="grid sm:grid-cols-3 gap-4">
                        <Field label={t("City corporation")}>
                            <Select value={corporation} onChange={(e) => { setCorporation(e.target.value); setZone(""); setWard(""); }}>
                                <option value="">{t("Select…")}</option>
                                {tree?.corporations.map((c) => <option key={c.name}>{c.name}</option>)}
                            </Select>
                        </Field>
                        <Field label={t("Zone")}>
                            <Select value={zone} disabled={!corporation} onChange={(e) => { setZone(e.target.value); setWard(""); }}>
                                <option value="">{t("Select…")}</option>
                                {zones.map((z) => <option key={z.name}>{z.name}</option>)}
                            </Select>
                        </Field>
                        <Field label={t("Ward")}>
                            <Select value={ward} disabled={!zone} onChange={(e) => setWard(e.target.value)}>
                                <option value="">{t("Select…")}</option>
                                {wards.map((w) => <option key={w}>{w}</option>)}
                            </Select>
                        </Field>
                    </div>
                </Card>

                <Card>
                    <CardTitle icon={<LocateFixed />} action={<span className="text-xs text-slate-400">Optional · recommended</span>}>{t("Pin it on the map")}</CardTitle>
                    <p className="-mt-3 mb-4 text-sm text-slate-500">An exact pin helps the engineer find the spot without searching.</p>
                    <LocationPicker value={pin} onChange={setPin} />
                </Card>

                {(pin || ward) && nearby.length > 0 && (
                    <Card className="ring-amber-200 animate-fade-up">
                        <CardTitle icon={<Users />} action={<span className="text-xs text-slate-400">{pin ? `${nearby.length} open within 150 m of your pin` : `${nearby.length} open in ${ward}`}</span>}>Already reported nearby?</CardTitle>
                        <p className="-mt-3 mb-4 text-sm text-slate-500">If your problem is one of these, press <b>Me too</b> instead — reports with more people affected get fixed sooner.</p>
                        <ul className="divide-y divide-slate-100">
                            {nearby.slice(0, 5).map((c) => {
                                const mine = myUpvotes.includes(c.complaintId);
                                return (
                                    <li key={c.complaintId} className="flex flex-wrap items-center gap-3 py-3">
                                        <div className="flex-1 min-w-48">
                                            <p className="font-semibold text-slate-800">{c.title}</p>
                                            <p className="text-xs text-slate-500">
                                                #{c.complaintId} · reported {formatDay(c.createdAt)}
                                                {c.distanceMeters != null && <> · <b className="text-slate-700">{c.distanceMeters < 10 ? "right here" : `${c.distanceMeters} m away`}</b></>}
                                            </p>
                                        </div>
                                        <StatusBadge status={c.status} />
                                        <UpvoteButton
                                            size="sm"
                                            complaintId={c.complaintId}
                                            count={c.upvoteCount ?? 0}
                                            upvoted={mine}
                                            disabled={!me}
                                            onChange={({ upvoted, count }) => {
                                                setMyUpvotes((u) => (upvoted ? [...u, c.complaintId] : u.filter((x) => x !== c.complaintId)));
                                                setNearby((list) => list.map((x) => (x.complaintId === c.complaintId ? { ...x, upvoteCount: count } : x)));
                                            }}
                                        />
                                    </li>
                                );
                            })}
                        </ul>
                    </Card>
                )}

                <Card>
                    <CardTitle icon={<FileText />}>{t("What's the problem?")}</CardTitle>
                    <div className="space-y-5">
                        <Field label={t("Title")} hint={`${title.length}/100`}>
                            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Large pothole near the bus stop" maxLength={100} />
                        </Field>
                        <Field label={t("Description")} hint="Landmarks help the engineer find it faster">
                            <TextArea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the problem and the exact location…" />
                        </Field>
                        {config?.aiEnabled && (
                            <AiHelper
                                title={title}
                                description={description}
                                place={{ corporation, zone, ward }}
                                onApply={(t, d) => {
                                    setTitle(t);
                                    setDescription(d);
                                }}
                            />
                        )}
                    </div>
                </Card>

                <Card>
                    <CardTitle icon={<Camera />} action={<span className="text-xs text-slate-400">Optional · up to 3 MB</span>}>{t("Photo")}</CardTitle>
                    <PhotoPicker file={image} onChange={setImage} label="Add a photo of the problem" />
                </Card>

                <Alert kind="error">{error}</Alert>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link href="/citizen/dashboard" className="text-sm font-semibold text-slate-600 hover:text-slate-900">{t("Cancel")}</Link>
                    <Button type="submit" loading={loading} disabled={blocked} title={blocked ? "Confirm your email first" : undefined} className="min-w-48">
                        {!loading && <Send />} {loading ? t("Submitting…") : t("Submit complaint")}
                    </Button>
                </div>
            </form>
        </PageShell>
    );
}
