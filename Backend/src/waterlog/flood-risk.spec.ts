import {
  DEFAULT_TRIGGER_OFTEN,
  DEFAULT_TRIGGER_RARELY,
  peakRain,
  riskLevel,
  totalRain,
  triggerFor,
  type RainSeries,
} from './flood-risk';
import { dhakaWhen, listPlaces, safePlaceName } from './flood-forecast.service';
import { cellKey, cellOf, parseRain } from './rain.service';

const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 6, 1);
const series = (mm: number[], chance: number | null = 90): RainSeries => ({
  start: mm.map((_, i) => T0 + i * HOUR),
  mm,
  chance: mm.map(() => chance),
});

describe('rain sums', () => {
  const rain = series([0, 2, 5, 6, 1, 0, 9, 0]);
  it('finds the wettest 3 hours in a row', () => {
    expect(peakRain(rain, T0, T0 + 6 * HOUR)).toMatchObject({
      mm: 13,
      start: T0 + HOUR,
    });
  });
  it('only counts hours inside the period', () => {
    expect(peakRain(rain, T0 + 4 * HOUR, T0 + 8 * HOUR)?.mm).toBe(10);
    expect(peakRain(rain, T0 + 7 * HOUR, T0 + 8 * HOUR)).toBeNull();
    expect(totalRain(rain, T0 + 2 * HOUR, T0 + 4 * HOUR)).toBe(11);
  });
});

describe('how much rain floods an area', () => {
  it('uses the middle value of the rain before earlier floods', () => {
    const mm = Array<number>(24 * 9).fill(0);
    mm[10] = 9;
    mm[24 * 3 + 10] = 12;
    mm[24 * 6 + 10] = 20;
    const floods = [0, 3, 6].map((d) => new Date(T0 + (d * 24 + 13) * HOUR));
    expect(triggerFor(floods, series(mm))).toEqual({ mm: 12, learned: true });
  });
  it('ignores floods without rain, such as a burst pipe', () => {
    const floods = [1, 2, 3].map((d) => new Date(T0 + d * 24 * HOUR));
    expect(triggerFor(floods, series(Array<number>(100).fill(0)))).toEqual({
      mm: DEFAULT_TRIGGER_OFTEN,
      learned: false,
    });
  });
  it('falls back to a higher default for places that rarely flood', () => {
    expect(triggerFor([new Date(T0)], series([0, 0, 0]))).toEqual({
      mm: DEFAULT_TRIGGER_RARELY,
      learned: false,
    });
  });
});

describe('risk level', () => {
  const peak = (mm: number, chance: number | null = 90) => ({
    mm,
    chance,
    start: T0,
  });
  it('goes from none to possible to likely as rain nears the trigger', () => {
    expect(riskLevel(peak(8.9), 15, 4)).toBeNull();
    expect(riskLevel(peak(9), 15, 4)).toBe('possible');
    expect(riskLevel(peak(15), 15, 4)).toBe('likely');
  });
  it('one flooded day is never enough for likely', () => {
    expect(riskLevel(peak(60), 15, 1)).toBe('possible');
  });
  it('drops a level when the forecast is unsure', () => {
    expect(riskLevel(peak(20, 30), 15, 4)).toBe('possible');
    expect(riskLevel(peak(10, 30), 15, 4)).toBeNull();
    expect(riskLevel(peak(20, null), 15, 4)).toBe('likely');
  });
});

describe('reading the forecast service', () => {
  const place = (precipitation: (number | null)[]) => ({
    hourly: {
      time: precipitation.map((_, i) => T0 / 1000 + i * 3600),
      precipitation,
      precipitation_probability: precipitation.map(() => 50),
    },
  });
  it('accepts one place or several, and moves each value to the hour it covers', () => {
    const [one] = parseRain(place([1, null]), 1);
    expect(one).toEqual({
      start: [T0 - HOUR, T0],
      mm: [1, 0],
      chance: [50, 50],
    });
    expect(parseRain([place([1]), place([2])], 2)[1].mm).toEqual([2]);
  });
  it('refuses answers it does not understand', () => {
    expect(() => parseRain({ error: true }, 1)).toThrow();
    expect(() => parseRain(place([1]), 2)).toThrow();
    expect(() => parseRain(null, 1)).toThrow();
  });
  it('rounds places to a coarse grid before asking', () => {
    expect(cellKey(cellOf(23.8069, 90.3687))).toBe('23.8,90.4');
  });
});

describe('warning text', () => {
  const now = new Date('2026-07-01T04:20:00Z'); // 10:20 am in Dhaka
  it('gives times in Dhaka', () => {
    expect(dhakaWhen(new Date('2026-07-01T10:00:00Z'), now)).toBe(
      'around 4 pm today',
    );
    expect(dhakaWhen(new Date('2026-07-01T18:00:00Z'), now)).toBe(
      'around 12 am tomorrow',
    );
    expect(dhakaWhen(new Date('2026-07-01T04:00:00Z'), now)).toBe('now');
  });
  it('keeps real place names, in Bangla too, and drops links and numbers', () => {
    expect(safePlaceName('Mirpur 10 roundabout')).toBe('Mirpur 10 roundabout');
    expect(safePlaceName('মিরপুর ১০')).toBe('মিরপুর ১০');
    for (const bad of [
      'Win at prize.com',
      'https://x.y',
      'Call 01712345678',
      '<b>hi</b>',
      null,
    ])
      expect(safePlaceName(bad)).toBeNull();
  });
  it('lists at most three places', () => {
    expect(listPlaces(['A1', 'B1'])).toBe('A1 and B1');
    expect(listPlaces(['A1', 'B1', 'C1', 'D1', null])).toBe(
      'A1, B1, C1 and 2 more places',
    );
    expect(listPlaces([null])).toBe('1 place marked on the map');
  });
});
