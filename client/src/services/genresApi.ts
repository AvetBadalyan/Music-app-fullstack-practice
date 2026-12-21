import { api } from './api';
import type { IGenre } from '../types/api';

const genresApi = api.injectEndpoints({
  endpoints: (build) => ({
    getAllGenres: build.query<IGenre[], void>({
      query: () => '/genres',
      providesTags: [{ type: 'Genre', id: 'LIST' }],
    }),
    getGenreById: build.query<IGenre, string>({
      query: (id) => `/genres/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Genre', id }],
    }),
    createGenre: build.mutation<IGenre, { name: string }>({
      query: (body) => ({
        url: '/genres',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Genre'],
    }),
    deleteGenre: build.mutation<void, string>({
      query: (id) => ({
        url: `/genres/${id}`,
        method: 'DELETE',
      }),
      // Removes genre + join-table rows; songs themselves are unaffected
      // but their genre lists change, so invalidate Song too.
      invalidatesTags: [{ type: 'Genre', id: 'LIST' }, 'Song'],
    }),
  }),
});

export const {
  useGetAllGenresQuery,
  useGetGenreByIdQuery,
  useCreateGenreMutation,
  useDeleteGenreMutation,
} = genresApi;
