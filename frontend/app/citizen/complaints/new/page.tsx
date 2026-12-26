"use client";

import z from "zod";
import { useEffect, useState, type SyntheticEvent } from "react";
import api, { apiErrorMessage } from "@/lib/api";
import type { LocationTree } from "@/lib/types";
import Link from "next/link";
import { Camera, FileText, MapPin, Megaphone, Send } from "lucide-react";
import PhotoPicker from "@/components/PhotoPicker";
import { Alert, Button, ButtonLink, Card, CardTitle, Field, Input, PageHeader, PageShell, Select, TextArea } from "@/components/ui";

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

        setLoading(true);
        api.post("/citizen/complaint/submit", data)
            .then((res) => {
                setCreatedId(res.data.complaintId);
                setTitle("");
                setDescription("");
                setImage(null);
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
