/**
 * File size limits mirroring the backend: audio in `src/dto/song.dto.ts`,
 * images in `src/middlewares/fileUpload.ts`.
 *
 * Songs upload straight to Supabase Storage (50 MB per file on the free plan).
 * Images still go through the API, which runs on Vercel and accepts request
 * bodies up to 4.5 MB.
 */
export const UPLOAD_LIMITS = {
  audioBytes: 50 * 1024 * 1024,
  imageBytes: 4 * 1024 * 1024,
} as const;

/** The form error for a file over its limit, or null when the size is fine. */
export const getFileSizeError = (
  file: File | null,
  limitBytes: number,
): string | null => {
  if (!file || file.size <= limitBytes) return null;
  const limitMb = limitBytes / (1024 * 1024);
  return `"${file.name}" is too large. Choose a file of ${limitMb} MB or less.`;
};
