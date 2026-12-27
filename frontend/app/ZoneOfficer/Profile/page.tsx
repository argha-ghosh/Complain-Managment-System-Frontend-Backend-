"use client";

import { useEffect, useState, type SyntheticEvent } from "react";
import axios from "axios";
import { BriefcaseBusiness, CalendarDays, Eye, Hash, IdCard, Lock, Mail, Pencil, ShieldCheck, Upload, UserRound } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import type { OfficerProfile, ZoneOfficer } from "@/lib/types";
import PhotoPicker from "@/components/PhotoPicker";
import { DetailList, DetailRow, ProfileHero, useAuthedImage } from "@/components/profileKit";
import { Alert, Button, ButtonLink, Card, CardTitle, EmptyState, Field, Input, PageShell, formatDay } from "@/components/ui";
import AccountPanel from "@/components/AccountPanel";

type ProfileForm = { department: string; experienceYears: string; joinDate: string };

export default function OfficerProfilePage() {
    const me = useSessionUser();
    const [officer, setOfficer] = useState<ZoneOfficer | null>(null);
    // undefined = loading, null = not created yet
    const [profile, setProfile] = useState<OfficerProfile | null | undefined>(undefined);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!me) return;
        api.get<ZoneOfficer>(`/zone-officer/${me.id}`)
            .then((res) => setOfficer(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load your account.")));
        api.get<OfficerProfile>(`/zone-officer/officer/${me.id}/profile`)
            .then((res) => setProfile(res.data))
            .catch((err) => {
                if (axios.isAxiosError(err) && err.response?.status === 404) setProfile(null);
                else setError(apiErrorMessage(err, "Could not load your profile."));
            });
    }, [me]);

    if (!officer) {
        return (
            <PageShell width="max-w-5xl">
                {error ? <Alert kind="error">{error}</Alert> : <EmptyState loading>Loading your profile…</EmptyState>}
            </PageShell>
        );
    }

    return (
        <PageShell width="max-w-5xl">
            <ProfileHero
                name={officer.name}
                role="Zone officer"
                meta={<span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />{officer.email}</span>}
                action={<ButtonLink href={`/ZoneOfficer/EditOfficer?id=${officer.id}`} variant="secondary"><Pencil /> Edit account</ButtonLink>}
            />

            <div className="mt-6 grid lg:grid-cols-2 gap-6 items-start">
                <div className="space-y-6">
                    <Card>
                        <CardTitle icon={<UserRound />}>Account</CardTitle>
                        <DetailList>
                            <DetailRow icon={<Hash />} label="Officer ID" value={`#${officer.id}`} />
                            <DetailRow icon={<Mail />} label="Email" value={officer.email} />
                            <DetailRow icon={<IdCard />} label="NID number" value={officer.nid} />
                        </DetailList>
                    </Card>
                    <ProfileCard profile={profile} onSaved={setProfile} />
                </div>
                <NidCard />
            </div>
            <div className="mt-6">
                <AccountPanel />
            </div>
        </PageShell>
    );
}

/* ── Work details (department, experience, join date) ────────────────── */

