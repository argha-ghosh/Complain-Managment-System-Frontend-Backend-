import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    // Don't advertise the framework in response headers
    poweredByHeader: false,
    // The development-only "N" badge defaults to the bottom-left corner, where
    // it covered the sidebar's Log out button
    devIndicators: { position: "bottom-right" },
    // Self-contained server bundle for Docker / plain Node hosting (`node .next/standalone/server.js`).
    // Vercel ignores it.
    output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
    async headers() {
        return [
            {
                source: "/:path*",
                headers: [
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                    { key: "X-Frame-Options", value: "SAMEORIGIN" },
                    // Geolocation is used by the "Use my location" button on the report form
                    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
                ],
            },
            {
                // Browsers must always fetch the newest service worker
                source: "/service-worker.js",
                headers: [
                    { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
                    { key: "Content-Type", value: "application/javascript; charset=utf-8" },
                ],
            },
        ];
    },
};

export default nextConfig;
