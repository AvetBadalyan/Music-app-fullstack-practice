import { supabase } from './supabaseClient';

const SONGS_BUCKET = 'Songs';

const sanitizeStorageName = (value: string, fallback: string): string => {
  const sanitized = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9']+/g, '-')
    .replace(/^-+|-+$/g, '');
  return sanitized || fallback;
};

const getExtension = (filename: string): string => {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot) : '';
};

const buildStoragePath = (entityName: string, originalFileName: string): string => {
  const ext = getExtension(originalFileName);
  const base = ext ? originalFileName.slice(0, -ext.length) : originalFileName;
  return `${sanitizeStorageName(entityName, 'entity')}/${sanitizeStorageName(base, 'file')}${ext}`;
};

export interface UploadResult {
  publicUrl: string;
  storagePath: string;
}

const uploadToBucket = async (
  bucketName: string,
  file: File,
  entityName: string,
): Promise<UploadResult> => {
  let storagePath = buildStoragePath(entityName, file.name);

  let { error } = await supabase.storage
    .from(bucketName)
    .upload(storagePath, file, { contentType: file.type, upsert: false });

  if (error?.message?.includes('already exists') || error?.message?.includes('Duplicate')) {
    const ext = getExtension(file.name);
    const base = ext ? file.name.slice(0, -ext.length) : file.name;
    storagePath = buildStoragePath(entityName, `${base}-${Date.now()}${ext}`);
    const retry = await supabase.storage
      .from(bucketName)
      .upload(storagePath, file, { contentType: file.type, upsert: false });
    error = retry.error;
  }

  if (error) throw new Error(`Failed to upload file: ${error.message}`);

  const { data: { publicUrl } } = supabase.storage.from(bucketName).getPublicUrl(storagePath);
  return { publicUrl, storagePath };
};

/**
 * Upload an audio file directly to Supabase Storage from the browser.
 * Bypasses Vercel's 4.5 MB serverless body limit.
 */
export const uploadSongAudio = async (file: File, artistName: string): Promise<UploadResult> =>
  uploadToBucket(SONGS_BUCKET, file, artistName);

/**
 * Delete a song audio file from storage.
 * Called if song creation fails after the file was already uploaded.
 */
export const deleteSongAudio = async (storagePath: string): Promise<void> => {
  const { error } = await supabase.storage.from(SONGS_BUCKET).remove([storagePath]);
  if (error) console.error('Failed to clean up uploaded file:', error.message);
};
