import { IGenre } from './genre';

export interface ISong {
  id: string;
  title: string;
  duration?: number;
  audioFile?: string;
  album?: {
    id: string;
    title: string;
    coverImage?: string;
  };
  artist: {
    id: string;
    name: string;
  };
  genres?: IGenre[];
}
