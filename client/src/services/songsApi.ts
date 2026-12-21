import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { api } from './api';
import { supabase } from './supabaseClient';
import { readAudioDuration } from '../utils/readAudioDuration';
import type { ISong } from '../types/api';

interface CreateSongPayload {
  title: string;
  artistId: string;
  audioFile: File;
  albumId?: string;
  genreIds?: string[];
}

/** Where the API says to upload the audio file. */
interface UploadTarget {
  bucket: string;
  path: string;
  token: string;
}

/** An error in the API's `{ error }` shape, so forms show it like any other. */
const formError = (message: string): FetchBaseQueryError => ({
  status: 'CUSTOM_ERROR',
  error: message,
  data: { error: message },
});

export const songsApi = api.injectEndpoints({
  endpoints: (build) => ({
    getAllSongs: build.query<ISong[], void>({
      query: () => '/songs',
      providesTags: ['Song'],
    }),
    getSongById: build.query<ISong, string>({
      query: (id) => `/songs/${id}`,
      providesTags: ['Song'],
    }),
    searchSongs: build.query<ISong[], string>({
      query: (title) => ({
        url: '/songs/search',
        params: { title },
      }),
      providesTags: ['Song'],
    }),
    // Audio goes straight from the browser to Supabase Storage, because the
    // API runs on Vercel, which rejects request bodies over 4.5 MB.
    createSong: build.mutation<ISong, CreateSongPayload>({
      queryFn: async (
        { title, artistId, audioFile, albumId, genreIds },
        _api,
        _extraOptions,
        baseQuery,
      ) => {
        let duration: number;
        try {
          duration = await readAudioDuration(audioFile);
        } catch (error) {
          return { error: formError((error as Error).message) };
        }

        // 1. A signed upload URL for this artist's folder.
        const target = await baseQuery({
          url: '/songs/upload-url',
          method: 'POST',
          body: {
            artistId,
            fileName: audioFile.name,
            contentType: audioFile.type,
            fileSize: audioFile.size,
          },
        });
        if (target.error) return { error: target.error };
        const { bucket, path, token } = target.data as UploadTarget;

        // 2. The file itself, straight to storage.
        const { error: uploadError } = await supabase.storage
          .from(bucket)
          .uploadToSignedUrl(path, token, audioFile, {
            contentType: audioFile.type,
          });
        if (uploadError) {
          return { error: formError(`Upload failed: ${uploadError.message}`) };
        }

        // 3. The song record, pointing at the uploaded file.
        const created = await baseQuery({
          url: '/songs',
          method: 'POST',
          body: { title, artistId, albumId, genreIds, audioPath: path, duration },
        });
        if (created.error) return { error: created.error };
        return { data: created.data as ISong };
      },
      invalidatesTags: ['Song', 'Artist', 'Album', 'Genre'],
    }),
    deleteSong: build.mutation<void, string>({
      query: (id) => ({
        url: `/songs/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Song', 'Album', 'Artist', 'Genre'],
    }),
  }),
});

export const {
  useGetAllSongsQuery,
  useGetSongByIdQuery,
  useSearchSongsQuery,
  useCreateSongMutation,
  useDeleteSongMutation,
} = songsApi;
