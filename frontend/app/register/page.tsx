import type { Metadata } from "next";
import RegisterForm from "@/components/RegisterForm";
import { ROLE_HOME, type Role } from "@/lib/roles";

export const metadata: Metadata = { title: "Create an account" };

// One sign-up page for every role; /register?role=zone_officer preselects a role
export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ role?: string | string[] }> }) {
    const { role } = await searchParams;
    const initialRole: Role = typeof role === "string" && role in ROLE_HOME ? (role as Role) : "citizen";
    return <RegisterForm key={initialRole} initialRole={initialRole} />;
}
