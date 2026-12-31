import { Injectable, Logger } from '@nestjs/common';
import { CORPORATIONS, CorporationInfo } from './locations.data';

/** What a map point turned out to be. Any part can be missing. */
export interface LocatedPlace {
  corporation: string | null;
  zone: string | null;
  ward: string | null;
  area: string | null;
  /** Place names the map service gave, nearest first, e.g. ["Sector 7", "Uttara"] */
  names: string[];
  inside: boolean;
}

/** Rough boxes around the three corporations, used before any lookup. */
const DHAKA = { s: 23.64, n: 23.92, w: 90.3, e: 90.56 };
const CHATTOGRAM = { s: 22.2, n: 22.47, w: 91.72, e: 91.9 };
const inBox = (b: typeof DHAKA, lat: number, lng: number) =>
  lat >= b.s && lat <= b.n && lng >= b.w && lng <= b.e;

/** Roughly inside one of the cities the site covers. */
export const inServiceArea = (lat: number, lng: number) =>
  inBox(DHAKA, lat, lng) || inBox(CHATTOGRAM, lat, lng);

/**
 * Spelling-tolerant key for a place name. Bangla names are written many ways
 * in English (Kamrangirchar/Kamrangirchor, Gosaildanga/Gosaildangga,
 * Fakirapul/Fakirapool), so vowels, aspiration and doubled letters are dropped.
 */
/** Direction words, in English and Bangla, become one-letter capital markers. */
const DIRECTIONS: Record<string, string> = {
  north: 'N',
  uttar: 'N',
  uttor: 'N',
  south: 'S',
  dakkhin: 'S',
  dokkhin: 'S',
  dakshin: 'S',
  dakhin: 'S',
  east: 'E',
  purba: 'E',
  purbo: 'E',
  west: 'W',
  paschim: 'W',
  poschim: 'W',
  middle: 'M',
  central: 'M',
  madhya: 'M',
  moddho: 'M',
};
const isDirection = (k: string) => /^[NSEWM]$/.test(k);
const withoutDirections = (key: string[]) => key.filter((k) => !isDirection(k));

export function placeKey(name: string): string[] {
  return (
    name
      .toLowerCase()
      .replace(/sector|section|sec\.?(?=\s*\d)/g, ' sector ')
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
      .map((word) =>
        DIRECTIONS[word]
          ? DIRECTIONS[word]
          : /^\d+$/.test(word)
            ? String(Number(word))
            : word
                .replace(/([bdgkpt])h/g, '$1')
                .replace(/sh/g, 's')
                .replace(/ph/g, 'f')
                .replace(/z/g, 'j')
                .replace(/v/g, 'b')
                .replace(/q/g, 'k')
                .replace(/[aeiouyw]/g, '')
                .replace(/(.)\1+/g, '$1'),
      )
      .filter((k) => k.length > 0)
      // "area" adds nothing
      .filter((k) => k !== 'r')
  );
}

const contains = (hay: string[], needle: string[]) => {
  if (!needle.length || needle.length > hay.length) return false;
  for (let i = 0; i + needle.length <= hay.length; i++)
    if (needle.every((k, j) => hay[i + j] === k)) return true;
  return false;
};

/**
 * Picks the ward whose area list best matches the names a map service gave
 * for a point. Nearer names (first in the list) count more. If two wards tie,
 * the ward is left blank but a shared corporation and zone are still filled.
 */
export function matchPlace(
  names: string[],
  corporations: CorporationInfo[] = CORPORATIONS,
) {
  // "Mirpur 7" when no ward lists section 7: try again on the words alone
  return score(names, corporations, false) ?? score(names, corporations, true);
}

