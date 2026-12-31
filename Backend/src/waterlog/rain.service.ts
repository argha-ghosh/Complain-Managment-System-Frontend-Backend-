import { Injectable, Logger } from '@nestjs/common';
import type { RainSeries } from './flood-risk';

const HOUR = 3_600_000;
/** Forecasts are fetched again after this long (the hourly job always gets a new one) */
const FRESH_MS = 50 * 60_000;
/** If the service is down, the last forecast is still used for this long */
const USABLE_MS = 6 * HOUR;
const RETRY_AFTER_MS = 5 * 60_000;
/** Most past days the forecast service gives */
export const PAST_DAYS = 92;

/** A grid square about 11 km wide. Only these rounded points are sent out, never a report's exact place. */
export type Cell = { lat: number; lng: number };
export const cellOf = (lat: number, lng: number): Cell => ({
  lat: Math.round(lat * 10) / 10,
  lng: Math.round(lng * 10) / 10,
});
export const cellKey = (c: Cell) => `${c.lat.toFixed(1)},${c.lng.toFixed(1)}`;

/** Checks an Open-Meteo answer and turns it into hourly series, in the order asked. */
export function parseRain(body: unknown, count: number): RainSeries[] {
  // One place comes back as an object, several as a list
  const places = (Array.isArray(body) ? body : [body]) as {
    hourly?: {
      time?: unknown;
      precipitation?: unknown;
      precipitation_probability?: unknown;
    };
  }[];
  if (places.length !== count)
    throw new Error(`expected ${count} places, got ${places.length}`);
  return places.map((p) => {
    const time = p?.hourly?.time;
    const mm = p?.hourly?.precipitation;
    const chance = p?.hourly?.precipitation_probability;
    if (!Array.isArray(time) || !Array.isArray(mm) || time.length !== mm.length)
      throw new Error('unexpected answer');
    const chances = Array.isArray(chance) ? (chance as unknown[]) : [];
    return {
      // Each value is the rain in the hour *before* its time
      start: time.map((t) => Number(t) * 1000 - HOUR),
      mm: mm.map((v) => (typeof v === 'number' && v > 0 ? v : 0)),
      chance: time.map((_, i) =>
        typeof chances[i] === 'number' ? chances[i] : null,
      ),
    };
  });
}

/**
 * Hourly rain from Open-Meteo (open-meteo.com): the next 2 days, and the past
 * 3 months to compare with earlier floods. Free for non-commercial use, no key.
 */
@Injectable()
export class RainService {
  private readonly logger = new Logger('Rain');
  private readonly cache = new Map<string, { at: number; rain: RainSeries }>();
  private pending: Promise<void> | null = null;
  private retryAt = 0;

  get enabled() {
    return process.env.FLOOD_WARNINGS_ENABLED !== 'false';
  }

  /** Rain for each grid square, by cellKey(). Squares without a recent forecast are left out. */
  async hourly(
    cells: Cell[],
  ): Promise<Map<string, { at: number; rain: RainSeries }>> {
    if (!this.enabled) return new Map();
    const isStale = (c: Cell) =>
      Date.now() - (this.cache.get(cellKey(c))?.at ?? 0) > FRESH_MS;
    // Visitors arriving together share one request
    if (this.pending !== null) await this.pending;
    const stale = cells.filter(isStale);
    if (stale.length && Date.now() >= this.retryAt) {
      if (this.pending === null)
        this.pending = this.fetch(stale).finally(() => (this.pending = null));
      await this.pending;
    }
    const found = new Map<string, { at: number; rain: RainSeries }>();
    for (const c of cells) {
      const hit = this.cache.get(cellKey(c));
      if (hit && Date.now() - hit.at <= USABLE_MS) found.set(cellKey(c), hit);
    }
    return found;
  }

  private async fetch(cells: Cell[]) {
    try {
      const url = new URL(
        process.env.RAIN_API_URL?.trim() ||
          'https://api.open-meteo.com/v1/forecast',
      );
      const ask: Record<string, string> = {
        latitude: cells.map((c) => c.lat.toFixed(1)).join(','),
        longitude: cells.map((c) => c.lng.toFixed(1)).join(','),
        hourly: 'precipitation,precipitation_probability',
        past_days: String(PAST_DAYS),
        forecast_days: '3',
        timezone: 'Asia/Dhaka',
        timeformat: 'unixtime',
      };
      for (const [k, v] of Object.entries(ask)) url.searchParams.set(k, v);
      const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const series = parseRain(await res.json(), cells.length);
      cells.forEach((c, i) =>
        this.cache.set(cellKey(c), { at: Date.now(), rain: series[i] }),
      );
    } catch (err) {
      this.retryAt = Date.now() + RETRY_AFTER_MS;
      this.logger.warn(`Rain forecast failed: ${(err as Error).message}`);
    }
  }
}
