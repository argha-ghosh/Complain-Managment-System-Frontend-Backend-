import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import sharp from 'sharp';
import { hashDistance, photoHash, SAME_PHOTO_MAX_DISTANCE } from './photo-hash';

/** Random coloured blocks: each seed gives a different picture. */
async function picture(seed: number, width = 1200, quality = 90) {
  let x = seed * 9301 + 49297;
  const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
  const raw = Buffer.alloc(12 * 8 * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = Math.floor(rnd() * 256);
  return sharp(raw, { raw: { width: 12, height: 8, channels: 3 } })
    .resize(width, Math.round((width * 2) / 3), { kernel: 'nearest' })
    .jpeg({ quality })
    .toBuffer();
}

describe('photo fingerprint', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'photo-hash-'));
  const save = async (name: string, data: Buffer) => {
    const file = path.join(dir, name);
    await fs.promises.writeFile(file, data);
    return file;
  };
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('gives the same photo, re-saved smaller and blurrier, a near-identical fingerprint', async () => {
    const original = await photoHash(await save('a.jpg', await picture(1)));
    const resaved = await photoHash(
      await save('b.jpg', await picture(1, 640, 55)),
    );
    expect(original).toMatch(/^[0-9a-f]{16}$/);
    expect(hashDistance(original, resaved)).toBeLessThanOrEqual(
      SAME_PHOTO_MAX_DISTANCE,
    );
  });

  it('tells different photos apart', async () => {
    const one = await photoHash(await save('c.jpg', await picture(2)));
    const two = await photoHash(await save('d.jpg', await picture(3)));
    expect(hashDistance(one, two)).toBeGreaterThan(SAME_PHOTO_MAX_DISTANCE);
  });

  it('returns null for a file that is not an image', async () => {
    expect(
      await photoHash(await save('e.jpg', Buffer.from('not an image'))),
    ).toBeNull();
  });

  it('counts differing bits', () => {
    expect(hashDistance('0000000000000000', '0000000000000000')).toBe(0);
    expect(hashDistance('0000000000000000', '000000000000000f')).toBe(4);
    expect(hashDistance('ffffffffffffffff', '0000000000000000')).toBe(64);
  });
});
