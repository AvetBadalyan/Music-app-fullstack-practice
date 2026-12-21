import multer from 'multer';
import type { Request } from 'express';
import { ValidationError } from '../utils/errors';

const memoryStorage = multer.memoryStorage();

const makeMimePrefixFilter =
  (allowedPrefix: string, rejectionMessage: string) =>
  (_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    if (file.mimetype.startsWith(allowedPrefix)) {
      cb(null, true);
    } else {
      cb(new ValidationError(rejectionMessage));
    }
  };

/**
 * Images still pass through the API, so they must fit in Vercel's 4.5 MB
 * request body limit. Songs upload straight to storage instead.
 */
export const MAX_IMAGE_FILE_BYTES = 4 * 1024 * 1024;

export const validateImageUpload = multer({
  storage: memoryStorage,
  fileFilter: makeMimePrefixFilter('image/', 'Only image files are allowed!'),
  limits: {
    fileSize: MAX_IMAGE_FILE_BYTES,
  },
});
