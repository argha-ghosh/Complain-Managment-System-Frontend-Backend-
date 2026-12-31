import { metresBetween } from '../common/geo';
import type { Depth } from './waterlog.entity';

/**
 * The rules behind flood warnings. Pure functions: no database, no network.
 *
 * An area is at risk when the heaviest 3 hours of rain in the forecast reach
 * the amount that flooded it before (its "trigger").
 */

const HOUR = 3_600_000;

export const DEPTH_RANK: Record<Depth, number> = {
  ankle: 1,
  knee: 2,
  waist: 3,
};

/** Hourly rain. start[i] is when the hour begins; mm[i] is the rain during it. */
export type RainSeries = {
  start: number[];
  mm: number[];
  /** Chance of any rain in that hour, 0–100, when the forecast gives one */
  chance: (number | null)[];
};

export type RainPeak = { mm: number; start: number; chance: number | null };
export type RiskLevel = 'likely' | 'possible';

/**
 * Starting triggers, in mm over 3 hours, for areas with too little history.
 * Open-Meteo's grid averages rain over about 10 km, so these are lower than a
 * street rain gauge would show. Over the 2024–2026 monsoons in Dhaka it reached
 * 15 mm on 5–15 days a year and 20 mm on 2–5 days a year.
 */
export const DEFAULT_TRIGGER_OFTEN = 15;
export const DEFAULT_TRIGGER_RARELY = 20;
/** Flooded on this many days in a year counts as "often" */
const OFTEN_DAYS = 3;
/** Rainy flooded days needed before an area's own trigger is used */
const LEARN_FROM_DAYS = 3;
/** Less rain than this before a flood means something else caused it */
const RAIN_CAUSED_MM = 3;
/** Rain up to this long before the first report of the day may have caused it */
const CAUSE_WINDOW_H = 12;
const TRIGGER_MIN = 6;
const TRIGGER_MAX = 30;
/** Rain at this share of the trigger makes flooding possible */
const POSSIBLE_SHARE = 0.6;
/** Below this chance of rain, the risk drops one level */
const UNSURE_CHANCE = 40;

export type HistoryRow = {
  latitude: number;
  longitude: number;
  depth: Depth;
  area?: string | null;
  createdAt: Date;
};

/** Dhaka date, so a night's flooding counts as one day */
const dhakaDay = (d: Date) =>
  new Date(d.getTime() + 6 * HOUR).toISOString().slice(0, 10);

/**
 * Groups reports by distance, not a fixed grid, so close reports are never
 * split by a grid line.
 */
export function groupReports(rows: HistoryRow[], radiusM: number) {
  const groups: {
    lat: number;
    lng: number;
    reports: number;
    /** Dhaka date → first report that day */
    days: Map<string, Date>;
    worst: Depth;
    areas: Map<string, number>;
    last: Date;
  }[] = [];
  // Oldest first, so groups settle around where flooding keeps coming back
  const ordered = [...rows].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );
  for (const r of ordered) {
    let g = groups
      .map((c) => ({
        c,
        m: metresBetween(
          r.latitude,
          r.longitude,
          c.lat / c.reports,
          c.lng / c.reports,
        ),
      }))
      .filter((x) => x.m <= radiusM)
      .sort((a, b) => a.m - b.m)[0]?.c;
    if (!g) {
      g = {
        lat: 0,
        lng: 0,
        reports: 0,
        days: new Map(),
        worst: r.depth,
        areas: new Map(),
        last: r.createdAt,
      };
      groups.push(g);
    }
    g.lat += r.latitude;
    g.lng += r.longitude;
    g.reports += 1;
    const day = dhakaDay(r.createdAt);
    if (!g.days.has(day)) g.days.set(day, r.createdAt);
    if (DEPTH_RANK[r.depth] > DEPTH_RANK[g.worst]) g.worst = r.depth;
    if (r.area) g.areas.set(r.area, (g.areas.get(r.area) ?? 0) + 1);
    if (r.createdAt > g.last) g.last = r.createdAt;
  }
  return groups.map((g) => ({
    latitude: g.lat / g.reports,
    longitude: g.lng / g.reports,
    reports: g.reports,
    floodedDays: g.days.size,
    floodTimes: [...g.days.values()],
    worstDepth: g.worst,
    area: [...g.areas.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    lastFlooded: g.last,
  }));
}

/** The wettest 3 hours in a row between two moments, or null without data. */
export function peakRain(
  rain: RainSeries,
  from: number,
  to: number,
): RainPeak | null {
  let best: RainPeak | null = null;
  for (let i = 0; i + 2 < rain.start.length; i++) {
    if (rain.start[i] < from || rain.start[i + 2] >= to) continue;
    const mm = rain.mm[i] + rain.mm[i + 1] + rain.mm[i + 2];
    if (best && mm <= best.mm) continue;
    const chances = rain.chance
      .slice(i, i + 3)
      .filter((c): c is number => c !== null);
    best = {
      mm,
      start: rain.start[i],
      chance: chances.length ? Math.max(...chances) : null,
    };
  }
  return best;
}

export function totalRain(rain: RainSeries, from: number, to: number): number {
  return rain.mm.reduce(
    (sum, mm, i) =>
      rain.start[i] >= from && rain.start[i] < to ? sum + mm : sum,
    0,
  );
}

/**
 * How much rain in 3 hours floods an area: the middle value of the rain that
 * came before its earlier floods, or a default until there are enough of them.
 */
export function triggerFor(
  floodTimes: Date[],
  rain: RainSeries,
): { mm: number; learned: boolean } {
  const before = floodTimes
    .map(
      (t) =>
        peakRain(rain, t.getTime() - CAUSE_WINDOW_H * HOUR, t.getTime())?.mm ??
        0,
    )
    .filter((mm) => mm >= RAIN_CAUSED_MM)
    .sort((a, b) => a - b);
  if (before.length >= LEARN_FROM_DAYS) {
    const mid = Math.floor(before.length / 2);
    const median =
      before.length % 2 ? before[mid] : (before[mid - 1] + before[mid]) / 2;
    return {
      mm: Math.min(TRIGGER_MAX, Math.max(TRIGGER_MIN, median)),
      learned: true,
    };
  }
  return {
    mm:
      floodTimes.length >= OFTEN_DAYS
        ? DEFAULT_TRIGGER_OFTEN
        : DEFAULT_TRIGGER_RARELY,
    learned: false,
  };
}

/** One flooded day is never enough for "likely": a single wrong report must not alert people. */
export function riskLevel(
  peak: RainPeak,
  triggerMm: number,
  floodedDays: number,
): RiskLevel | null {
  if (peak.mm < triggerMm * POSSIBLE_SHARE) return null;
  const likely = peak.mm >= triggerMm && floodedDays >= 2;
  if (peak.chance !== null && peak.chance < UNSURE_CHANCE)
    return likely ? 'possible' : null;
  return likely ? 'likely' : 'possible';
}
