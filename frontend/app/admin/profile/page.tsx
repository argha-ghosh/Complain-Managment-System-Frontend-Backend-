"use client";

import { useCallback, useEffect, useState, type ReactNode, type SyntheticEvent } from "react";
import { Building2, Camera, Hash, KeyRound, Mail, MapPin, Pencil, Phone, UserRound } from "lucide-react";
import api, { apiErrorMessage, updateSessionUser } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import type { Admin } from "@/lib/types";
import PhotoPicker from "@/components/PhotoPicker";
import { DetailList, DetailRow, ProfileHero, useAuthedImage } from "@/components/profileKit";
import { Alert, Button, Card, CardTitle, EmptyState, Field, Input, PageShell, Select } from "@/components/ui";
import AccountPanel from "@/components/AccountPanel";

export default function AdminProfilePage() {
    const me = useSessionUser();
    const [admin, setAdmin] = useState<Admin | null>(null);
    const [error, setError] = useState("");
    const [photoVersion, setPhotoVersion] = useState(0);
    const { url: photo } = useAuthedImage(admin?.filename ? `/admin/getimage/${encodeURIComponent(admin.filename)}` : null, photoVersion);

    const load = useCallback(() => {
        if (!me) return;
        api.get<Admin>(`/admin/getAdminby/${me.id}`)
            .then((res) => setAdmin(res.data))
            .catch((err) => setError(apiErrorMessage(err, "Could not load your profile.")));
    }, [me]);

    useEffect(load, [load]);

    if (!admin) {
        return (
            <PageShell width="max-w-5xl">
                {error ? <Alert kind="error">{error}</Alert> : <EmptyState loading>Loading your profile…</EmptyState>}
            </PageShell>
        );
    }

    return (
        <PageShell width="max-w-5xl">
            <ProfileHero
                name={admin.name}
                role="Admin"
                photo={photo}
                meta={<span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />{admin.email}</span>}
            />
            <div className="mt-6 grid lg:grid-cols-2 gap-6 items-start">
                <div className="space-y-6">
                    <DetailsCard admin={admin} onSaved={load} />
                    <PhoneCard admin={admin} onSaved={load} />
                    <PasswordCard adminId={admin.id} />
                </div>
                <div className="space-y-6">
                    <PhotoCard hasPhoto={!!admin.filename} onSaved={() => { load(); setPhotoVersion((v) => v + 1); }} />
                    <OfficeCard admin={admin} onSaved={load} />
                </div>
            </div>
            <div className="mt-6">
                <AccountPanel />
            </div>
        </PageShell>
    );
}

/** Card with a read view and an edit form, toggled by an Edit button. */
function EditableCard({ icon, title, editing, onEdit, view, form }: { icon: ReactNode; title: string; editing: boolean; onEdit: () => void; view: ReactNode; form: ReactNode }) {
    return (
        <Card>
            <CardTitle icon={icon} action={!editing && <Button variant="ghost" onClick={onEdit}><Pencil /> Edit</Button>}>{title}</CardTitle>
            {editing ? form : view}
        </Card>
    );
}

function FormButtons({ saving, onCancel, label = "Save changes" }: { saving: boolean; onCancel: () => void; label?: string }) {
    return (
        <div className="flex gap-2 justify-end">
            <Button variant="secondary" onClick={onCancel}>Cancel</Button>
            <Button type="submit" loading={saving}>{label}</Button>
        </div>
    );
}

/* ── Name and gender: PUT /admin/update/:id ─────────────────────────── */

