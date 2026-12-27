import {
  metresBetween,
  metresToLatDegrees,
  metresToLngDegrees,
  validPoint,
} from './geo';

describe('geo', () => {
  it('measures short distances in Dhaka to within a metre', () => {
    // 0.001° of latitude is about 111 m everywhere
    expect(metresBetween(23.8, 90.4, 23.801, 90.4)).toBeCloseTo(111.2, 0);
    expect(metresBetween(23.8, 90.4, 23.8, 90.4)).toBe(0);
  });

  it('is symmetric', () => {
    const d1 = metresBetween(23.8069, 90.3687, 23.7509, 90.3936);
    const d2 = metresBetween(23.7509, 90.3936, 23.8069, 90.3687);
    expect(d1).toBeCloseTo(d2, 6);
    expect(d1).toBeGreaterThan(6000);
    expect(d1).toBeLessThan(7000);
  });

  it('converts metres to degrees and back', () => {
    const lat = 23.8;
    expect(
      metresBetween(lat, 90.4, lat + metresToLatDegrees(150), 90.4),
    ).toBeCloseTo(150, 0);
    expect(
      metresBetween(lat, 90.4, lat, 90.4 + metresToLngDegrees(150, lat)),
    ).toBeCloseTo(150, 0);
  });

  it('accepts numbers and numeric text', () => {
    expect(validPoint(23.8, 90.4)).toEqual({ lat: 23.8, lng: 90.4 });
    expect(validPoint('23.806900', '90.368700')).toEqual({
      lat: 23.8069,
      lng: 90.3687,
    });
  });

  it('rejects missing, out-of-range and 0,0 points', () => {
    expect(validPoint(0, 0)).toBeNull();
    expect(validPoint(91, 90)).toBeNull();
    expect(validPoint(23.8, 181)).toBeNull();
    expect(validPoint(Number.NaN, 90)).toBeNull();
    expect(validPoint(undefined, 90)).toBeNull();
    expect(validPoint('abc', 90)).toBeNull();
  });
});
