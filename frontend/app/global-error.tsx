"use client";

import "./globals.css";

/** Last resort when even the main layout fails; it has to bring its own <html>. */
export default function GlobalError({
    error,
    unstable_retry,
}: {
    error: Error & { digest?: string };
    unstable_retry: () => void;
}) {
    return (
        <html lang="en">
            <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
                <title>Something went wrong · Dhaka Road &amp; Drainage</title>
                <main className="max-w-2xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
                    <p className="text-sm font-semibold text-slate-500">Dhaka Road &amp; Drainage</p>
                    <h1 className="mt-2 text-4xl font-bold">The site couldn&apos;t load.</h1>
                    <p className="mt-4 text-lg text-slate-600 leading-relaxed">
                        Something went wrong on our side. Your reports and account are safe. Please try again in a moment.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={() => unstable_retry()}
                            className="h-11 px-5 rounded-lg bg-brand-700 text-white font-semibold"
                        >
                            Try again
                        </button>
                        {/* A full page load, in case the app itself is what broke */}
                        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                        <a href="/" className="h-11 px-5 inline-flex items-center rounded-lg border border-slate-300 font-semibold">
                            Go to the home page
                        </a>
                    </div>
                    {error.digest && (
                        <p className="mt-8 text-xs text-slate-500">
                            Error reference: <code className="font-mono">{error.digest}</code>
                        </p>
                    )}
                </main>
            </body>
        </html>
    );
}
