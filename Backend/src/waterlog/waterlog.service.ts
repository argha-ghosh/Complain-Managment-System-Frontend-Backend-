import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import {
  WaterlogReportEntity,
  WaterlogVoteEntity,
  type Depth,
} from './waterlog.entity';
import {
  metresBetween,
  metresToLatDegrees,
  metresToLngDegrees,
  validPoint,
} from '../common/geo';
import { RealtimeService } from '../realtime/realtime.service';
import type { Actor } from '../activity/any-user.guard';

/** A spot stays on the live map this long after the last "still flooded" */
export const WATERLOG_HOURS = 3;
/** A new report this close to a live one updates it instead of adding a pin */
export const SAME_SPOT_M = 60;
/** Citizens' "water is gone" votes needed to clear a spot (staff and the reporter clear it alone) */
const GONE_VOTES_TO_CLEAR = 2;
/** Hotspots: reports within this distance of a group's centre join that group */
const HOTSPOT_RADIUS_M = 100;

const DEPTH_RANK: Record<Depth, number> = { ankle: 1, knee: 2, waist: 3 };

type PublicSpot = {
  id: number;
  latitude: number;
  longitude: number;
  depth: Depth;
  area: string | null;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
  stillCount: number;
  goneCount: number;
};

@Injectable()
export class WaterlogService {
  constructor(
    @InjectRepository(WaterlogReportEntity)
    private readonly reports: Repository<WaterlogReportEntity>,
    @InjectRepository(WaterlogVoteEntity)
    private readonly votes: Repository<WaterlogVoteEntity>,
    private readonly realtime: RealtimeService,
  ) {}

  private expiry() {
    return new Date(Date.now() + WATERLOG_HOURS * 3_600_000);
  }

  private changed(id: number) {
    this.realtime.toAll('waterlog:changed', { id });
  }

