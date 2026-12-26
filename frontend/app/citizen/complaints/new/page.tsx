"use client";

import z from "zod";
import { useEffect, useState, type SyntheticEvent } from "react";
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
    const [loading, setLoading] = useState(false);
    const [pin, setPin] = useState<LatLng | null>(null);
    const [nearby, setNearby] = useState<CitizenComplaint[]>([]);
    const [myUpvotes, setMyUpvotes] = useState<number[]>([]);
    const me = useSessionUser();

    // Open reports in the chosen ward, so people can say "me too" instead of filing a duplicate
    useEffect(() => {
        if (!corporation || !zone || !ward) return;
        let stale = false;
        Promise.all([
            api.get<CitizenComplaint[]>("/citizen/map", { params: { corporation, zone, ward, open: true } }),
            api.get<number[]>("/citizen/my-upvotes"),
        ])
            .then(([list, mine]) => {
                if (stale) return;
                setNearby(list.data);
                setMyUpvotes(mine.data);
            })
            .catch(() => !stale && setNearby([]));
        return () => {
            stale = true;
        };
    }, [corporation, zone, ward]);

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
                    <h1 className="mt-6 text-2xl font-extrabold">Thanks — we&apos;ve got it</h1>
                    <p className="mt-2 text-slate-600">Your complaint number is</p>
                    <p className="mt-2 text-5xl font-extrabold text-gradient tabular-nums">#{createdId}</p>
                    <p className="mt-4 text-sm text-slate-500">A zone officer will review it soon. You can follow every step on its page.</p>
                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                        <ButtonLink href={`/citizen/complaints/${createdId}`}>Follow this complaint</ButtonLink>
                        <Button variant="secondary" onClick={() => setCreatedId(null)}>Report another</Button>
                    </div>
                </Card>
            </PageShell>
        );
    }

    return (
        <PageShell width="max-w-3xl">
            <PageHeader
                eyebrow="Citizen"
                icon={<Megaphone />}
                title="Report a problem"
                subtitle="Road damage, a blocked drain or waterlogging — tell us where and what."
            />
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                <Card>
                    <CardTitle icon={<MapPin />}>Where is it?</CardTitle>
                    <div className="grid sm:grid-cols-3 gap-4">
                        <Field label="City corporation">
                            <Select value={corporation} onChange={(e) => { setCorporation(e.target.value); setZone(""); setWard(""); }}>
                                <option value="">Select…</option>
                                {tree?.corporations.map((c) => <option key={c.name}>{c.name}</option>)}
                            </Select>
                        </Field>
                        <Field label="Zone">
                            <Select value={zone} disabled={!corporation} onChange={(e) => { setZone(e.target.value); setWard(""); }}>
                                <option value="">Select…</option>
                                {zones.map((z) => <option key={z.name}>{z.name}</option>)}
                            </Select>
                        </Field>
                        <Field label="Ward">
                            <Select value={ward} disabled={!zone} onChange={(e) => setWard(e.target.value)}>
                                <option value="">Select…</option>
                                {wards.map((w) => <option key={w}>{w}</option>)}
                            </Select>
                        </Field>
                    </div>
                </Card>

                {ward && nearby.length > 0 && (
                    <Card className="ring-amber-200 animate-fade-up">
                        <CardTitle icon={<Users />} action={<span className="text-xs text-slate-400">{nearby.length} open in {ward}</span>}>Already reported nearby?</CardTitle>
                        <p className="-mt-3 mb-4 text-sm text-slate-500">If your problem is one of these, press <b>Me too</b> instead — reports with more people affected get fixed sooner.</p>
                        <ul className="divide-y divide-slate-100">
                            {nearby.slice(0, 5).map((c) => {
                                const mine = myUpvotes.includes(c.complaintId);
                                return (
                                    <li key={c.complaintId} className="flex flex-wrap items-center gap-3 py-3">
                                        <div className="flex-1 min-w-48">
                                            <p className="font-semibold text-slate-800">{c.title}</p>
                                            <p className="text-xs text-slate-500">#{c.complaintId} · reported {formatDay(c.createdAt)}</p>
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
                    <CardTitle icon={<LocateFixed />} action={<span className="text-xs text-slate-400">Optional · recommended</span>}>Pin it on the map</CardTitle>
                    <p className="-mt-3 mb-4 text-sm text-slate-500">An exact pin helps the engineer find the spot without searching.</p>
                    <LocationPicker value={pin} onChange={setPin} />
                </Card>

                <Card>
                    <CardTitle icon={<FileText />}>What&apos;s the problem?</CardTitle>
                    <div className="space-y-5">
                        <Field label="Title" hint={`${title.length}/100`}>
                            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Large pothole near the bus stop" maxLength={100} />
                        </Field>
                        <Field label="Description" hint="Landmarks help the engineer find it faster">
                            <TextArea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the problem and the exact location…" />
                        </Field>
                    </div>
                </Card>

                <Card>
                    <CardTitle icon={<Camera />} action={<span className="text-xs text-slate-400">Optional · up to 3 MB</span>}>Photo</CardTitle>
                    <PhotoPicker file={image} onChange={setImage} label="Add a photo of the problem" />
                </Card>

                <Alert kind="error">{error}</Alert>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link href="/citizen/dashboard" className="text-sm font-semibold text-slate-600 hover:text-slate-900">Cancel</Link>
                    <Button type="submit" loading={loading} className="min-w-48">
                        {!loading && <Send />} {loading ? "Submitting…" : "Submit complaint"}
                    </Button>
                </div>
            </form>
        </PageShell>
    );
}
