"use client";

export type PhotoPoint = { lat: number; lng: number; source: "photo" | "device" };

/**
 * Reads the GPS position a phone camera stored inside a JPEG (its EXIF data).
 * Call it on the original file: shrinking the photo in the browser throws this data away.
 * Returns null for photos without a position (screenshots, edited images, PNG/WebP).
 */
export async function readPhotoLocation(file: File): Promise<PhotoPoint | null> {
    try {
        // EXIF sits at the start of the file; 256 KB is plenty
        const view = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
        if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null; // not a JPEG

        let offset = 2;
        while (offset + 4 <= view.byteLength) {
            const marker = view.getUint16(offset);
            const length = view.getUint16(offset + 2);
            if ((marker & 0xff00) !== 0xff00 || length < 2) return null;
            // APP1 segment that starts with "Exif\0\0"
            if (marker === 0xffe1 && view.getUint32(offset + 4) === 0x45786966) {
                return readTiff(view, offset + 10);
            }
            if (marker === 0xffda) return null; // image data starts; no EXIF found
            offset += 2 + length;
        }
    } catch {
        /* unreadable or cut short */
    }
    return null;
}

function readTiff(view: DataView, tiff: number): PhotoPoint | null {
    const little = view.getUint16(tiff) === 0x4949; // "II" = Intel byte order
    const u16 = (at: number) => view.getUint16(at, little);
    const u32 = (at: number) => view.getUint32(at, little);

    // Entries of one directory, as tag -> position of the 12-byte entry
    const entries = (ifd: number) => {
        const map = new Map<number, number>();
        const count = u16(ifd);
        for (let i = 0; i < count; i++) {
            const entry = ifd + 2 + i * 12;
            map.set(u16(entry), entry);
        }
        return map;
    };

    const ifd0 = entries(tiff + u32(tiff + 4));
    const gpsPointer = ifd0.get(0x8825);
    if (gpsPointer === undefined) return null;
    const gps = entries(tiff + u32(gpsPointer + 8));

    // Degrees, minutes, seconds stored as three fractions
    const dms = (tag: number) => {
        const entry = gps.get(tag);
        if (entry === undefined) return null;
        const at = tiff + u32(entry + 8);
        let value = 0;
        for (let i = 0; i < 3; i++) {
            const den = u32(at + i * 8 + 4);
            if (!den) return null;
            value += u32(at + i * 8) / den / 60 ** i;
        }
        return value;
    };
    // "N"/"S"/"E"/"W" stored inline in the entry
    const ref = (tag: number) => {
        const entry = gps.get(tag);
        return entry === undefined ? "" : String.fromCharCode(view.getUint8(entry + 8));
    };

    const lat = dms(2);
    const lng = dms(4);
    if (lat == null || lng == null || (lat === 0 && lng === 0)) return null;
    return {
        lat: ref(1) === "S" ? -lat : lat,
        lng: ref(3) === "W" ? -lng : lng,
        source: "photo",
    };
}

/** Asks the phone or browser where it is right now (the user must allow it). */
export function deviceLocation(timeoutMs = 15000): Promise<PhotoPoint | null> {
    return new Promise((resolve) => {
        if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, source: "device" }),
            () => resolve(null),
            { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
        );
    });
}

/** Distance in metres between two points (haversine). */
export function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
    const rad = (d: number) => (d * Math.PI) / 180;
    const h =
        Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
        Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
    return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Must match PROOF_RADIUS_M and REOPEN_WINDOW_DAYS in the backend's common/geo.ts */
export const PROOF_RADIUS_M = 150;
export const REOPEN_WINDOW_DAYS = 7;
