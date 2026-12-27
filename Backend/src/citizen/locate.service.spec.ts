import { CORPORATIONS } from './locations.data';
import { LocateService, matchPlace, placeKey } from './locate.service';

const dhaka = CORPORATIONS.filter((c) => c.short !== 'CCC');
const chattogram = CORPORATIONS.filter((c) => c.short === 'CCC');

describe('ward list', () => {
  it.each([
    ['DNCC', 54],
    ['DSCC', 75],
    ['CCC', 41],
  ])('%s has every ward from 1 to %i exactly once', (short, count) => {
    const corp = CORPORATIONS.find((c) => c.short === short);
    const numbers = corp.zones
      .flatMap((z) => z.wards.map((w) => Number(w.name.replace('Ward ', ''))))
      .sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: count }, (_, i) => i + 1));
    for (const z of corp.zones)
      for (const w of z.wards) expect(w.areas.length).toBeGreaterThan(0);
  });
});

describe('place names', () => {
  it('ignores the usual spelling differences', () => {
    expect(placeKey('Kamrangirchor')).toEqual(placeKey('Kamrangirchar'));
    expect(placeKey('Gosaildangga')).toEqual(placeKey('Gosaildanga'));
    expect(placeKey('Fakirapool')).toEqual(placeKey('Fakirapul'));
    expect(placeKey('Huzurpara')).toEqual(placeKey('Hujurpara'));
    expect(placeKey('Mirpur Section-10')).toEqual(
      placeKey('Mirpur Section 10'),
    );
  });
});

describe('matching a map point to a ward', () => {
  // Names as OpenStreetMap returns them, nearest first
  it.each([
    [
      ['Sector 7', 'Uttara'],
      'Dhaka North City Corporation',
      'Zone 1',
      'Ward 1',
    ],
    [
      ['Sector 12', 'Uttara'],
      'Dhaka North City Corporation',
      'Zone 6',
      'Ward 51',
    ],
    [
      ['Folpotti', 'East Monipur', 'Kazipara'],
      'Dhaka North City Corporation',
      'Zone 2',
      'Ward 14',
    ],
    [
      ['Aziz Moholla', 'Mohammadia Housing Society', 'Shyamoli'],
      'Dhaka North City Corporation',
      'Zone 5',
      'Ward 33',
    ],
    [['Fakirapool'], 'Dhaka South City Corporation', 'Zone 1', 'Ward 9'],
    [
      ['Huzurpara', 'Kamrangirchor'],
      'Dhaka South City Corporation',
      'Zone 3',
      'Ward 56',
    ],
  ])('%j → %s, %s, %s', (names, corporation, zone, ward) => {
    expect(matchPlace(names, dhaka)).toMatchObject({ corporation, zone, ward });
  });

  it('finds Chattogram wards by name', () => {
    expect(matchPlace(['Gosaildangga', 'Agrabad'], chattogram)).toMatchObject({
      corporation: 'Chattogram City Corporation',
      ward: 'Ward 36',
    });
  });

  it('leaves the ward blank when two wards match equally, but keeps the zone', () => {
    expect(matchPlace(['North Jatrabari', 'Jatrabari'], dhaka)).toMatchObject({
      corporation: 'Dhaka South City Corporation',
      zone: 'Zone 5',
      ward: null,
    });
  });

  it('returns nothing for names it does not know', () => {
    expect(matchPlace(['Somewhere Else'], dhaka)).toBeNull();
  });
});

describe('LocateService', () => {
  it('says when a point is outside all three corporations, without a lookup', async () => {
    const place = await new LocateService().locate(24.9, 91.87); // Sylhet
    expect(place.inside).toBe(false);
  });

  it('knows a Chattogram point from its position alone', async () => {
    const place = await new LocateService().locate(22.33, 91.81);
    expect(place).toMatchObject({
      inside: true,
      corporation: 'Chattogram City Corporation',
    });
  });
});

describe('things that must not match', () => {
  it('never matches on a bare number such as a road number', () => {
    expect(matchPlace(['Road 2'], dhaka)).toBeNull();
  });

  it('does not treat "Mirpur Road" as all of Mirpur', () => {
    const m = matchPlace(['Mirpur 7'], dhaka);
    expect(m?.ward).toBeNull();
    expect(m?.corporation).toBe('Dhaka North City Corporation');
  });
});

describe('direction words', () => {
  it('reads Bangla "Dakkhin" as South', () => {
    expect(
      matchPlace(['Dakkhin Agrabad', 'Agrabad'], chattogram),
    ).toMatchObject({ ward: 'Ward 27' });
    expect(matchPlace(['Uttar Agrabad'], chattogram)).toMatchObject({
      ward: 'Ward 24',
    });
  });

  it('still matches when the map leaves the direction out', () => {
    expect(matchPlace(['Kattali'], chattogram)).toMatchObject({
      zone: null,
      ward: null,
    });
    expect(matchPlace(['Patenga'], chattogram)?.corporation).toBe(
      'Chattogram City Corporation',
    );
  });
});
