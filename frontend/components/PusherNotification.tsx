"use client";

import { useEffect } from "react";

export default function PusherNotification() {
    useEffect(() => {
        // Only zone officers (logged in) receive complaint notifications
        const role = localStorage.getItem("role") ?? "zone_officer";
        if (!localStorage.getItem("token") || role !== "zone_officer") return;

        // Must match PUSHER_INSTANCE_ID in the backend .env
        const instanceId = process.env.NEXT_PUBLIC_PUSHER_INSTANCE_ID;
        if (!instanceId) return;

        // Browser can't do push, or the user blocked notifications for this site
        if (!("Notification" in window) || !("serviceWorker" in navigator)) return;
        if (Notification.permission === "denied") {
            console.info("Push notifications are blocked for this site — skipping Pusher Beams.");
            return;
        }

        // Initialize Pusher Beams
        import("@pusher/push-notifications-web").then(({ Client }) => {
            const beamsClient = new Client({ instanceId });

            beamsClient
                .start()
                .then(() => beamsClient.addDeviceInterest("complaints"))
                .then(() => {
                    console.log("✅ Pusher Beams: subscribed to complaints channel");
                })
                .catch((error: unknown) => {
                    // e.g. the user clicked "Block" on the permission prompt —
                    // not an app error, so don't raise it as one
                    const name = error instanceof Error ? error.name : "";
                    if (name === "NotAllowedError") {
                        console.info("Push notification permission was denied.");
                    } else {
                        console.warn("Pusher Beams could not start:", error);
                    }
                });
        });
    }, []);

    return null; // no UI — runs in background
}
