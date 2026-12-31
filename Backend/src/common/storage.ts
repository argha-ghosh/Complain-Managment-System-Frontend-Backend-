import { Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import type { Request } from 'express';

/**
 * Everything people upload lives in one folder, so one disk (or one backup) covers it:
 *
 *   <STORAGE_DIR>/uploads        photos, served publicly
 *   <STORAGE_DIR>/private/nid    officers' ID scans, never served publicly
 *
 * STORAGE_DIR defaults to Backend/storage. A relative path is taken from Backend.
 * It is read when it is needed, because .env is loaded after the controllers.
 */
export type StorageFolder =
  | 'uploads'
  | 'uploads/complaints'
  | 'uploads/repairs'
  | 'private/nid';

const FOLDERS: StorageFolder[] = [
  'uploads',
  'uploads/complaints',
  'uploads/repairs',
  'private/nid',
];

const BACKEND_ROOT = path.resolve(__dirname, '..', '..');

export function storageRoot(): string {
  return path.resolve(BACKEND_ROOT, process.env.STORAGE_DIR || 'storage');
}

export function storagePath(folder: StorageFolder, fileName = ''): string {
  // basename: a stored name can never point outside its folder
  return path.join(storageRoot(), folder, path.basename(fileName));
}

/** Multer `destination` that saves into one of the storage folders. */
export function saveTo(folder: StorageFolder) {
  return (
    _req: Request,
    _file: Express.Multer.File,
    done: (error: Error | null, destination: string) => void,
  ) => {
    const dir = storagePath(folder);
    fs.mkdir(dir, { recursive: true }, (error) => done(error, dir));
  };
}

/** Creates the folders at start-up, so a wrong or read-only disk shows at once. */
export function prepareStorage() {
  const root = storageRoot();
  try {
    for (const folder of FOLDERS)
      fs.mkdirSync(storagePath(folder), { recursive: true });
    fs.accessSync(root, fs.constants.W_OK);
  } catch (error) {
    throw new Error(
      `Can't write to the storage folder ${root}. Check STORAGE_DIR and the disk's mount path.`,
      { cause: error },
    );
  }
  if (process.env.NODE_ENV === 'production' && !process.env.STORAGE_DIR) {
    new Logger('Storage').warn(
      `STORAGE_DIR is not set: uploads go to ${root}, which many hosts erase on every deploy.`,
    );
  }
}
