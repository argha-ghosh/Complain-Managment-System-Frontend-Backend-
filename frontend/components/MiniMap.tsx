"use client";

import dynamic from "next/dynamic";

// Client-only wrapper so server-rendered views can show a map
const ComplaintsMap = dynamic(() => import("@/components/maps").then((m) => m.ComplaintsMap), {
    ssr: false,
    loading: () => <div className="h-56 rounded-2xl skeleton" />,
});

export default function MiniMap({ id, lat, lng, status, title }: { id: number; lat: number; lng: number; status: string; title: string }) {
    return <ComplaintsMap height="h-56" points={[{ id, lat, lng, status, title }]} />;
}
