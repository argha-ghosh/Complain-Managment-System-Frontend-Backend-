"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { LogoMark } from "@/components/Logo";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const DISMISSED = "install-dismissed";

/** Registers the service worker and offers "Install app" where the browser supports it. */
export default function InstallApp() {
    const [prompt, setPrompt] = useState<InstallEvent | null>(null);

    useEffect(() => {
        // In development every file changes all the time; caching would only get in the way
        if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
            navigator.serviceWorker.register("/service-worker.js").catch(() => undefined);
        }
        const onPrompt = (e: Event) => {
            e.preventDefault();
            const dismissedAt = Number(localStorage.getItem(DISMISSED) ?? 0);
            // Ask again at most every two weeks
            if (Date.now() - dismissedAt > 14 * 86_400_000) setPrompt(e as InstallEvent);
        };
        const onInstalled = () => setPrompt(null);
        window.addEventListener("beforeinstallprompt", onPrompt);
        window.addEventListener("appinstalled", onInstalled);
        return () => {
            window.removeEventListener("beforeinstallprompt", onPrompt);
            window.removeEventListener("appinstalled", onInstalled);
        };
    }, []);

    if (!prompt) return null;

    async function install() {
        if (!prompt) return;
        await prompt.prompt();
        await prompt.userChoice;
        setPrompt(null);
    }

    function dismiss() {
        localStorage.setItem(DISMISSED, String(Date.now()));
        setPrompt(null);
    }

    return (
        <div role="dialog" aria-label="Install the app" className="print:hidden fixed bottom-4 left-4 right-4 sm:left-auto sm:w-96 z-[55] flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-lift ring-1 ring-slate-200 animate-fade-up">
            <LogoMark className="w-11 h-11 shrink-0" />
            <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900">Install the app</p>
                <p className="text-xs text-slate-500">Report from your home screen, even on a weak connection.</p>
            </div>
            <button onClick={install} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700">
                <Download className="w-4 h-4" /> Install
            </button>
            <button onClick={dismiss} aria-label="Not now" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                <X className="w-4 h-4" />
            </button>
        </div>
    );
}
