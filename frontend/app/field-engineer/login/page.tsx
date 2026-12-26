"use client";

import { HardHat } from "lucide-react";
import RoleLoginForm from "@/components/RoleLoginForm";
import type { SessionUser } from "@/lib/api";

export default function FieldEngineerLoginPage() {
    return (
        <RoleLoginForm
            role="field_engineer"
            endpoint="/field-engineer/login"
            icon={<HardHat />}
            title="Field engineer sign in"
            subtitle="See your repair jobs and report progress from the site."
            points={["Every job assigned to you, with the officer's instructions", "Upload before and after photos", "Mark a job resolved and the citizen is updated instantly"]}
            readSession={(data) => ({
                token: data.token as string,
                user: data.engineer as SessionUser,
            })}
            footer={<>Accounts are created by a city corporation admin.</>}
        />
    );
}
