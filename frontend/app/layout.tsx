import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/NavbarClient";
import Footer from "@/components/footer";
import PusherNotification from "@/components/PusherNotification";
import AppShell from "@/components/AppShell";
import { FeedbackHost } from "@/components/feedback";
import { THEME_SCRIPT } from "@/lib/themeScript";
import InstallApp from "@/components/InstallApp";
import { LangProvider } from "@/components/i18n";
import { getLang } from "@/lib/i18n.server";

// Figtree: a friendly, very legible sans for all body text
const bodyFont = Figtree({
    subsets: ["latin"],
    variable: "--font-body",
    display: "swap",
});

// Bricolage Grotesque: a characterful sans for large headings only
const headingFont = Bricolage_Grotesque({
    subsets: ["latin"],
    variable: "--font-heading",
    weight: ["600", "700"],
    display: "swap",
});

// Bangla letters (the Latin fonts above have none)
const bengali = Noto_Sans_Bengali({
    subsets: ["bengali"],
    variable: "--font-bengali",
    display: "swap",
});

export const metadata: Metadata = {
    title: {
        default: "Dhaka Road & Drainage Issue Reporting System",
        template: "%s · Dhaka Road & Drainage",
    },
    description:
        "Report road damage and drainage problems in Dhaka, follow the repair, and rate the fix — connecting citizens, zone officers and field engineers.",
    applicationName: "Dhaka Roads",
    appleWebApp: { capable: true, title: "Dhaka Roads", statusBarStyle: "default" },
    icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
    themeColor: [
        { media: "(prefers-color-scheme: light)", color: "#ffffff" },
        { media: "(prefers-color-scheme: dark)", color: "#141312" },
    ],
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    const lang = await getLang();
    return (
        <html lang={lang} className={`${bodyFont.variable} ${headingFont.variable} ${bengali.variable} h-full`} suppressHydrationWarning>
            <head>
                {/* Sets the theme and sidebar state before the first paint */}
                <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
            </head>
            <body className="min-h-full flex flex-col" suppressHydrationWarning>
                <a
                    href="#main"
                    className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:shadow-lift"
                >
                    Skip to content
                </a>
                <LangProvider lang={lang}>
                <PusherNotification />
                <AppShell navbar={<Navbar />} footer={<Footer />}>
                    {children}
                </AppShell>
                <FeedbackHost />
                <InstallApp />
                </LangProvider>
            </body>
        </html>
    );
}
