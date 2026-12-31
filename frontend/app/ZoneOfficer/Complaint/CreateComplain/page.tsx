"use client";

import z from "zod";
import { useState, SyntheticEvent } from "react";
import Link from "next/link";
import { FilePlus2, ListChecks } from "lucide-react";
import { Alert, Button, ButtonLink, Card, Field, Input, PageHeader, PageShell, TextArea } from "@/components/ui";
import api, { apiErrorMessage } from "@/lib/api";

const ZoneOfficerHomeSchema = z.object({
    zoneName: z
        .string()
        .min(1, "Zone name is required")
        .max(25, "Zone name cannot exceed 25 characters")
        .regex(/^[a-zA-Z\s]+$/, "Zone name must contain only letters"),
    areaName: z
        .string()
        .min(1, "Area name is required")
        .max(25, "Area name cannot exceed 25 characters")
        .regex(/^[a-zA-Z\s]+$/, "Area name must contain only letters"),
    description: z
        .string()
        .min(1, "Description is required")
        .max(100, "Description cannot exceed 100 characters")
        .regex(
            /^[a-zA-Z0-9\s.,!?]+$/,
            "Description can only contain letters, numbers, spaces and . , ! ?",
        ),
    // Status and officer are not sent: the backend files every report as "Pending"
    // under the signed-in officer
});

export default function ZoneOfficerHomeForm() {
    const [zoneName, setZoneName] = useState<string>("");
    const [areaName, setAreaName] = useState<string>("");
    const [description, setDescription] = useState<string>("");
    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");
    const [loading, setLoading] = useState<boolean>(false);

    const handleSubmit = (e: SyntheticEvent<HTMLFormElement>): void => {
        e.preventDefault();
        setError("");
        setSuccess("");

        const result = ZoneOfficerHomeSchema.safeParse({
            zoneName,
            areaName,
            description,
        });

        if (!result.success) {
            setError(result.error.issues[0]?.message || "Validation error");
            return;
        }

        // Axios Call — POST /zone-officer/create-complaint
        setLoading(true);
        api
            .post("/zone-officer/create-complaint", result.data)
            .then(() => {
                setSuccess("Field report saved with status Pending.");
                setZoneName("");
                setAreaName("");
                setDescription("");
            })
            .catch((error) => {
                console.error(error);
                setError(apiErrorMessage(error, "Failed to create complaint. Please try again."));
            })
            .finally(() => setLoading(false));
    };

    return (
        <PageShell width="max-w-3xl">
            <PageHeader
                eyebrow="Zone officer"
                icon={<FilePlus2 />}
                title="Log a field report"
                subtitle="Record a road or drainage problem you found during your rounds."
                action={<ButtonLink href="/ZoneOfficer/Complaint/EditComplain" variant="secondary"><ListChecks /> My reports</ButtonLink>}
            />
            <Card className="sm:!p-8">
                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                    <div className="grid sm:grid-cols-2 gap-4">
                        <Field label="Zone name" hint="Letters only, up to 25">
                            <Input value={zoneName} onChange={(e) => setZoneName(e.target.value)} placeholder="e.g. Mirpur" maxLength={25} />
                        </Field>
                        <Field label="Area name" hint="Letters only, up to 25">
                            <Input value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="e.g. Section Ten" maxLength={25} />
                        </Field>
                    </div>
                    <Field label="Description" hint={`${description.length}/100 characters`}>
                        <TextArea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="What's wrong and where exactly?"
                            rows={4}
                            maxLength={100}
                        />
                    </Field>
                    <Field label="Status" hint="The report is filed under your name">
                        <div className="h-11 flex items-center gap-2 rounded-xl bg-slate-50 ring-1 ring-slate-200 px-4 text-sm text-slate-500">
                            <span className="w-2 h-2 rounded-full bg-amber-500" /> Pending (set automatically)
                        </div>
                    </Field>
                    <Alert kind="error">{error}</Alert>
                    <Alert kind="success">
                        {success}
                        {success && <> <Link href="/ZoneOfficer/Complaint/EditComplain" className="font-semibold underline">See my reports</Link></>}
                    </Alert>
                    <div className="flex justify-end">
                        <Button type="submit" loading={loading} className="w-full sm:w-auto">
                            {loading ? "Saving…" : "Save report"}
                        </Button>
                    </div>
                </form>
            </Card>
        </PageShell>
    );
}