function score(
  names: string[],
  corporations: CorporationInfo[],
  wordsOnly: boolean,
) {
  const scores = new Map<
    string,
    { corp: string; zone: string; ward: string; area: string; score: number }
  >();
  names.forEach((name, i) => {
    const key = placeKey(name).filter((k) => !wordsOnly || !/^\d+$/.test(k));
    // A bare number ("Road 2" → "2") or a lone short word says too little
    // "Road", "Lane" and "Street" are in many names and identify nothing alone
    const GENERIC = ['rd', 'ln', 'strt'];
    if (!key.some((k) => /[a-z]/.test(k) && !GENERIC.includes(k))) return;
    if (key.length === 1 && name.trim().length < 4) return;
    const weight = names.length - i;
    for (const c of corporations)
      for (const z of c.zones)
        for (const wd of z.wards) {
          // The map's name inside an area ("Sector 7" in "Uttara Sector 7"), or a
          // multi-word area inside the map's name ("Mohammadia Housing" in
          // "Mohammadia Housing Society")
          const fits = (ak: string[], k: string[]) =>
            contains(ak, k) || (ak.length >= 2 && contains(k, ak));
          // Same direction ("South Agrabad") first; else ignore North/South,
          // which sources often leave out, at a lower score
          let hit = wd.areas.find((a) => fits(placeKey(a), key));
          let sided = 1;
          if (!hit) {
            const bare = withoutDirections(key);
            hit = wd.areas.find((a) =>
              fits(withoutDirections(placeKey(a)), bare),
            );
            sided = 0.8;
          }
          if (!hit) continue;
          const id = `${c.name}|${z.name}|${wd.name}`;
          const prev = scores.get(id);
          // An exact name beats one that merely contains it
          const exact =
            withoutDirections(placeKey(hit)).length ===
            withoutDirections(key).length
              ? 1.5
              : 1;
          scores.set(id, {
            corp: c.name,
            zone: z.name,
            ward: wd.name,
            area: prev?.area ?? hit,
            score:
              (prev?.score ?? 0) +
              weight * exact * sided * (wordsOnly ? 0.5 : 1),
          });
        }
  });
  const ranked = [...scores.values()].sort((a, b) => b.score - a.score);
  if (!ranked.length) return null;
  const top = ranked.filter((r) => r.score === ranked[0].score);
  const same = <K extends 'corp' | 'zone'>(k: K) =>
    top.every((r) => r[k] === top[0][k]) ? top[0][k] : null;
  const corporation = same('corp');
  return {
    corporation,
    zone: corporation ? same('zone') : null,
    ward: top.length === 1 ? top[0].ward : null,
    area: top.length === 1 ? top[0].area : null,
  };
}

type NominatimAddress = Record<string, string | undefined>;

/**
 * Turns a map point into corporation, zone and ward using OpenStreetMap's
 * Nominatim service, then matchPlace(). Results are cached, and requests are
 * spaced at least a second apart as Nominatim's usage policy asks.
 */
@Injectable()
export class LocateService {
  private readonly log = new Logger(LocateService.name);
  private readonly cache = new Map<string, LocatedPlace>();
  private last = 0;
  private readonly enabled =
    process.env.LOCATE_DISABLED !== 'true' && process.env.NODE_ENV !== 'test';

  async locate(lat: number, lng: number): Promise<LocatedPlace> {
    const inDhaka = inBox(DHAKA, lat, lng);
    const inCtg = inBox(CHATTOGRAM, lat, lng);
    const empty: LocatedPlace = {
      corporation: null,
      zone: null,
      ward: null,
      area: null,
      names: [],
      inside: inDhaka || inCtg,
    };
    if (!empty.inside) return empty;
    if (inCtg && !inDhaka) empty.corporation = 'Chattogram City Corporation';
    if (!this.enabled) return empty;

    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    const hit = this.cache.get(key);
    if (hit) return hit;

    const names = await this.lookup(lat, lng);
    if (!names) return empty;
    const scope = CORPORATIONS.filter((c) =>
      inCtg ? c.short === 'CCC' : c.short !== 'CCC',
    );
    const m = matchPlace(names, scope);
    const place: LocatedPlace = {
      ...empty,
      names,
      corporation: m?.corporation ?? empty.corporation,
      zone: m?.zone ?? null,
      ward: m?.ward ?? null,
      area: m?.area ?? null,
    };
    if (this.cache.size > 2000) this.cache.clear();
    this.cache.set(key, place);
    return place;
  }

  private async lookup(lat: number, lng: number): Promise<string[] | null> {
    const wait = this.last + 1100 - Date.now();
    this.last = Math.max(Date.now(), this.last + 1100);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    try {
      const url = new URL('https://nominatim.openstreetmap.org/reverse');
      url.search = new URLSearchParams({
        format: 'jsonv2',
        lat: String(lat),
        lon: String(lng),
        zoom: '17',
        addressdetails: '1',
        'accept-language': 'en',
      }).toString();
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Dhaka-Road-Drainage-Reporting/1.0 (student project)',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as { address?: NominatimAddress };
      const a = body.address ?? {};
      // Road and building names are left out: "Road 2" exists in every ward
      return [
        a.neighbourhood,
        a.quarter,
        a.suburb,
        a.borough,
        a.city_district,
        a.town,
        a.village,
      ]
        .filter((n): n is string => !!n && n.length > 1)
        .filter((n, i, all) => all.indexOf(n) === i);
    } catch (err) {
      this.log.warn(`Map lookup failed: ${(err as Error).message}`);
      return null;
    }
  }
}
