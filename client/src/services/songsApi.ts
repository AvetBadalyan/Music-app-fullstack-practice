import { api } from './api';
import type { ISong } from '../types/api';

interface CreateSongPayload {
  title: string;
  artistId: string;
  audioUrl: string;
  duration: number;
  albumId?: string;
  genreIds?: string[];
}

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
    createSong: build.mutation<ISong, CreateSongPayload>({
      query: ({ title, artistId, audioUrl, duration, albumId, genreIds }) => ({
        url: '/songs',
        method: 'POST',
        body: {
          title,
          artistId,
          audioUrl,
          duration,
          albumId,
          genreIds,
        },
      }),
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
