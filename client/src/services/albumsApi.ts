import { api } from './api';
import type { IAlbum } from '../types/api';

interface CreateAlbumPayload {
  title: string;
  releaseDate?: string;
  coverImage?: File;
  artistId: string;
}

export const albumsApi = api.injectEndpoints({
  endpoints: (build) => ({
    getAllAlbums: build.query<IAlbum[], void>({
      query: () => '/albums',
      providesTags: [{ type: 'Album', id: 'LIST' }],
    }),
    getAlbumById: build.query<IAlbum, string>({
      query: (id) => `/albums/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Album', id }],
    }),
    createAlbum: build.mutation<IAlbum, CreateAlbumPayload>({
      query: ({ title, artistId, releaseDate, coverImage }) => {
        const formData = new FormData();
        formData.append('title', title);
        formData.append('artistId', artistId);
        if (releaseDate) formData.append('releaseDate', releaseDate);
        if (coverImage) formData.append('coverImage', coverImage);
        return {
          url: '/albums',
          method: 'POST',
          body: formData,
        };
      },
      invalidatesTags: ['Album', 'Artist'],
    }),
    deleteAlbum: build.mutation<void, string>({
      query: (id) => ({
        url: `/albums/${id}`,
        method: 'DELETE',
      }),
      // Deleting an album DB-cascades to its songs.
      invalidatesTags: [{ type: 'Album', id: 'LIST' }, 'Song', 'Artist', 'Genre'],
    }),
    searchAlbums: build.query<IAlbum[], string>({
      query: (title) => ({
        url: '/albums/search',
        params: { title },
      }),
      providesTags: [{ type: 'Album', id: 'LIST' }],
    }),
    getRecentAlbums: build.query<IAlbum[], void>({
      query: () => ({
        url: '/albums',
        params: { sort: 'releaseDate', order: 'desc' },
      }),
      providesTags: [{ type: 'Album', id: 'LIST' }],
    }),
  }),
});

export const {
  useGetAllAlbumsQuery,
  useGetAlbumByIdQuery,
  useCreateAlbumMutation,
  useDeleteAlbumMutation,
  useSearchAlbumsQuery,
  useGetRecentAlbumsQuery,
} = albumsApi;
