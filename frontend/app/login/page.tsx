import type { Metadata } from "next";
import SignInForm from "@/components/SignInForm";
import { ROLE_HOME, type Role } from "@/lib/roles";

export const metadata: Metadata = { title: "Sign in" };

// One sign-in page for every role; /login?role=admin preselects a role
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ role?: string | string[] }> }) {
    const { role } = await searchParams;
    const initialRole: Role = typeof role === "string" && role in ROLE_HOME ? (role as Role) : "citizen";
    return <SignInForm key={initialRole} initialRole={initialRole} />;
}
