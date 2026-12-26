"use client";

import { useState, type ReactNode, type SyntheticEvent } from "react";
import { Eye, EyeOff, LogIn } from "lucide-react";
import api, { apiErrorMessage, saveSession, ROLE_HOME, ROLE_LABEL, type Role, type SessionUser } from "@/lib/api";
import AuthShell from "@/components/AuthShell";
import { Alert, Button, Field, Input } from "@/components/ui";

type Props = {
    role: Role;
    endpoint: string;
    title: string;
    subtitle: string;
    icon: ReactNode;
    points?: string[];
    emailPlaceholder?: string;
    /** Optional extra check before calling the backend; return an error message or null */
    validate?: (email: string, password: string) => string | null;
    /** Turn the backend's login response into a token + user */
    readSession: (data: Record<string, unknown>, email: string) => { token: string; user: SessionUser };
    footer?: ReactNode;
};

export default function RoleLoginForm({ role, endpoint, title, subtitle, icon, points, emailPlaceholder, validate, readSession, footer }: Props) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        const trimmed = email.trim();
        if (!trimmed || !password) {
            setError("Email and password are required.");
            return;
        }
        const problem = validate?.(trimmed, password);
        if (problem) {
            setError(problem);
            return;
        }
        setLoading(true);
        api.post(endpoint, { email: trimmed, password })
            .then((res) => {
                const { token, user } = readSession(res.data, trimmed);
                saveSession(token, user, role);
                window.location.href = ROLE_HOME[role];
            })
            .catch((err) => {
                setError(apiErrorMessage(err, "Invalid email or password."));
                setLoading(false);
            });
    }

    return (
        <AuthShell icon={icon} eyebrow={`${ROLE_LABEL[role]} portal`} title={title} subtitle={subtitle} points={points} footer={footer}>
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <Field label="Email">
                    <Input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={emailPlaceholder ?? "you@example.com"}
                        autoComplete="email"
                        autoFocus
                    />
                </Field>
                <Field label="Password">
                    <div className="relative">
                        <Input
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter your password"
                            autoComplete="current-password"
                            className="pr-12"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                            aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>
                </Field>
                <Alert kind="error">{error}</Alert>
                <Button type="submit" loading={loading} className="w-full">
                    {!loading && <LogIn />}
                    {loading ? "Signing in…" : "Sign in"}
                </Button>
            </form>
        </AuthShell>
    );
}