function ProfileCard({ profile, onSaved }: { profile: OfficerProfile | null | undefined; onSaved: (p: OfficerProfile) => void }) {
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState<ProfileForm>({ department: "", experienceYears: "", joinDate: "" });
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);

    function startEditing() {
        setForm({
            department: profile?.department ?? "",
            experienceYears: profile?.experienceYears != null ? String(profile.experienceYears) : "",
            joinDate: profile?.joinDate ? String(profile.joinDate).slice(0, 10) : "",
        });
        setError("");
        setSuccess("");
        setEditing(true);
    }

    function save(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        const department = form.department.trim();
        const years = Number(form.experienceYears);
        if (!/^[a-zA-Z\s]+$/.test(department)) return setError("Department must contain only letters and spaces.");
        if (form.experienceYears === "" || !Number.isInteger(years) || years < 0 || years > 60) return setError("Experience must be a whole number of years (0–60).");
        if (!form.joinDate) return setError("Choose your joining date.");

        const body = { department, experienceYears: years, joinDate: form.joinDate };
        setSaving(true);
        const request = profile ? api.put<OfficerProfile>("/zone-officer/officer-profile", body) : api.post<OfficerProfile>("/zone-officer/officer-profile/create", body);
        request
            .then((res) => {
                onSaved(res.data);
                setEditing(false);
                setSuccess(profile ? "Profile updated." : "Profile created.");
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not save your profile.")))
            .finally(() => setSaving(false));
    }

    return (
        <Card>
            <CardTitle
                icon={<BriefcaseBusiness />}
                action={profile && !editing && <Button variant="ghost" onClick={startEditing}><Pencil /> Edit</Button>}
            >
                Work details
            </CardTitle>

            {profile === undefined ? (
                <EmptyState loading>Loading…</EmptyState>
            ) : editing ? (
                <form onSubmit={save} className="space-y-4" noValidate>
                    <Field label="Department">
                        <Input value={form.department} onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))} placeholder="e.g. Road Maintenance" autoFocus />
                    </Field>
                    <div className="grid sm:grid-cols-2 gap-4">
                        <Field label="Experience (years)">
                            <Input type="number" min={0} max={60} value={form.experienceYears} onChange={(e) => setForm((f) => ({ ...f, experienceYears: e.target.value }))} placeholder="0" />
                        </Field>
                        <Field label="Joined on">
                            <Input type="date" value={form.joinDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setForm((f) => ({ ...f, joinDate: e.target.value }))} />
                        </Field>
                    </div>
                    <Alert kind="error">{error}</Alert>
                    <div className="flex gap-2 justify-end">
                        <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
                        <Button type="submit" loading={saving}>{profile ? "Save changes" : "Create profile"}</Button>
                    </div>
                </form>
            ) : profile ? (
                <>
                    <Alert kind="success">{success}</Alert>
                    <DetailList>
                        <DetailRow icon={<BriefcaseBusiness />} label="Department" value={profile.department} />
                        <DetailRow icon={<ShieldCheck />} label="Experience" value={profile.experienceYears != null ? `${profile.experienceYears} year${profile.experienceYears === 1 ? "" : "s"}` : null} />
                        <DetailRow icon={<CalendarDays />} label="Joined" value={profile.joinDate ? formatDay(profile.joinDate) : null} />
                    </DetailList>
                </>
            ) : (
                <EmptyState icon={<BriefcaseBusiness />}>
                    You haven&apos;t added your work details yet.
                    <div className="mt-4"><Button onClick={startEditing}>Add work details</Button></div>
                </EmptyState>
            )}
        </Card>
    );
}

/* ── Private NID scan ────────────────────────────────────────────────── */

function NidCard() {
    const [version, setVersion] = useState(0);
    const { url, loading } = useAuthedImage("/zone-officer/nid-image", version);
    const [file, setFile] = useState<File | null>(null);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [uploading, setUploading] = useState(false);

    function upload() {
        if (!file) return;
        setError("");
        setSuccess("");
        if (file.size > 2 * 1024 * 1024) return setError("The image must be under 2 MB.");
        const data = new FormData();
        data.append("image", file);
        setUploading(true);
        api.post("/zone-officer/upload-nid", data)
            .then(() => {
                setFile(null);
                setSuccess("NID uploaded.");
                setVersion((v) => v + 1);
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not upload the image. Use a JPG, PNG or WebP under 2 MB.")))
            .finally(() => setUploading(false));
    }

    return (
        <Card>
            <CardTitle icon={<IdCard />}>National ID card</CardTitle>
            <p className="-mt-2 mb-4 flex items-start gap-2 text-sm text-slate-500">
                <Lock className="w-4 h-4 mt-0.5 shrink-0 text-brand-600" />
                Only you can see this scan. It&apos;s stored privately, not with public complaint photos.
            </p>

            {loading ? (
                <div className="aspect-[1.6] rounded-xl bg-slate-100 animate-pulse" />
            ) : url ? (
                <a href={url} target="_blank" rel="noreferrer" className="group relative block overflow-hidden rounded-xl ring-1 ring-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element -- object URL from a protected endpoint */}
                    <img src={url} alt="Your NID card" className="w-full max-h-72 object-contain bg-slate-50" />
                    <span className="absolute inset-0 flex items-center justify-center gap-2 theme-fixed bg-slate-900/50 text-white text-sm font-semibold opacity-0 group-hover:opacity-100 transition">
                        <Eye className="w-4 h-4" /> Open full size
                    </span>
                </a>
            ) : (
                <div className="rounded-xl bg-amber-50 ring-1 ring-amber-200 px-4 py-3 text-sm text-amber-800">No NID scan uploaded yet.</div>
            )}

            <div className="mt-5 space-y-3">
                <PhotoPicker file={file} onChange={setFile} label={url ? "Replace the NID scan" : "Add your NID scan"} />
                <Alert kind="error">{error}</Alert>
                <Alert kind="success">{success}</Alert>
                {file && (
                    <Button onClick={upload} loading={uploading} className="w-full">
                        <Upload /> {url ? "Replace NID scan" : "Upload NID scan"}
                    </Button>
                )}
            </div>
        </Card>
    );
}
