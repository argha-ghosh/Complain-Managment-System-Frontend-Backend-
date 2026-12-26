"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import api, { apiErrorMessage, clearSession, getSessionUser } from "@/lib/api";
import { Button } from "@/components/ui";

export default function DeleteOfficerButton({ id }: { id: string }) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    function handleDelete() {
        if (!confirm("Delete this officer? This can't be undone.")) return;
        setLoading(true);
        api.delete(`/zone-officer/delete-zone-officer/${id}`)
            .then(() => {
                // Deleted your own account → log out
                if (String(getSessionUser()?.id) === id) {
                    clearSession();
                    window.location.href = "/login?role=zone_officer";
                    return;
                }
                router.push("/ZoneOfficer");
                router.refresh();
            })
            .catch((error) => {
                alert(apiErrorMessage(error, "Failed to delete officer. Please try again."));
                setLoading(false);
            });
    }

    return (
        <Button variant="danger" onClick={handleDelete} loading={loading}>
            {!loading && <Trash2 />} Delete
        </Button>
    );
}