  /** Live spots for the public map (no reporter details). */
  async live(): Promise<PublicSpot[]> {
    const rows = await this.reports.find({
      where: { clearedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      order: { updatedAt: 'DESC' },
      take: 500,
    });
    if (!rows.length) return [];
    const counts = await this.votes
      .createQueryBuilder('v')
      .select('v.reportId', 'reportId')
      .addSelect(`COUNT(*) FILTER (WHERE v.vote = 'still')`, 'still')
      .addSelect(`COUNT(*) FILTER (WHERE v.vote = 'gone')`, 'gone')
      .where('v.reportId IN (:...ids)', { ids: rows.map((r) => r.id) })
      .groupBy('v.reportId')
      .getRawMany<{ reportId: number; still: string; gone: string }>();
    const byId = new Map(counts.map((c) => [Number(c.reportId), c]));
    return rows.map((r) => ({
      id: r.id,
      latitude: r.latitude,
      longitude: r.longitude,
      depth: r.depth,
      area: r.area ?? null,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      expiresAt: r.expiresAt,
      stillCount: Number(byId.get(r.id)?.still ?? 0),
      goneCount: Number(byId.get(r.id)?.gone ?? 0),
    }));
  }

  /** The nearest live spot within SAME_SPOT_M, if any. */
  private async liveSpotNear(lat: number, lng: number) {
    const dLat = metresToLatDegrees(SAME_SPOT_M);
    const dLng = metresToLngDegrees(SAME_SPOT_M, lat);
    const near = await this.reports
      .createQueryBuilder('r')
      .where('r.clearedAt IS NULL AND r.expiresAt > now()')
      .andWhere('r.latitude BETWEEN :a AND :b', {
        a: lat - dLat,
        b: lat + dLat,
      })
      .andWhere('r.longitude BETWEEN :c AND :d', {
        c: lng - dLng,
        d: lng + dLng,
      })
      .getMany();
    return near
      .map((r) => ({ r, m: metresBetween(lat, lng, r.latitude, r.longitude) }))
      .filter((x) => x.m <= SAME_SPOT_M)
      .sort((a, b) => a.m - b.m)[0]?.r;
  }

  private async recordVote(
    reportId: number,
    actor: Actor,
    vote: 'still' | 'gone',
  ) {
    await this.votes.upsert(
      { reportId, role: actor.role, userId: actor.id, vote },
      ['reportId', 'role', 'userId'],
    );
  }

  async report(
    actor: Actor,
    dto: { latitude: number; longitude: number; depth: Depth; area?: string },
  ) {
    if (!validPoint(dto.latitude, dto.longitude))
      throw new BadRequestException('Pick the flooded spot on the map.');
    const area = dto.area?.trim() || null;

    const existing = await this.liveSpotNear(dto.latitude, dto.longitude);
    if (existing) {
      // Same place: newest depth wins, and it stays on the map longer
      await this.reports.update(
        { id: existing.id },
        {
          depth: dto.depth,
          expiresAt: this.expiry(),
          ...(area && !existing.area ? { area } : {}),
        },
      );
      await this.recordVote(existing.id, actor, 'still');
      this.changed(existing.id);
      return {
        id: existing.id,
        merged: true,
        message:
          'Someone already marked this spot. We updated it with your report.',
      };
    }

    const saved = await this.reports.save(
      this.reports.create({
        latitude: dto.latitude,
        longitude: dto.longitude,
        depth: dto.depth,
        area,
        reporterRole: actor.role,
        reporterId: actor.id,
        expiresAt: this.expiry(),
      }),
    );
    await this.recordVote(saved.id, actor, 'still');
    this.changed(saved.id);
    return {
      id: saved.id,
      merged: false,
      message: `Thanks. The spot shows on the map for the next ${WATERLOG_HOURS} hours unless someone says the water is gone.`,
    };
  }

  async vote(actor: Actor, id: number, vote: 'still' | 'gone', depth?: Depth) {
    const spot = await this.reports.findOne({
      where: { id, clearedAt: IsNull(), expiresAt: MoreThan(new Date()) },
    });
    if (!spot)
      throw new NotFoundException('This spot is no longer on the map.');
    await this.recordVote(id, actor, vote);

    if (vote === 'still') {
      await this.reports.update(
        { id },
        { expiresAt: this.expiry(), ...(depth ? { depth } : {}) },
      );
      this.changed(id);
      return { cleared: false, message: 'Thanks, the spot stays on the map.' };
    }

    const isStaff = actor.role === 'zone_officer' || actor.role === 'admin';
    const isReporter =
      actor.role === spot.reporterRole && actor.id === spot.reporterId;
    const gone = await this.votes.count({
      where: { reportId: id, vote: 'gone' },
    });
    const cleared = isStaff || isReporter || gone >= GONE_VOTES_TO_CLEAR;
    if (cleared) await this.reports.update({ id }, { clearedAt: new Date() });
    this.changed(id);
    return {
      cleared,
      message: cleared
        ? 'Thanks, the spot is off the map.'
        : 'Thanks. It comes off the map once one more person confirms.',
    };
  }

  /**
   * Places that flood again and again: reports from the last `days` days grouped
   * into areas about 200 m across, busiest first. Each counts distinct days with water.
   */
  async hotspots(days = 30) {
    const since = new Date(Date.now() - days * 86_400_000);
    const rows = await this.reports.find({
      where: { createdAt: MoreThan(since) },
      select: {
        latitude: true,
        longitude: true,
        depth: true,
        area: true,
        createdAt: true,
      },
    });
    // Grouped by distance, not a fixed grid, so close reports are never split by a grid line
    const groups: {
      lat: number;
      lng: number;
      reports: number;
      days: Set<string>;
      worst: Depth;
      areas: Map<string, number>;
      last: Date;
    }[] = [];
    // Oldest first, so groups settle around where flooding keeps coming back
    rows.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    for (const r of rows) {
      let c = groups
        .map((g) => ({
          g,
          m: metresBetween(
            r.latitude,
            r.longitude,
            g.lat / g.reports,
            g.lng / g.reports,
          ),
        }))
        .filter((x) => x.m <= HOTSPOT_RADIUS_M)
        .sort((a, b) => a.m - b.m)[0]?.g;
      if (!c) {
        c = {
          lat: 0,
          lng: 0,
          reports: 0,
          days: new Set(),
          worst: r.depth,
          areas: new Map(),
          last: r.createdAt,
        };
        groups.push(c);
      }
      c.lat += r.latitude;
      c.lng += r.longitude;
      c.reports += 1;
      // Dhaka date, so a night's flooding counts as one day
      c.days.add(
        new Date(r.createdAt.getTime() + 6 * 3_600_000)
          .toISOString()
          .slice(0, 10),
      );
      if (DEPTH_RANK[r.depth] > DEPTH_RANK[c.worst]) c.worst = r.depth;
      if (r.area) c.areas.set(r.area, (c.areas.get(r.area) ?? 0) + 1);
      if (r.createdAt > c.last) c.last = r.createdAt;
    }
    return groups
      .map((c) => ({
        latitude: c.lat / c.reports,
        longitude: c.lng / c.reports,
        reports: c.reports,
        floodedDays: c.days.size,
        worstDepth: c.worst,
        area:
          [...c.areas.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
        lastFlooded: c.last,
      }))
      .sort(
        (a, b) =>
          b.floodedDays - a.floodedDays ||
          b.reports - a.reports ||
          DEPTH_RANK[b.worstDepth] - DEPTH_RANK[a.worstDepth],
      )
      .slice(0, 50);
  }
}