function DetailsCard({ admin, onSaved }: { admin: Admin; onSaved: () => void }) {
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState(admin.name);
    const [gender, setGender] = useState(admin.gender);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);

    function save(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        if (!name.trim()) return setError("Name can't be empty.");
        setSaving(true);
        api.put(`/admin/update/${admin.id}`, { name: name.trim(), gender })
            .then(() => {
                updateSessionUser({ name: name.trim() });
                setEditing(false);
                setSuccess("Details saved.");
                onSaved();
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not save your details.")))
            .finally(() => setSaving(false));
    }

    return (
        <EditableCard
            icon={<UserRound />}
            title="Personal details"
            editing={editing}
            onEdit={() => { setName(admin.name); setGender(admin.gender); setError(""); setSuccess(""); setEditing(true); }}
            view={
                <>
                    <Alert kind="success">{success}</Alert>
                    <DetailList>
                        <DetailRow icon={<Hash />} label="Admin ID" value={`#${admin.id}`} />
                        <DetailRow icon={<UserRound />} label="Name" value={admin.name} />
                        <DetailRow icon={<UserRound />} label="Gender" value={<span className="capitalize">{admin.gender}</span>} />
                        <DetailRow icon={<Mail />} label="Email" value={admin.email} />
                    </DetailList>
                </>
            }
            form={
                <form onSubmit={save} className="space-y-4" noValidate>
                    <Field label="Full name"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
                    <Field label="Gender">
                        <Select value={gender} onChange={(e) => setGender(e.target.value)}>
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                        </Select>
                    </Field>
                    <p className="text-xs text-slate-400">Your email is your sign-in name and can&apos;t be changed here.</p>
                    <Alert kind="error">{error}</Alert>
                    <FormButtons saving={saving} onCancel={() => setEditing(false)} />
                </form>
            }
        />
    );
}

/* ── Phone: PATCH /admin/partialupdate/:id ───────────────────────────── */

function PhoneCard({ admin, onSaved }: { admin: Admin; onSaved: () => void }) {
    const [editing, setEditing] = useState(false);
    const [phone, setPhone] = useState(admin.phone_number);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);

    function save(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        if (!/^01[0-9]{9}$/.test(phone)) return setError("Phone must start with 01 and be 11 digits.");
        setSaving(true);
        api.patch(`/admin/partialupdate/${admin.id}`, { phone_number: phone })
            .then(() => {
                setEditing(false);
                setSuccess("Phone number updated.");
                onSaved();
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not update your phone number.")))
            .finally(() => setSaving(false));
    }

    return (
        <EditableCard
            icon={<Phone />}
            title="Phone"
            editing={editing}
            onEdit={() => { setPhone(admin.phone_number); setError(""); setSuccess(""); setEditing(true); }}
            view={
                <>
                    <Alert kind="success">{success}</Alert>
                    <DetailList><DetailRow icon={<Phone />} label="Phone number" value={admin.phone_number} /></DetailList>
                </>
            }
            form={
                <form onSubmit={save} className="space-y-4" noValidate>
                    <Field label="Phone number"><Input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} maxLength={11} inputMode="numeric" placeholder="01XXXXXXXXX" autoFocus /></Field>
                    <Alert kind="error">{error}</Alert>
                    <FormButtons saving={saving} onCancel={() => setEditing(false)} />
                </form>
            }
        />
    );
}

/* ── Password: PUT /admin/update/:id with only the password ─────────── */

function PasswordCard({ adminId }: { adminId: number }) {
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);

    function save(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        setSuccess("");
        if (password.length < 6 || !/[A-Z]/.test(password)) return setError("Use at least 6 characters with one uppercase letter.");
        if (password !== confirm) return setError("The two passwords don't match.");
        setSaving(true);
        api.put(`/admin/update/${adminId}`, { password })
            .then(() => {
                setPassword("");
                setConfirm("");
                setSuccess("Password changed. Use it next time you sign in.");
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not change your password.")))
            .finally(() => setSaving(false));
    }

    return (
        <Card>
            <CardTitle icon={<KeyRound />}>Change password</CardTitle>
            <form onSubmit={save} className="space-y-4" noValidate>
                <div className="grid sm:grid-cols-2 gap-4">
                    <Field label="New password"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></Field>
                    <Field label="Repeat it"><Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></Field>
                </div>
                <p className="text-xs text-slate-400">At least 6 characters, including one uppercase letter.</p>
                <Alert kind="error">{error}</Alert>
                <Alert kind="success">{success}</Alert>
                <div className="flex justify-end"><Button type="submit" loading={saving} disabled={!password}>Change password</Button></div>
            </form>
        </Card>
    );
}

/* ── Photo: POST /admin/photo ───────────────────────────────────────── */

function PhotoCard({ hasPhoto, onSaved }: { hasPhoto: boolean; onSaved: () => void }) {
    const [file, setFile] = useState<File | null>(null);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);

    function upload() {
        if (!file) return;
        setError("");
        setSuccess("");
        if (file.size > 5_000_000) return setError("The photo must be under 5 MB.");
        const data = new FormData();
        data.append("file", file);
        setSaving(true);
        api.post("/admin/photo", data)
            .then(() => {
                setFile(null);
                setSuccess("Photo updated.");
                onSaved();
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not upload the photo. Use a JPG, PNG or WebP under 5 MB.")))
            .finally(() => setSaving(false));
    }

    return (
        <Card>
            <CardTitle icon={<Camera />}>Profile photo</CardTitle>
            <div className="space-y-3">
                <PhotoPicker file={file} onChange={setFile} label={hasPhoto ? "Choose a new photo" : "Add a profile photo"} />
                <p className="text-xs text-slate-400">JPG, PNG or WebP, under 5 MB.</p>
                <Alert kind="error">{error}</Alert>
                <Alert kind="success">{success}</Alert>
                {file && <Button onClick={upload} loading={saving} className="w-full"><Camera /> {hasPhoto ? "Replace photo" : "Upload photo"}</Button>}
            </div>
        </Card>
    );
}

/* ── Office profile: POST /admin/createProfile, then PUT /admin/profile ── */

function OfficeCard({ admin, onSaved }: { admin: Admin; onSaved: () => void }) {
    const profile = admin.profile ?? null;
    const [editing, setEditing] = useState(false);
    const [department, setDepartment] = useState("");
    const [address, setAddress] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);

    function startEditing() {
        setDepartment(profile?.department ?? "");
        setAddress(profile?.address ?? "");
        setError("");
        setSuccess("");
        setEditing(true);
    }

    function save(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        if (!department.trim() && !address.trim()) return setError("Fill in at least one field.");
        const body = { department: department.trim(), address: address.trim() };
        setSaving(true);
        const request = profile ? api.put("/admin/profile", body) : api.post("/admin/createProfile", { adminId: admin.id, ...body });
        request
            .then(() => {
                setEditing(false);
                setSuccess(profile ? "Office details updated." : "Office details added.");
                onSaved();
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not save your office details.")))
            .finally(() => setSaving(false));
    }

    const form = (
        <form onSubmit={save} className="space-y-4" noValidate>
            <Field label="Department"><Input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="e.g. Engineering Division" autoFocus /></Field>
            <Field label="Office address"><Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. Nagar Bhaban, Gulistan, Dhaka" /></Field>
            <Alert kind="error">{error}</Alert>
            <FormButtons saving={saving} onCancel={() => setEditing(false)} label={profile ? "Save changes" : "Add office details"} />
        </form>
    );

    if (!profile && !editing) {
        return (
            <Card>
                <CardTitle icon={<Building2 />}>Office</CardTitle>
                <EmptyState icon={<Building2 />}>
                    Add your department and office address so others know where to reach you.
                    <div className="mt-4"><Button onClick={startEditing}>Add office details</Button></div>
                </EmptyState>
            </Card>
        );
    }

    return (
        <EditableCard
            icon={<Building2 />}
            title="Office"
            editing={editing}
            onEdit={startEditing}
            view={
                <>
                    <Alert kind="success">{success}</Alert>
                    <DetailList>
                        <DetailRow icon={<Building2 />} label="Department" value={profile?.department} />
                        <DetailRow icon={<MapPin />} label="Address" value={profile?.address} />
                    </DetailList>
                </>
            }
            form={form}
        />
    );
}
