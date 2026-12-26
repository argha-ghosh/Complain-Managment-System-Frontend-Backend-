"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import RoleLoginForm from "@/components/RoleLoginForm";
import type { SessionUser } from "@/lib/api";

// Zone officer accounts use Gmail addresses (the OTP is sent there)
const GMAIL = /^[a-zA-Z0-9._+-]+@gmail\.com$/;

export default function ZoneOfficerLoginPage() {
    return (
        <RoleLoginForm
            role="zone_officer"
            endpoint="/auth/login"
            icon={<ShieldCheck />}
            title="Zone officer sign in"
            subtitle="Review complaints in your zone and send engineers to fix them."
            points={["Every citizen complaint in one searchable list", "Assign field engineers with instructions", "Log your own field reports"]}
            emailPlaceholder="yourname@gmail.com"
            validate={(email) => (GMAIL.test(email) ? null : "Email must be a valid Gmail address.")}
            readSession={(data) => ({
                token: data.access_token as string,
                user: data.user as SessionUser,
            })}
            footer={
                <>
                    Don&apos;t have an account? <Link href="/ZoneOfficer/SignUp">Sign up as an officer</Link>
                </>
            }
        />
    );
}
