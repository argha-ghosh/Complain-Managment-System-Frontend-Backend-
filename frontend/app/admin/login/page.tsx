"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Landmark } from "lucide-react";
import RoleLoginForm from "@/components/RoleLoginForm";
import api from "@/lib/api";

export default function AdminLoginPage() {
    const [needsSetup, setNeedsSetup] = useState(false);

    useEffect(() => {
        api.get<{ needsSetup: boolean }>("/admin/setup-status")
            .then((res) => setNeedsSetup(res.data.needsSetup))
            .catch(() => setNeedsSetup(false));
    }, []);

    return (
        <RoleLoginForm
            role="admin"
            endpoint="/admin/signin"
            icon={<Landmark />}
            title="Administrator sign in"
            subtitle="Manage the people and complaints of the city corporation."
            points={["Add zone officers, field engineers and admins", "See and assign every citizen complaint", "Email any officer, engineer or citizen"]}
            emailPlaceholder="name@citycorporation.bd"
            // Admin sign-in returns { access_token, id, name } — no email
            readSession={(data, email) => ({
                token: data.access_token as string,
                user: { id: data.id as number, name: data.name as string, email },
            })}
            footer={
                needsSetup ? (
                    <>
                        No admin account exists yet.{" "}
                        <Link href="/admin/setup">Create the first admin</Link>
                    </>
                ) : (
                    <>New admins are added by an existing admin.</>
                )
            }
        />
    );
}
