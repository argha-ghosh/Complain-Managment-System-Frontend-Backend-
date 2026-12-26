"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import api, { apiErrorMessage } from "@/lib/api";
import AdminForm from "@/components/AdminForm";
import { KeyRound } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import { Alert } from "@/components/ui";

// First-run page: creates the very first admin account. The backend refuses once one exists.
export default function AdminSetupPage() {
    const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
    const [done, setDone] = useState(false);

    useEffect(() => {
        api.get<{ needsSetup: boolean }>("/admin/setup-status")
            .then((res) => setNeedsSetup(res.data.needsSetup))
            .catch(() => setNeedsSetup(null));
    }, []);

    return (
        <AuthShell
            wide
            icon={<KeyRound />}
            eyebrow="First-time setup"
            title="Create the first admin"
            subtitle="This page works only once. After that, admins add each other from the dashboard."
            points={["Admins add zone officers and field engineers", "Admins see and assign every citizen complaint", "Use an official @citycorporation.bd email"]}
        >
                {needsSetup === false && !done ? (
                    <Alert kind="info">
                        Setup is already done.{" "}
                        <Link href="/admin/login" className="font-semibold underline">Go to admin login</Link>
                    </Alert>
                ) : done ? (
                    <Alert kind="success">
                        Admin account created.{" "}
                        <Link href="/admin/login" className="font-semibold underline">Log in now</Link>
                    </Alert>
                ) : (
                    <AdminForm
                        submitLabel="Create First Admin"
                        onSubmit={(values) =>
                            api.post("/admin/setup", values)
                                .then(() => { setDone(true); return "Admin account created."; })
                                .catch((err) => Promise.reject(apiErrorMessage(err, "Setup failed.")))
                        }
                    />
                )}
        </AuthShell>
    );
}
