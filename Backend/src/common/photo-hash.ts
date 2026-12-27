import sharp from 'sharp';

/**
 * A 64-bit "difference hash" of a photo, as 16 hex characters.
 *
 * The photo is shrunk to 9×8 grey pixels and each bit records whether a pixel is
 * brighter than its right-hand neighbour. Re-saving, resizing or light edits barely
 * change it, so the same photo uploaded twice gives (nearly) the same hash, while
 * different scenes differ in many bits.
 */
export async function photoHash(path: string): Promise<string | null> {
  try {
    const pixels = await sharp(path)
      .greyscale()
      .resize(9, 8, { fit: 'fill' })
      .raw()
      .toBuffer();
    let bits = 0n;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const left = pixels[y * 9 + x];
        const right = pixels[y * 9 + x + 1];
        bits = (bits << 1n) | (left > right ? 1n : 0n);
      }
    }
    return bits.toString(16).padStart(16, '0');
  } catch {
    return null;
  }
}

/** How many of the 64 bits differ between two hashes (0 = identical). */
export function hashDistance(a: string, b: string): number {
  let diff = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let count = 0;
  while (diff) {
    count += Number(diff & 1n);
    diff >>= 1n;
  }
  return count;
}

/** At or below this many differing bits two photos are treated as the same picture. */
export const SAME_PHOTO_MAX_DISTANCE = 5;
