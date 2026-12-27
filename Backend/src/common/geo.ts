/** Distance in metres between two points on the Earth (haversine formula). */
export function metresBetween(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Degrees of latitude that cover the given metres (for a quick bounding box). */
export function metresToLatDegrees(metres: number): number {
  return metres / 111_320;
}

/** Same for longitude, which shrinks towards the poles. */
export function metresToLngDegrees(metres: number, atLat: number): number {
  return metres / (111_320 * Math.cos((atLat * Math.PI) / 180));
}

/** A real latitude/longitude pair, or null. */
export function validPoint(
  lat: unknown,
  lng: unknown,
): { lat: number; lng: number } | null {
  const la = typeof lat === 'string' ? parseFloat(lat) : Number(lat);
  const ln = typeof lng === 'string' ? parseFloat(lng) : Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;
  if (la < -90 || la > 90 || ln < -180 || ln > 180) return null;
  if (la === 0 && ln === 0) return null;
  return { lat: la, lng: ln };
}

// ── Rules for duplicate reports and repair proof

/** A new pin this close to an open report is flagged as a possible duplicate. */
export const DUPLICATE_RADIUS_M = 30;
/** "Already reported nearby?" list on the report form. */
export const NEARBY_RADIUS_M = 150;
/** An "after" photo must be taken within this distance of the complaint's pin. */
export const PROOF_RADIUS_M = 150;
/** Days after a repair in which the reporter can say it wasn't fixed. */
export const REOPEN_WINDOW_DAYS = 7;
/** How many times one report can be reopened. */
export const MAX_REOPENS = 2;
