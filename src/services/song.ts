import { ILike } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Song } from '../entities/Song';
import { Artist } from '../entities/Artist';
import { Album } from '../entities/Album';
import { Genre } from '../entities/Genre';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors';
import { buildStorageFolder } from '../utils/storagePath';
import { SupabaseStorage } from './supabaseStorage';
import type { ISong } from '../types/song';
import type { CreateSongDto, CreateSongUploadUrlDto } from '../dto/song.dto';
import type { UploadTarget } from '../types/supabase';

export class SongService {
  private songRepository = AppDataSource.getRepository(Song);
  private artistRepository = AppDataSource.getRepository(Artist);
  private albumRepository = AppDataSource.getRepository(Album);
  private genreRepository = AppDataSource.getRepository(Genre);
  private supabaseStorage = new SupabaseStorage();

  /**
   * Step 1 of creating a song: a signed URL the browser uploads the audio to,
   * inside the artist's folder in the songs bucket.
   */
  public async createUploadUrl(
    uploadData: CreateSongUploadUrlDto,
  ): Promise<UploadTarget> {
    const artist = await this.findArtist(uploadData.artistId);

    return this.supabaseStorage.createSongUploadUrl(
      artist.name,
      uploadData.fileName,
    );
  }

  /**
   * Step 2: save the song once its audio is in storage. If anything is
   * rejected, the uploaded file is removed so it is not left orphaned.
   */
  public async create(songData: CreateSongDto): Promise<ISong> {
    try {
      return await this.saveUploadedSong(songData);
    } catch (error) {
      await this.discardUnusedUpload(songData.audioPath);
      throw error;
    }
  }

  private async findArtist(artistId: string): Promise<Artist> {
    const artist = await this.artistRepository.findOne({
      where: { id: artistId },
    });

    if (!artist) {
      throw new NotFoundError(`Artist with ID ${artistId} not found`);
    }

    return artist;
  }

  private async saveUploadedSong(songData: CreateSongDto): Promise<ISong> {
    const artist = await this.findArtist(songData.artistId);

    let album: Album | undefined = undefined;
    if (songData.albumId) {
      const foundAlbum = await this.albumRepository.findOne({
        where: { id: songData.albumId },
      });

      if (!foundAlbum) {
        throw new NotFoundError(
          `Album with ID ${songData.albumId} not found`,
        );
      }

      album = foundAlbum;
    }

    let genres: Genre[] = [];
    if (songData.genreIds && songData.genreIds.length > 0) {
      genres = await this.genreRepository.findByIds(songData.genreIds);

      if (genres.length !== songData.genreIds.length) {
        throw new NotFoundError('One or more genres not found');
      }
    }

    // The path must be one handed out for this artist by createUploadUrl.
    const [folder] = songData.audioPath.split('/');
    if (folder !== buildStorageFolder(artist.name)) {
      throw new ValidationError('The audio file does not belong to this artist.');
    }

    const fileInfo = await this.supabaseStorage.getSongFileInfo(
      songData.audioPath,
    );
    if (!fileInfo) {
      throw new ValidationError('The audio file was not uploaded. Please try again.');
    }
    if (!fileInfo.contentType?.startsWith('audio/')) {
      throw new ValidationError('Only audio files are allowed!');
    }

    const audioUrl = this.supabaseStorage.getSongPublicUrl(songData.audioPath);
    if (await this.songRepository.existsBy({ audioFile: audioUrl })) {
      throw new ConflictError('This audio file is already used by another song.');
    }

    const songCreateData: Partial<Song> = {
      title: songData.title,
      duration: songData.duration,
      audioFile: audioUrl,
      artist,
      genres,
    };

    if (album) {
      songCreateData.album = album;
    }

    const song = this.songRepository.create(songCreateData);
    const savedSong = (await this.songRepository.save(song)) as Song;

    return this.getById(savedSong.id);
  }

  /** Remove an uploaded file that no song ended up using. Never fails the request. */
  private async discardUnusedUpload(audioPath: string): Promise<void> {
    try {
      const audioUrl = this.supabaseStorage.getSongPublicUrl(audioPath);
      if (await this.songRepository.existsBy({ audioFile: audioUrl })) return;

      await this.supabaseStorage.deleteByPublicUrl(audioUrl);
    } catch (cleanupError) {
      console.error('Failed to remove unused audio upload:', cleanupError);
    }
  }

  public async getById(id: string): Promise<ISong> {
    const song = await this.songRepository.findOne({
      where: { id },
      relations: ['album', 'artist', 'genres'],
      select: {
        id: true,
        title: true,
        duration: true,
        audioFile: true,
        album: {
          id: true,
          title: true,
          coverImage: true,
        },
        artist: {
          id: true,
          name: true,
        },
        genres: {
          id: true,
          name: true,
        },
      },
    });

    if (!song) {
      throw new NotFoundError(`Song with ID ${id} not found`);
    }

    return song;
  }

  public async getAll(): Promise<ISong[]> {
    const songs = await this.songRepository.find({
      relations: ['album', 'artist', 'genres'],
      select: {
        id: true,
        title: true,
        duration: true,
        audioFile: true,
        album: {
          id: true,
          title: true,
          coverImage: true,
        },
        artist: {
          id: true,
          name: true,
        },
        genres: {
          id: true,
          name: true,
        },
      },
    });

    return songs as ISong[];
  }

  public async searchByTitle(title: string): Promise<ISong[]> {
    const songs = await this.songRepository.find({
      where: { title: ILike(`%${title}%`) },
      relations: ['album', 'artist', 'genres'],
      select: {
        id: true,
        title: true,
        duration: true,
        audioFile: true,
        album: {
          id: true,
          title: true,
          coverImage: true,
        },
        artist: {
          id: true,
          name: true,
        },
        genres: {
          id: true,
          name: true,
        },
      },
    });

    return songs;
  }

  public async delete(id: string): Promise<void> {
    const song = await this.songRepository.findOne({ where: { id } });

    if (!song) {
      throw new NotFoundError(`Song with ID ${id} not found`);
    }

    const { audioFile } = song;
    await this.songRepository.remove(song);

    if (audioFile) {
      try {
        await this.supabaseStorage.deleteByPublicUrl(audioFile);
      } catch (storageError) {
        // Row is gone; orphaned file is non-fatal. Log and move on.
        console.error(
          'Failed to delete audio file from storage:',
          storageError,
        );
      }
    }
  }
}
