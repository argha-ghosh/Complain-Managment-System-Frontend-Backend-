// Server-only helper (uses next/headers)
import { cookies } from "next/headers";

const API_URL = process.env.NEXT_PUBLIC_API_ENDPOINT || "http://localhost:3000";

/**
 * GET a backend endpoint from a Server Component, using the JWT
 * stored in the `token` cookie. Returns null on any failure.
 */
export async function serverGet<T>(path: string): Promise<T | null> {
    const token = (await cookies()).get("token")?.value;
    try {
        const res = await fetch(`${API_URL}${path}`, {
            cache: "no-store",
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) return null;
        return (await res.json()) as T;
    } catch {
        return null;
    }
}
