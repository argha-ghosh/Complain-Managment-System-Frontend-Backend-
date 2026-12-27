"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, MailCheck, XCircle } from "lucide-react";
import api, { apiErrorMessage, getSessionRole, ROLE_HOME } from "@/lib/api";
import AuthShell from "@/components/AuthShell";
import { ButtonLink, Spinner } from "@/components/ui";

type State = { kind: "working" } | { kind: "done"; message: string; next: string } | { kind: "failed"; message: string; next: string };

function nextPage() {
    const role = getSessionRole();
    return role ? ROLE_HOME[role] : "/login?role=citizen";
}

export default function VerifyEmail({ token }: { token: string }) {
    const [state, setState] = useState<State>(token ? { kind: "working" } : { kind: "failed", message: "This link is incomplete. Open the newest email we sent.", next: "/login?role=citizen" });
    const ran = useRef(false);

    useEffect(() => {
        // Tokens work once: don't send it twice in development's double render
        if (!token || ran.current) return;
        ran.current = true;
        api.post<{ message: string }>("/account/verify-email", { token })
            .then((res) => setState({ kind: "done", message: res.data.message, next: nextPage() }))
            .catch((err) => setState({ kind: "failed", message: apiErrorMessage(err, "This link has expired or was already used."), next: nextPage() }));
    }, [token]);

    const next = state.kind === "working" ? "/" : state.next;
    const signedIn = next !== "/login?role=citizen";

    return (
        <AuthShell icon={<MailCheck />} eyebrow="Citizen account" title="Confirm your email" subtitle="Confirming lets you report problems and get updates by email.">
            <div className="text-center space-y-4 py-4" aria-live="polite">
                {state.kind === "working" && (
                    <>
                        <Spinner className="mx-auto w-8 h-8" />
                        <p className="text-slate-600">Confirming…</p>
                    </>
                )}
                {state.kind === "done" && (
                    <>
                        <CheckCircle2 className="mx-auto w-12 h-12 text-brand-600" />
                        <h2 className="text-xl font-bold">Email confirmed</h2>
                        <p className="text-slate-600">{state.message}</p>
                        <ButtonLink href={next}>{signedIn ? "Continue" : "Sign in"}</ButtonLink>
                    </>
                )}
                {state.kind === "failed" && (
                    <>
                        <XCircle className="mx-auto w-12 h-12 text-red-500" />
                        <h2 className="text-xl font-bold">We couldn&apos;t confirm it</h2>
                        <p className="text-slate-600">{state.message}</p>
                        <p className="text-sm text-slate-500">Sign in and use &ldquo;Send a new link&rdquo; on your dashboard.</p>
                        <ButtonLink href={next} variant="secondary">{signedIn ? "Back to my dashboard" : "Sign in"}</ButtonLink>
                    </>
                )}
            </div>
        </AuthShell>
    );
}
