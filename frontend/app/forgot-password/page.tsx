import type { Metadata } from "next";
import ForgotPasswordForm from "@/components/ForgotPasswordForm";
import { ROLE_HOME, type Role } from "@/lib/roles";

export const metadata: Metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ role?: string | string[] }> }) {
    const { role } = await searchParams;
    const initialRole: Role = typeof role === "string" && role in ROLE_HOME ? (role as Role) : "citizen";
    return <ForgotPasswordForm initialRole={initialRole} />;
}
