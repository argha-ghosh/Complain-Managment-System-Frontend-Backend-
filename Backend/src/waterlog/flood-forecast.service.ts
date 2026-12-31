import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, MoreThan, Repository } from 'typeorm';
import { ActivityService } from '../activity/activity.service';
import { inServiceArea } from '../citizen/locate.service';
import {
  metresBetween,
  metresToLatDegrees,
  metresToLngDegrees,
} from '../common/geo';
import { FloodAlertEntity } from './flood-alert.entity';
import {
  groupReports,
  peakRain,
  riskLevel,
  totalRain,
  triggerFor,
  type RiskLevel,
} from './flood-risk';
import { cellKey, cellOf, RainService } from './rain.service';
import { WaterlogReportEntity, type Depth } from './waterlog.entity';

const HOUR = 3_600_000;
const LOOK_AHEAD_H = 24;
const HISTORY_DAYS = 365;
/** Reports this close to an area's centre belong to it */
const AREA_RADIUS_M = 500;
/** Areas that flooded most are checked first; more than this is not useful on a map */
const MAX_AREAS = 60;
/** Citizens who reported something this close to an area are warned about it */
const NEAR_CITIZEN_M = 1000;
/** The same area is not warned about again within this time */
const QUIET_HOURS = 18;
const CACHE_MS = 5 * 60_000;
/** Any fixed number: makes two servers take turns when choosing what to send */
const ALERT_LOCK = 7_240_501;
const DHAKA_CENTRE = { lat: 23.8, lng: 90.4 };
const LINK = '/flooding?view=forecast';

export type AreaRisk = {
  latitude: number;
  longitude: number;
  area: string | null;
  level: RiskLevel;
  floodedDays: number;
  worstDepth: Depth;
  lastFlooded: Date;
  /** Forecast rain in the wettest 3 hours, and when they start */
  rainMm: number;
  rainAt: Date;
  chance: number | null;
  /** Rain in 3 hours that usually floods this area */
  triggerMm: number;
  /** True when the trigger comes from this area's own floods, not a default */
  learned: boolean;
};

