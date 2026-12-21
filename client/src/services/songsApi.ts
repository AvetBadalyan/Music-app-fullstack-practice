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
      providesTags: [{ type: 'Song', id: 'LIST' }],
    }),
    getSongById: build.query<ISong, string>({
      query: (id) => `/songs/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Song', id }],
    }),
    searchSongs: build.query<ISong[], string>({
      query: (title) => ({
        url: '/songs/search',
        params: { title },
      }),
      providesTags: [{ type: 'Song', id: 'LIST' }],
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
      invalidatesTags: [{ type: 'Song', id: 'LIST' }, 'Album', 'Artist', 'Genre'],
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
