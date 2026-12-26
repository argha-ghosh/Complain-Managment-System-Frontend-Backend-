"use client";

import Link from "next/link";
import { House } from "lucide-react";
import RoleLoginForm from "@/components/RoleLoginForm";
import type { SessionUser } from "@/lib/api";

export default function CitizenLoginPage() {
    return (
        <RoleLoginForm
            role="citizen"
            endpoint="/citizen/login"
            icon={<House />}
            title="Welcome back"
            subtitle="Sign in to report problems and follow their repair."
            points={["Report potholes, broken roads and blocked drains with a photo", "Follow every step from Pending to Resolved", "Rate the repair once it's done"]}
            readSession={(data) => ({
                token: data.token as string,
                user: data.citizen as SessionUser,
            })}
            footer={
                <>
                    New here?{" "}
                    <Link href="/citizen/register">
                        Create a citizen account
                    </Link>
                </>
            }
        />
    );
}