export type FloodOutlook = {
  /** False when there is no recent rain forecast */
  available: boolean;
  updatedAt: Date | null;
  from: Date;
  to: Date;
  /** Rain over central Dhaka in the period */
  rain: {
    totalMm: number;
    peakMm: number;
    peakAt: Date;
    chance: number | null;
  } | null;
  /** How many places with past floods were checked */
  checked: number;
  areas: AreaRisk[];
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/** "around 4 pm today" in Dhaka time */
export function dhakaWhen(at: Date, now = new Date()): string {
  const day = (d: Date) =>
    new Date(d.getTime() + 6 * HOUR).toISOString().slice(0, 10);
  if (at.getTime() <= now.getTime()) return 'now';
  const hour = new Date(at.getTime() + 6 * HOUR).getUTCHours();
  const clock = `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}`;
  return `around ${clock} ${day(at) === day(now) ? 'today' : 'tomorrow'}`;
}

/**
 * Place names are typed by the public and end up in other people's
 * notifications, so anything that isn't plainly a name is left out.
 */
export function safePlaceName(name: string | null): string | null {
  const n = name?.replace(/\s+/g, ' ').trim() ?? '';
  if (n.length < 2 || n.length > 60) return null;
  if (!/^[\p{L}\p{M}\p{N} ,.'()/-]+$/u.test(n)) return null;
  if (/www|http|\/\/|\.\p{L}{2,}|\d{6,}/iu.test(n)) return null;
  return n;
}

/** "Mirpur 10, Section 6 and 2 more places" */
export function listPlaces(names: (string | null)[]): string {
  const known = [...new Set(names.map(safePlaceName).filter((n) => !!n))];
  const shown = known.slice(0, 3);
  const rest = names.length - shown.length;
  if (!shown.length)
    return `${rest} ${rest === 1 ? 'place' : 'places'} marked on the map`;
  if (rest > 0)
    return `${shown.join(', ')} and ${rest} more ${rest === 1 ? 'place' : 'places'}`;
  return shown.length === 1
    ? shown[0]
    : `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`;
}

/**
 * Flood early warning: compares the rain forecast with where, and after how
 * much rain, roads flooded before. Shown on the waterlogging map, and sent to
 * staff and to citizens who reported something near an area likely to flood.
 */
@Injectable()
export class FloodForecastService implements OnApplicationBootstrap {
  private readonly logger = new Logger('FloodForecast');
  private cached: { at: number; outlook: FloodOutlook } | null = null;
  private running = false;

  constructor(
    @InjectRepository(WaterlogReportEntity)
    private readonly reports: Repository<WaterlogReportEntity>,
    @InjectDataSource() private readonly db: DataSource,
    private readonly rain: RainService,
    private readonly activity: ActivityService,
  ) {}

  onApplicationBootstrap() {
    // First check shortly after start-up, then every hour
    setTimeout(() => void this.run(), 20_000).unref();
  }

  @Cron('0 7 * * * *')
  async run() {
    if (!this.rain.enabled || this.running) return;
    this.running = true;
    try {
      const sent = await this.warnPeople();
      if (sent) this.logger.log(`Flood warnings sent for ${sent} area(s)`);
    } catch (err) {
      this.logger.warn(`Flood check failed: ${String(err)}`);
    } finally {
      this.running = false;
    }
  }

  /** For the public map. Kept for a few minutes, since it is the same for everyone. */
  async current(): Promise<FloodOutlook> {
    if (this.cached && Date.now() - this.cached.at < CACHE_MS)
      return this.cached.outlook;
    return this.refresh();
  }

  async refresh(): Promise<FloodOutlook> {
    const outlook = await this.compute();
    this.cached = { at: Date.now(), outlook };
    return outlook;
  }

  private async compute(): Promise<FloodOutlook> {
    const now = Date.now();
    const from = Math.floor(now / HOUR) * HOUR;
    const to = from + LOOK_AHEAD_H * HOUR;

    const rows = await this.reports.find({
      where: { createdAt: MoreThan(new Date(now - HISTORY_DAYS * 24 * HOUR)) },
      select: {
        latitude: true,
        longitude: true,
        depth: true,
        area: true,
        createdAt: true,
      },
    });
    const places = groupReports(
      rows.filter((r) => inServiceArea(r.latitude, r.longitude)),
      AREA_RADIUS_M,
    )
      .sort((a, b) => b.floodedDays - a.floodedDays || b.reports - a.reports)
      .slice(0, MAX_AREAS);

    const centre = cellOf(DHAKA_CENTRE.lat, DHAKA_CENTRE.lng);
    const cells = new Map([[cellKey(centre), centre]]);
    for (const p of places) {
      const c = cellOf(p.latitude, p.longitude);
      cells.set(cellKey(c), c);
    }
    const forecasts = await this.rain.hourly([...cells.values()]);

    const areas: AreaRisk[] = [];
    let checked = 0;
    for (const p of places) {
      const rain = forecasts.get(
        cellKey(cellOf(p.latitude, p.longitude)),
      )?.rain;
      const peak = rain && peakRain(rain, from, to);
      if (!rain || !peak) continue;
      checked += 1;
      const trigger = triggerFor(p.floodTimes, rain);
      const level = riskLevel(peak, trigger.mm, p.floodedDays);
      if (!level) continue;
      areas.push({
        latitude: p.latitude,
        longitude: p.longitude,
        area: p.area,
        level,
        floodedDays: p.floodedDays,
        worstDepth: p.worstDepth,
        lastFlooded: p.lastFlooded,
        rainMm: round1(peak.mm),
        rainAt: new Date(peak.start),
        chance: peak.chance,
        triggerMm: round1(trigger.mm),
        learned: trigger.learned,
      });
    }
    areas.sort(
      (a, b) =>
        Number(b.level === 'likely') - Number(a.level === 'likely') ||
        b.rainMm / b.triggerMm - a.rainMm / a.triggerMm ||
        b.floodedDays - a.floodedDays,
    );

    const city = forecasts.get(cellKey(centre));
    const cityPeak = city && peakRain(city.rain, from, to);
    const times = [...forecasts.values()].map((f) => f.at);
    return {
      available: !!cityPeak,
      updatedAt: times.length ? new Date(Math.min(...times)) : null,
      from: new Date(from),
      to: new Date(to),
      rain:
        city && cityPeak
          ? {
              totalMm: round1(totalRain(city.rain, from, to)),
              peakMm: round1(cityPeak.mm),
              peakAt: new Date(cityPeak.start),
              chance: cityPeak.chance,
            }
          : null,
      checked,
      areas,
    };
  }

  /** Records new "likely" areas and returns only those not warned about recently. */
  private claim(areas: AreaRisk[]): Promise<AreaRisk[]> {
    return this.db.transaction(async (tx) => {
      // Two servers checking at the same minute must not both send
      await tx.query('SELECT pg_advisory_xact_lock($1)', [ALERT_LOCK]);
      const recent = await tx.query<{ latitude: number; longitude: number }[]>(
        `SELECT latitude, longitude FROM flood_alert
          WHERE "createdAt" > now() - make_interval(hours => $1)`,
        [QUIET_HOURS],
      );
      const fresh = areas.filter(
        (a) =>
          !recent.some(
            (r) =>
              metresBetween(a.latitude, a.longitude, r.latitude, r.longitude) <=
              AREA_RADIUS_M,
          ),
      );
      if (fresh.length)
        await tx.insert(
          FloodAlertEntity,
          fresh.map((a) => ({
            latitude: a.latitude,
            longitude: a.longitude,
            area: a.area,
            rainMm: a.rainMm,
            rainAt: a.rainAt,
          })),
        );
      return fresh;
    });
  }

  /** Citizens who pinned a complaint or marked water near this area in the past year. */
  private async citizensNear(a: AreaRisk): Promise<number[]> {
    const dLat = metresToLatDegrees(NEAR_CITIZEN_M);
    const dLng = metresToLngDegrees(NEAR_CITIZEN_M, a.latitude);
    const rows = await this.db.query<
      { id: number; lat: number; lng: number }[]
    >(
      `SELECT p.id, p.lat, p.lng FROM (
         SELECT "citizenId" AS id, latitude AS lat, longitude AS lng, "createdAt" AS at
           FROM citizen_complaint WHERE latitude IS NOT NULL
         UNION ALL
         SELECT "reporterId", latitude, longitude, "createdAt"
           FROM waterlog_report WHERE "reporterRole" = 'citizen'
       ) p JOIN citizen c ON c.id = p.id
       WHERE p.at > now() - interval '1 year'
         AND p.lat BETWEEN $1 AND $2 AND p.lng BETWEEN $3 AND $4`,
      [
        a.latitude - dLat,
        a.latitude + dLat,
        a.longitude - dLng,
        a.longitude + dLng,
      ],
    );
    return [
      ...new Set(
        rows
          .filter(
            (r) =>
              metresBetween(a.latitude, a.longitude, r.lat, r.lng) <=
              NEAR_CITIZEN_M,
          )
          .map((r) => r.id),
      ),
    ];
  }

  /** Checks the forecast and warns staff and nearby citizens. Returns how many new areas were warned about. */
  async warnPeople(): Promise<number> {
    const outlook = await this.refresh();
    const likely = outlook.areas.filter((a) => a.level === 'likely');
    if (!likely.length) return 0;
    const fresh = await this.claim(likely);
    if (!fresh.length) return 0;

    const rainText = (areas: AreaRisk[]) => {
      const worst = areas.reduce((a, b) => (b.rainMm > a.rainMm ? b : a));
      return `About ${Math.round(worst.rainMm)} mm of rain in 3 hours is forecast, starting ${dhakaWhen(worst.rainAt)}.`;
    };
    // The date keeps it to one warning per person per day
    const date = new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      timeZone: 'Asia/Dhaka',
    });
    const title = `Flood warning for ${date}`;

    await this.activity.notifyStaff(
      title,
      `${rainText(fresh)} Likely to flood: ${listPlaces(fresh.map((a) => a.area))}. Check that the drains there are clear before it starts.`,
      undefined,
      true,
      LINK,
    );

    const byCitizen = new Map<number, AreaRisk[]>();
    for (const a of fresh)
      for (const id of await this.citizensNear(a))
        byCitizen.set(id, [...(byCitizen.get(id) ?? []), a]);
    // People with the same areas get the same text, so they are sent together
    const byMessage = new Map<string, number[]>();
    for (const [id, areas] of byCitizen) {
      const text = `${rainText(areas)} Near places you reported, these are likely to flood: ${listPlaces(areas.map((a) => a.area))}. Check the live map before you go out.`;
      byMessage.set(text, [...(byMessage.get(text) ?? []), id]);
    }
    for (const [text, ids] of byMessage)
      await this.activity.notifyCitizensOnce(ids, title, text, LINK);
    return fresh.length;
  }
}
