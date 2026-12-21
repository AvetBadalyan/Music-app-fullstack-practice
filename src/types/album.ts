export interface IAlbum {
  id: string;
  title: string;
  releaseDate?: string;
  coverImage?: string;
  artist?: {
    id: string;
    name: string;
  };
  songs?: {
    id: string;
    title: string;
    duration?: number;
    audioFile?: string;
    album?: {
      id: string;
      title: string;
      coverImage?: string;
    };
    artist?: {
      id: string;
      name: string;
    };
    genres?: {
      id: string;
      name: string;
    }[];
  }[];
}
