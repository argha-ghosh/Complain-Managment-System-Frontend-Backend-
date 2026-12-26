"use client";

import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import { Check, MapPinned, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import type { RosterEntry } from "@/lib/types";
import { Alert, Avatar, Badge, Button, Card, CardTitle, EmptyState, Field, Input, PageHeader, PageShell } from "@/components/ui";
import { confirmDialog } from "@/components/feedback";

// The admin's zone roster: a simple list of who covers which zone.
// Backed by /admin/officers (the admin_zone_officer table), separate from zone officer accounts.
export default function ZoneRosterPage() {
    const me = useSessionUser();
    const [entries, setEntries] = useState<RosterEntry[] | null>(null);
    const [query, setQuery] = useState("");
    const [error, setError] = useState("");

    const load = useCallback((q: string) => {
        const request = q.trim()
            ? api.get<RosterEntry[]>("/admin/searchOfficer", { params: { name: q.trim() } })
            : api.get<RosterEntry[]>("/admin/officers");
        request
            .then((res) => {
                setEntries(res.data);
                setError("");
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not load the zone roster.")));
    }, []);

    // Search as you type, after a short pause
    useEffect(() => {
        const t = setTimeout(() => load(query), query ? 300 : 0);
        return () => clearTimeout(t);
    }, [query, load]);

    const zones = new Set(entries?.map((e) => e.zone.toLowerCase())).size;

    return (
        <PageShell>
            <PageHeader
                eyebrow="Administrator"
                icon={<MapPinned />}
                title="Zone roster"
                subtitle="Keep track of which officer covers which zone. This list is separate from officer accounts."
            />
            <div className="grid lg:grid-cols-5 gap-6 items-start">
                <Card className="lg:col-span-3">
                    <CardTitle icon={<MapPinned />} action={entries && <Badge>{entries.length} {entries.length === 1 ? "entry" : "entries"} · {zones} {zones === 1 ? "zone" : "zones"}</Badge>}>Roster</CardTitle>
                    <label className="relative block mb-4">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by officer or zone" className="pl-10" aria-label="Search the roster" />
                    </label>
                    <Alert kind="error">{error}</Alert>
                    {entries === null && !error && <EmptyState loading>Loading roster…</EmptyState>}
                    {entries?.length === 0 && (
                        <EmptyState icon={<MapPinned />}>{query ? `Nothing matches “${query}”.` : "The roster is empty. Add the first entry."}</EmptyState>
                    )}
                    <ul className="divide-y divide-slate-100 -my-2">
                        {entries?.map((e) => (
                            <RosterRow key={e.id} entry={e} onChanged={() => load(query)} onError={setError} />
                        ))}
                    </ul>
                </Card>

                <Card className="lg:col-span-2">
                    <CardTitle icon={<Plus />}>Add to roster</CardTitle>
                    <AddEntryForm adminId={me?.id ?? null} onAdded={() => load(query)} />
                </Card>
            </div>
        </PageShell>
    );
}

function RosterRow({ entry, onChanged, onError }: { entry: RosterEntry; onChanged: () => void; onError: (m: string) => void }) {
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState(entry.name);
    const [zone, setZone] = useState(entry.zone);
    const [busy, setBusy] = useState(false);

    function startEditing() {
        setBusy(true);
        // Fetch the latest copy before editing
        api.get<RosterEntry | null>(`/admin/getZoneOfficerby/${entry.id}`)
            .then((res) => {
                if (!res.data) {
                    onError("This entry no longer exists.");
                    onChanged();
                    return;
                }
                setName(res.data.name);
                setZone(res.data.zone);
                setEditing(true);
            })
            .catch((err) => onError(apiErrorMessage(err, "Could not open this entry.")))
            .finally(() => setBusy(false));
    }

    function save(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!name.trim() || !zone.trim()) return onError("Name and zone can't be empty.");
        setBusy(true);
        api.put(`/admin/officer/${entry.id}`, { name: name.trim(), zone: zone.trim() })
            .then(() => {
                setEditing(false);
                onChanged();
            })
            .catch((err) => onError(apiErrorMessage(err, "Could not save the entry.")))
            .finally(() => setBusy(false));
    }

    async function remove() {
        if (!(await confirmDialog({ title: `Remove ${entry.name}?`, message: `${entry.zone} will no longer list them in the zone roster.`, confirmLabel: "Remove", danger: true }))) return;
        setBusy(true);
        api.delete(`/admin/officer/${entry.id}`)
            .then(onChanged)
            .catch((err) => {
                onError(apiErrorMessage(err, "Could not remove the entry."));
                setBusy(false);
            });
    }

    if (editing) {
        return (
            <li className="py-3">
                <form onSubmit={save} className="flex flex-col sm:flex-row gap-2">
                    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Officer name" aria-label="Officer name" autoFocus />
                    <Input value={zone} onChange={(e) => setZone(e.target.value)} placeholder="Zone" aria-label="Zone" />
                    <div className="flex gap-2 shrink-0">
                        <Button type="submit" loading={busy} className="flex-1"><Check /> Save</Button>
                        <Button variant="secondary" onClick={() => setEditing(false)} aria-label="Cancel"><X /></Button>
                    </div>
                </form>
            </li>
        );
    }

    return (
        <li className="flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-3 min-w-0">
                <Avatar name={entry.name} />
                <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{entry.name}</p>
                    <p className="text-sm text-slate-500 truncate">
                        <Badge tone="sky">{entry.zone}</Badge>
                        {entry.admin?.name && <span className="ml-2 text-xs">added by {entry.admin.name}</span>}
                    </p>
                </div>
            </div>
            <div className="flex gap-1.5 shrink-0">
                <Button variant="ghost" onClick={startEditing} loading={busy && !editing} aria-label={`Edit ${entry.name}`}><Pencil /></Button>
                <Button variant="ghost" onClick={remove} aria-label={`Remove ${entry.name}`} className="!text-red-600 hover:!bg-red-50"><Trash2 /></Button>
            </div>
        </li>
    );
}

function AddEntryForm({ adminId, onAdded }: { adminId: number | null; onAdded: () => void }) {
    const [name, setName] = useState("");
    const [zone, setZone] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);

    function submit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        setSuccess("");
        if (!name.trim() || !zone.trim()) return setError("Enter the officer's name and the zone.");
        if (!adminId) return setError("Your session has expired. Sign in again.");
        setSaving(true);
        api.post("/admin/createOfficer", { adminId, name: name.trim(), zone: zone.trim() })
            .then(() => {
                setSuccess(`${name.trim()} added to ${zone.trim()}.`);
                setName("");
                setZone("");
                onAdded();
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not add the entry.")))
            .finally(() => setSaving(false));
    }

    return (
        <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label="Officer name">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rahim Uddin" />
            </Field>
            <Field label="Zone" hint="e.g. Zone 3 — Mirpur">
                <Input value={zone} onChange={(e) => setZone(e.target.value)} placeholder="Zone name" />
            </Field>
            <Alert kind="error">{error}</Alert>
            <Alert kind="success">{success}</Alert>
            <Button type="submit" loading={saving} className="w-full"><Plus /> Add to roster</Button>
        </form>
    );
}
