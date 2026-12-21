import { supabase } from './supabaseClient';

// Must match SUPABASE_SONGS_BUCKET on the server (the API checks the URL against it).
const SONGS_BUCKET = 'Songs';

// Same rules as sanitizeStorageName in src/utils/storagePath.ts (the client
// cannot import from the server), so one name gives the same path on both sides.
const sanitizeStorageName = (value: string, fallback: string): string =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    // eslint-disable-next-line no-control-regex -- same pattern as the server
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9']+/g, '-')
    .replace(/^-+|-+$/g, '') || fallback;

export interface UploadResult {
  publicUrl: string;
  storagePath: string;
}

/**
 * Upload a song file straight from the browser to Supabase Storage, so it
 * never passes through Vercel's 4.5 MB serverless request limit.
 *
 * Path: <artist>/<random-id>-<file-name>.<ext>. The random id makes every
 * path unique, so uploads never collide and no retry logic is needed.
 */
export const uploadSongAudio = async (
  file: File,
  artistName: string,
): Promise<UploadResult> => {
  const dot = file.name.lastIndexOf('.');
  const baseName = dot >= 0 ? file.name.slice(0, dot) : file.name;
  // Keep only a plain extension such as ".mp3"; anything odd is dropped.
  const rawExtension = dot >= 0 ? file.name.slice(dot) : '';
  const extension = /^\.[a-z0-9]{1,5}$/i.test(rawExtension) ? rawExtension : '';

  const storagePath = `${sanitizeStorageName(artistName, 'entity')}/${crypto.randomUUID()}-${sanitizeStorageName(baseName, 'file')}${extension}`;

  const { error } = await supabase.storage
    .from(SONGS_BUCKET)
    .upload(storagePath, file, { contentType: file.type });
  if (error) throw new Error(`Failed to upload file: ${error.message}`);

  const { data } = supabase.storage.from(SONGS_BUCKET).getPublicUrl(storagePath);
  return { publicUrl: data.publicUrl, storagePath };
};

/** Remove an uploaded file. Used when song creation fails after the upload. */
export const deleteSongAudio = async (storagePath: string): Promise<void> => {
  const { error } = await supabase.storage.from(SONGS_BUCKET).remove([storagePath]);
  if (error) console.error('Failed to clean up uploaded file:', error.message);
};
