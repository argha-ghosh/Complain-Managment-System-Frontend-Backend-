import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { ButtonLink, PageShell } from "@/components/ui";

export const metadata: Metadata = { title: "You're offline" };

// Shown by the service worker when a page isn't cached and there's no connection
export default function OfflinePage() {
    return (
        <PageShell width="max-w-md">
            <div className="text-center py-16">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center">
                    <WifiOff className="w-8 h-8" />
                </div>
                <h1 className="mt-6 text-2xl font-bold">You&apos;re offline</h1>
                <p className="mt-2 text-slate-600">This page needs a connection. Pages you opened before still work; anything new will load once you&apos;re back online.</p>
                <div className="mt-8">
                    <ButtonLink href="/">Try again</ButtonLink>
                </div>
            </div>
        </PageShell>
    );
}
