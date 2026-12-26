import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/NavbarClient";
import Footer from "@/components/footer";
import PusherNotification from "@/components/PusherNotification";

const jakarta = Plus_Jakarta_Sans({
    subsets: ["latin"],
    variable: "--font-jakarta",
    display: "swap",
});

export const metadata: Metadata = {
    title: {
        default: "Dhaka Road & Drainage Issue Reporting System",
        template: "%s · Dhaka Road & Drainage",
    },
    description:
        "Report road damage and drainage problems in Dhaka, follow the repair, and rate the fix — connecting citizens, zone officers and field engineers.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html lang="en" className={`${jakarta.variable} h-full`} suppressHydrationWarning>
            <body className="min-h-full flex flex-col" suppressHydrationWarning>
                <a
                    href="#main"
                    className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lift"
                >
                    Skip to content
                </a>
                <Navbar />
                <PusherNotification />
                <main id="main" className="flex-1">
                    {children}
                </main>
                <Footer />
            </body>
        </html>
    );
}
