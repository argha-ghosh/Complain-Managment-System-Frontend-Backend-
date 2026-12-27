import { BadRequestException, Logger } from '@nestjs/common';
import { promises as fs } from 'fs';
import sharp from 'sharp';

const logger = new Logger('Images');
const MAX_SIDE = 1920;

/**
 * Re-encodes an uploaded photo in place: turns it upright, shrinks it to at most
 * 1920 px, and drops all metadata (GPS position, camera, time). Files that are not
 * real images are deleted and rejected.
 */
export async function cleanUploadedImage(
  file?: Express.Multer.File | null,
): Promise<void> {
  if (!file?.path) return;
  const input = file.path;
  const output = `${input}.clean`;
  try {
    let image = sharp(input, { failOn: 'error' }).rotate().resize({
      width: MAX_SIDE,
      height: MAX_SIDE,
      fit: 'inside',
      withoutEnlargement: true,
    });
    const ext = input.toLowerCase().split('.').pop();
    if (ext === 'png') image = image.png({ compressionLevel: 9 });
    else if (ext === 'webp') image = image.webp({ quality: 82 });
    else image = image.jpeg({ quality: 82, mozjpeg: true });
    // sharp leaves metadata out unless .withMetadata() is asked for
    const info = await image.toFile(output);
    await fs.rename(output, input);
    file.size = info.size;
  } catch (err) {
    await fs.rm(output, { force: true });
    await fs.rm(input, { force: true });
    logger.warn(`Rejected upload ${file.originalname}: ${String(err)}`);
    throw new BadRequestException(
      'That file is not a readable image. Please choose a JPG, PNG or WebP photo.',
    );
  }
}
