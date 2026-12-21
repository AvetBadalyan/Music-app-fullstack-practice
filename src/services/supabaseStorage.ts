import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { StorageError } from '../utils/errors';
import { requireEnv } from '../utils/env';
import { buildStoragePath, buildUniqueStoragePath } from '../utils/storagePath';
import type {
  StorageConfig,
  StoredFileInfo,
  UploadFileInput,
  UploadTarget,
} from '../types/supabase';

/**
 * Cache lifetime (seconds) for uploaded images. Covers and artist images are
 * effectively immutable once uploaded (a new upload gets a new storage path),
 * so we let browsers and CDNs cache them for a year. This drives the
 * `cache-control` header Supabase returns on the public URL.
 */
const IMAGE_CACHE_CONTROL = '31536000';

class SupabaseStorage {
  private readonly buckets: StorageConfig['buckets'];
  private readonly client: SupabaseClient;

  constructor() {
    const config: StorageConfig = {
      projectUrl: requireEnv('SUPABASE_URL'),
      secretKey: requireEnv('SUPABASE_SECRET_KEY'),
      buckets: {
        songs: requireEnv('SUPABASE_SONGS_BUCKET'),
        albumCovers: requireEnv('SUPABASE_ALBUM_COVERS_BUCKET'),
        artistImages: requireEnv('SUPABASE_ARTIST_IMAGES_BUCKET'),
      },
    };

    this.buckets = config.buckets;
    this.client = createClient(config.projectUrl, config.secretKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  /**
   * Upload a file to the given bucket and return its public URL.
   * Generic helper used by all bucket-specific upload methods below.
   */
  private async uploadToBucket(
    bucketName: string,
    {
      fileBuffer,
      entityName,
      originalFileName,
      mimeType,
      upsert = false,
    }: UploadFileInput,
    cacheControl?: string,
  ): Promise<string> {
    const storagePath = buildStoragePath(entityName, originalFileName);
    const bucketStorage = this.client.storage.from(bucketName);

    const { error } = await bucketStorage.upload(storagePath, fileBuffer, {
      contentType: mimeType,
      ...(cacheControl ? { cacheControl } : {}),
      upsert,
    });

    if (error) {
      throw new StorageError(`Failed to upload file: ${error.message}`);
    }

    const {
      data: { publicUrl },
    } = bucketStorage.getPublicUrl(storagePath);

    if (!publicUrl) {
      throw new StorageError('Failed to retrieve URL for uploaded file');
    }

    return publicUrl;
  }

  uploadSongAudio(input: UploadFileInput): Promise<string> {
    return this.uploadToBucket(this.buckets.songs, input);
  }

  /**
   * A one-time signed URL the browser uploads a song's audio to directly.
   *
   * Audio does not pass through the API because Vercel caps a function's
   * request body at 4.5 MB, smaller than most MP3s.
   */
  async createSongUploadUrl(
    artistName: string,
    originalFileName: string,
  ): Promise<UploadTarget> {
    const storagePath = buildUniqueStoragePath(artistName, originalFileName);
    const { data, error } = await this.client.storage
      .from(this.buckets.songs)
      .createSignedUploadUrl(storagePath);

    if (error) {
      throw new StorageError(`Failed to create upload URL: ${error.message}`);
    }

    return { bucket: this.buckets.songs, path: data.path, token: data.token };
  }

  /** Size and type of an uploaded song file, or null if nothing is stored there. */
  async getSongFileInfo(storagePath: string): Promise<StoredFileInfo | null> {
    const { data, error } = await this.client.storage
      .from(this.buckets.songs)
      .info(storagePath);

    if (error) {
      const status = (error as { status?: number }).status;
      if (status === 400 || status === 404) return null;
      throw new StorageError(`Failed to read file info: ${error.message}`);
    }

    return { size: data.size, contentType: data.contentType };
  }

  getSongPublicUrl(storagePath: string): string {
    return this.client.storage.from(this.buckets.songs).getPublicUrl(storagePath)
      .data.publicUrl;
  }

  uploadAlbumCover(input: UploadFileInput): Promise<string> {
    return this.uploadToBucket(this.buckets.albumCovers, input, IMAGE_CACHE_CONTROL);
  }

  uploadArtistImage(input: UploadFileInput): Promise<string> {
    return this.uploadToBucket(this.buckets.artistImages, input, IMAGE_CACHE_CONTROL);
  }

  /**
   * Remove an object from storage by its public URL. Checks each known
   * bucket marker so it works for songs, album covers, and artist images.
   * Silently ignores URLs that don't belong to any of our buckets (e.g.
   * external image URLs).
   */
  async deleteByPublicUrl(publicUrl: string): Promise<void> {
    for (const bucketName of Object.values(this.buckets)) {
      const bucketUrlPrefix = `/storage/v1/object/public/${bucketName}/`;
      const prefixIndex = publicUrl.indexOf(bucketUrlPrefix);
      if (prefixIndex === -1) continue;

      const encodedPath = publicUrl.slice(prefixIndex + bucketUrlPrefix.length);
      if (!encodedPath) return;

      let storagePath: string;
      try {
        storagePath = decodeURIComponent(encodedPath);
      } catch {
        storagePath = encodedPath;
      }

      const { error } = await this.client.storage
        .from(bucketName)
        .remove([storagePath]);

      if (error) {
        throw new StorageError(
          `Failed to delete storage object: ${error.message}`,
        );
      }
      return;
    }
    // URL doesn't belong to any of our buckets — no-op.
  }
}

export { SupabaseStorage };
