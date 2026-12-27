import Link from "next/link";

export default function NotFound() {
    return (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
            <span className="road-mark" aria-hidden />
            <p className="mt-5 text-sm font-semibold text-slate-500">Page not found (404)</p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold">This road is closed.</h1>
            <p className="mt-4 text-lg text-slate-600 leading-relaxed">
                The page you were looking for doesn&apos;t exist, or it has moved. If you typed the address, check it for mistakes.
            </p>
            <ul className="mt-8 space-y-2.5 text-[15px]">
                <li><Link href="/" className="font-semibold text-brand-700 underline underline-offset-2">Go to the home page</Link></li>
                <li><Link href="/track" className="font-semibold text-brand-700 underline underline-offset-2">Track a complaint by its number</Link></li>
                <li><Link href="/map" className="font-semibold text-brand-700 underline underline-offset-2">See reported problems on the map</Link></li>
            </ul>
        </div>
    );
}
