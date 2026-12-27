import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: "Dhaka Road & Drainage Issue Reporting",
        short_name: "Dhaka Roads",
        description: "Report road damage and drainage problems in Dhaka, follow the repair, and rate the fix.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#f7f6f2",
        theme_color: "#006a4e",
        lang: "en",
        categories: ["government", "utilities"],
        icons: [
            { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
            { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
            { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        shortcuts: [
            { name: "Report a problem", url: "/citizen/complaints/new", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
            { name: "Track a complaint", url: "/track", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
        ],
    };
}
