"use client";

import { useState, useEffect } from "react";
import { FilePlus2, MapPin, Search, Trash2 } from "lucide-react";
import { Alert, Button, ButtonLink, Card, EmptyState, Field, Input, PageHeader, PageShell, Select, StatusBadge } from "@/components/ui";
import api, { apiErrorMessage } from "@/lib/api";
import { useSessionUser } from "@/lib/useSession";
import { confirmDialog } from "@/components/feedback";

type Complaint = {
    complaintId: number;
    zoneOfficerId?: number;
    zoneName?: string;
    areaName?: string;
    description?: string;
    status?: string;
};

export default function Complaints() {
    // Defaults to the logged-in officer until something is typed
    const me = useSessionUser();
    const [typedOfficerId, setOfficerId] = useState<number | null>(null);
    const officerId = typedOfficerId ?? me?.id ?? 0;
    const [jsonData, setJsonData] = useState<Complaint[] | null>(null);
    const [fetchError, setFetchError] = useState<string>("");
    const [selectedStatus, setSelectedStatus] = useState<{ [key: number]: string }>({});
    const [patchSuccess, setPatchSuccess] = useState<string>("");
    const [patchError, setPatchError] = useState<string>("");
    const [deleteSuccess, setDeleteSuccess] = useState<string>("");
    const [deleteError, setDeleteError] = useState<string>("");

    // GET /zone-officer/officer/:officerId/complaints
    function loadComplaints(id: number) {
        return api.get<Complaint[]>(`/zone-officer/officer/${id}/complaints`)
            .then((res) => setJsonData(res.data));
    }

    // Load the logged-in officer's complaints on first visit
    useEffect(() => {
        if (!me?.id) return;
        api.get<Complaint[]>(`/zone-officer/officer/${me.id}/complaints`)
            .then((res) => setJsonData(res.data))
            .catch((err) => setFetchError(apiErrorMessage(err, "Failed to fetch complaints.")));
    }, [me?.id]);

    function fetchComplaints(e: React.SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setFetchError("");
        setJsonData(null);
        setPatchSuccess("");
        setPatchError("");
        setDeleteSuccess("");
        setDeleteError("");

        if (officerId <= 0) {
            setFetchError("Please enter a valid Officer ID.");
            return;
        }

        loadComplaints(officerId)
            .catch((error) => {
                console.error(error);
                setFetchError(apiErrorMessage(error, "Failed to fetch complaints. Please check the Officer ID."));
            });
    }

    // Axios Call — PATCH /zone-officer/update-complaint/:id
    function updateStatus(complaintId: number) {
        setPatchSuccess("");
        setPatchError("");

        const status = selectedStatus[complaintId] ?? jsonData?.find((c) => c.complaintId === complaintId)?.status;
        if (!status) {
            setPatchError("Please select a status first.");
            return;
        }

        api.patch(`/zone-officer/update-complaint/${complaintId}`, { status })
            .then(() => {
                setPatchSuccess(`Report #${complaintId} is now "${status}".`);
                return loadComplaints(officerId);
            })
            .catch((error) => {
                console.error(error);
                setPatchError(apiErrorMessage(error, "Failed to update status. Please try again."));
            });
    }

    // Axios Call — DELETE /zone-officer/delete-complaint/:id
    async function deleteComplaint(complaintId: number) {
        setDeleteSuccess("");
        setDeleteError("");

        if (!(await confirmDialog({ title: `Delete report #${complaintId}?`, message: "This cannot be undone.", confirmLabel: "Delete", danger: true }))) return;

        api.delete(`/zone-officer/delete-complaint/${complaintId}`)
            .then(() => {
                setDeleteSuccess(`Report #${complaintId} was deleted.`);
                return loadComplaints(officerId);
            })
            .catch((error) => {
                console.error(error);
                setDeleteError(apiErrorMessage(error, "Failed to delete complaint. Please try again."));
            });
    }

    const message = patchSuccess || deleteSuccess;
    const problem = fetchError || patchError || deleteError;

    return (
        <PageShell width="max-w-4xl">
            <PageHeader
                eyebrow="Zone officer"
                icon={<MapPin />}
                title="Field reports"
                subtitle="Update or remove your own reports. You can view a colleague's by their officer ID."
                action={<ButtonLink href="/ZoneOfficer/Complaint/CreateComplain"><FilePlus2 /> New report</ButtonLink>}
            />

            <Card className="mb-6 !p-4">
                <form onSubmit={fetchComplaints} className="flex flex-wrap items-end gap-3">
                    <div className="flex-1 min-w-48">
                        <Field label="Officer ID" hint={me?.id === officerId ? "Showing your own reports" : undefined}>
                            <Input type="number" min={1} value={officerId || ""} onChange={(e) => setOfficerId(Number(e.target.value))} />
                        </Field>
                    </div>
                    <Button type="submit" variant="secondary" className={me?.id === officerId ? "mb-5" : ""}>
                        <Search /> Show reports
                    </Button>
                </form>
            </Card>

            <div className="space-y-3 mb-6">
                <Alert kind="error">{problem}</Alert>
                <Alert kind="success">{message}</Alert>
            </div>

            {jsonData === null ? (
                !problem && <Card><EmptyState loading>Loading reports…</EmptyState></Card>
            ) : jsonData.length === 0 ? (
                <Card>
                    <EmptyState icon={<MapPin />}>No field reports for officer #{officerId} yet.</EmptyState>
                </Card>
            ) : (
                <ul className="space-y-4">
                    {jsonData.map((item) => (
                        <li key={item.complaintId}>
                            <Card className="!p-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-slate-400">Report #{item.complaintId} · Officer #{item.zoneOfficerId}</p>
                                        <h3 className="mt-1 font-bold text-slate-900 flex items-center gap-1.5">
                                            <MapPin className="w-4 h-4 text-brand-600" /> {item.zoneName} · {item.areaName}
                                        </h3>
                                        <p className="mt-2 text-sm text-slate-600">{item.description}</p>
                                    </div>
                                    <StatusBadge status={item.status} />
                                </div>
                                {/* Colleagues' reports are view-only */}
                                {item.zoneOfficerId === me?.id && (
                                    <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                                        <Select
                                            aria-label={`Status for report ${item.complaintId}`}
                                            value={selectedStatus[item.complaintId] || item.status}
                                            onChange={(e) => setSelectedStatus((prev) => ({ ...prev, [item.complaintId]: e.target.value }))}
                                            className="w-44"
                                        >
                                            <option value="Pending">Pending</option>
                                            <option value="In Progress">In Progress</option>
                                            <option value="Resolved">Resolved</option>
                                            <option value="Rejected">Rejected</option>
                                        </Select>
                                        <Button onClick={() => updateStatus(item.complaintId)}>Update status</Button>
                                        <Button variant="danger" onClick={() => deleteComplaint(item.complaintId)} className="ml-auto">
                                            <Trash2 /> Delete
                                        </Button>
                                    </div>
                                )}
                            </Card>
                        </li>
                    ))}
                </ul>
            )}
        </PageShell>
    );
}
