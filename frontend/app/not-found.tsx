import Link from "next/link";
import { ArrowLeft, Construction, Search } from "lucide-react";

export default function NotFound() {
    return (
        <div className="relative isolate flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-20">
            <div aria-hidden className="absolute inset-0 -z-10 bg-mesh opacity-70" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-grid [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
            <div className="max-w-md text-center animate-fade-up">
                <div className="mx-auto w-20 h-20 rounded-3xl bg-amber-100 text-amber-600 ring-1 ring-amber-200 flex items-center justify-center animate-float">
                    <Construction className="w-10 h-10" />
                </div>
                <p className="mt-8 text-sm font-semibold uppercase tracking-[0.16em] text-brand-700">Error 404</p>
                <h1 className="mt-2 text-4xl font-extrabold">Road closed</h1>
                <p className="mt-4 text-slate-600">The page you&apos;re looking for doesn&apos;t exist, or it was moved.</p>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <Link href="/" className="inline-flex items-center gap-2 h-11 px-5 rounded-xl text-sm font-semibold text-white bg-gradient-to-b from-brand-500 to-brand-700 shadow-glow">
                        <ArrowLeft className="w-4 h-4" /> Back home
                    </Link>
                    <Link href="/track" className="inline-flex items-center gap-2 h-11 px-5 rounded-xl text-sm font-semibold text-slate-700 bg-surface ring-1 ring-slate-300">
                        <Search className="w-4 h-4" /> Track a complaint
                    </Link>
                </div>
            </div>
        </div>
    );
}
