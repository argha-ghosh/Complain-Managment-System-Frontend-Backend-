"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import api, { apiErrorMessage, clearSession, getSessionUser } from "@/lib/api";
import { Button } from "@/components/ui";
import { confirmDialog, toast } from "@/components/feedback";

export default function DeleteOfficerButton({ id }: { id: string }) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    async function handleDelete() {
        if (!(await confirmDialog({ title: "Delete this officer?", message: "Their account and the complaints they filed are deleted. This cannot be undone.", confirmLabel: "Delete officer", danger: true }))) return;
        setLoading(true);
        api.delete(`/zone-officer/delete-zone-officer/${id}`)
            .then(() => {
                // Deleted your own account → log out
                if (String(getSessionUser()?.id) === id) {
                    clearSession();
                    router.replace("/login?role=zone_officer");
                    router.refresh();
                    return;
                }
                router.push("/ZoneOfficer");
                router.refresh();
            })
            .catch((error) => {
                toast.error(apiErrorMessage(error, "Failed to delete officer. Please try again."));
                setLoading(false);
            });
    }

    return (
        <Button variant="danger" onClick={handleDelete} loading={loading}>
            {!loading && <Trash2 />} Delete
        </Button>
    );
}
