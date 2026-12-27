"use client";

import { useEffect, useState } from "react";
import { MailWarning } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import type { AccountInfo } from "@/lib/account";
import { Button } from "@/components/ui";
import { toast } from "@/components/feedback";

/** Reminds a citizen to confirm their email; reports need it when the server asks for it. */
export default function VerifyBanner({ onStatus }: { onStatus?: (blocked: boolean) => void }) {
    const [info, setInfo] = useState<AccountInfo | null>(null);
    const [sending, setSending] = useState(false);

    useEffect(() => {
        api.get<AccountInfo>("/account/me")
            .then((r) => {
                setInfo(r.data);
                onStatus?.(!r.data.emailVerified && r.data.verificationRequired);
            })
            .catch(() => undefined);
    }, [onStatus]);

    if (!info || info.emailVerified) return null;

    function resend() {
        setSending(true);
        api.post<{ message: string }>("/account/resend-verification")
            .then((r) => toast.success(r.data.message))
            .catch((err) => toast.error(apiErrorMessage(err, "Couldn't send the link.")))
            .finally(() => setSending(false));
    }

    return (
        <div role="status" className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200 px-5 py-4 text-amber-900 animate-fade-up">
            <MailWarning className="w-6 h-6 shrink-0" />
            <div className="flex-1 text-sm">
                <p className="font-semibold">Confirm your email</p>
                <p>
                    {info.verificationRequired ? "You need to confirm it before you can report a problem. " : ""}
                    We sent a link to <strong className="break-all">{info.email}</strong>.
                </p>
            </div>
            {info.emailEnabled && (
                <Button variant="secondary" loading={sending} onClick={resend}>
                    Send a new link
                </Button>
            )}
        </div>
    );
}
