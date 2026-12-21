import { randomUUID } from 'crypto';
import path from 'path';

const sanitizeStorageName = (value: string, fallback: string): string => {
  const sanitizedValue = value
    .normalize('NFKD') // decompose accented letters into base letter + mark
    .replace(/[\u0300-\u036f]/g, '') // remove accent marks
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '') // remove reserved path characters and control chars
    .toLowerCase()
    .replace(/[^a-z0-9']+/g, '-') // replace non-alphanumeric runs except apostrophes with a hyphen
    .replace(/^-+|-+$/g, ''); // trim hyphens from the start or end

  return sanitizedValue || fallback;
};

/** The folder holding an entity's files, e.g. "Ray Charles" -> "ray-charles". */
const buildStorageFolder = (entityName: string): string =>
  sanitizeStorageName(entityName, 'entity');

const buildStoragePath = (
  entityName: string,
  originalFileName: string,
  suffix = '',
): string => {
  const extension = path.extname(originalFileName);
  const fileName = sanitizeStorageName(
    path.basename(originalFileName, extension),
    'file',
  );

  return `${buildStorageFolder(entityName)}/${fileName}${suffix}${extension}`;
};

/**
 * Like buildStoragePath, plus a short random suffix, so uploading a file with
 * the same name twice stores a second object instead of failing.
 */
const buildUniqueStoragePath = (
  entityName: string,
  originalFileName: string,
): string =>
  buildStoragePath(entityName, originalFileName, `-${randomUUID().slice(0, 8)}`);

export { buildStorageFolder, buildStoragePath, buildUniqueStoragePath };
