import { api } from './api';
import type { IArtist } from '../types/api';

interface CreateArtistPayload {
  name: string;
  bio?: string;
  profilePicture?: File;
}

export const artistsApi = api.injectEndpoints({
  endpoints: (build) => ({
    getAllArtists: build.query<IArtist[], void>({
      query: () => '/artists',
      providesTags: [{ type: 'Artist', id: 'LIST' }],
    }),
    getArtistById: build.query<IArtist, string>({
      query: (id) => `/artists/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Artist', id }],
    }),
    searchArtists: build.query<IArtist[], string>({
      query: (name) => ({
        url: '/artists/search',
        params: { name },
      }),
      providesTags: [{ type: 'Artist', id: 'LIST' }],
    }),
    createArtist: build.mutation<IArtist, CreateArtistPayload>({
      query: ({ name, bio, profilePicture }) => {
        const formData = new FormData();
        formData.append('name', name);
        if (bio) formData.append('bio', bio);
        if (profilePicture) formData.append('profilePicture', profilePicture);
        return {
          url: '/artists',
          method: 'POST',
          body: formData,
        };
      },
      invalidatesTags: ['Artist'],
    }),
    deleteArtist: build.mutation<void, string>({
      query: (id) => ({
        url: `/artists/${id}`,
        method: 'DELETE',
      }),
      // Deleting an artist DB-cascades to their albums and songs.
      invalidatesTags: [{ type: 'Artist', id: 'LIST' }, 'Album', 'Song', 'Genre'],
    }),
  }),
});

export const {
  useGetAllArtistsQuery,
  useGetArtistByIdQuery,
  useSearchArtistsQuery,
  useCreateArtistMutation,
  useDeleteArtistMutation,
} = artistsApi;
