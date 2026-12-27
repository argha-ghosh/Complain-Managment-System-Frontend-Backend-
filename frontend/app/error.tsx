"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Shown in place of a page that crashed; the navbar and footer stay. */
export default function PageError({
    error,
    unstable_retry,
}: {
    error: Error & { digest?: string };
    unstable_retry: () => void;
}) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
            <span className="road-mark" aria-hidden />
            <p className="mt-5 text-sm font-semibold text-slate-500">Something went wrong</p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold">This page hit a pothole.</h1>
            <p className="mt-4 text-lg text-slate-600 leading-relaxed">
                Part of the page failed to load. Your reports and account are safe. Trying again usually fixes it; if it
                keeps happening, check your internet connection or come back in a few minutes.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    onClick={() => unstable_retry()}
                    className="h-11 px-5 rounded-lg bg-brand-700 text-white font-semibold hover:bg-brand-800 transition-colors"
                >
                    Try again
                </button>
                <Link href="/" className="h-11 px-5 inline-flex items-center rounded-lg border border-slate-300 font-semibold hover:bg-slate-50">
                    Go to the home page
                </Link>
            </div>
            {error.digest && (
                <p className="mt-8 text-xs text-slate-500">
                    Error reference: <code className="font-mono">{error.digest}</code>
                </p>
            )}
        </div>
    );
}
