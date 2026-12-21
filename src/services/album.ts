import { ILike } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Album } from '../entities/Album';
import { Artist } from '../entities/Artist';
import type { IAlbum } from '../types/album';
import type { CreateAlbumDto } from '../dto/album.dto';
import { NotFoundError } from '../utils/errors';
import { SupabaseStorage } from './supabaseStorage';

export class AlbumService {
  private albumRepository = AppDataSource.getRepository(Album);
  private artistRepository = AppDataSource.getRepository(Artist);
  private supabaseStorage = new SupabaseStorage();

  public async create(
    albumData: CreateAlbumDto,
    coverImageFile?: Express.Multer.File,
  ): Promise<IAlbum> {
    const artist = await this.artistRepository.findOne({
      where: { id: albumData.artistId },
    });

    if (!artist) {
      throw new NotFoundError(
        `Artist with ID ${albumData.artistId} not found`,
      );
    }

    // Only upload the cover image after all validations pass.
    let coverImageUrl: string | undefined;
    if (coverImageFile) {
      coverImageUrl = await this.supabaseStorage.uploadAlbumCover({
        fileBuffer: coverImageFile.buffer,
        entityName: albumData.title,
        originalFileName: coverImageFile.originalname,
        mimeType: coverImageFile.mimetype,
      });
    }

    const album = this.albumRepository.create({
      ...albumData,
      artist,
      coverImage: coverImageUrl,
    });
    const savedAlbum = await this.albumRepository.save(album);

    return this.getById(savedAlbum.id);
  }

  public async getById(id: string): Promise<IAlbum> {
    const album = await this.albumRepository.findOne({
      where: { id },
      select: {
        id: true,
        title: true,
        releaseDate: true,
        coverImage: true,
        artist: {
          id: true,
          name: true,
        },
        songs: {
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
      },
      relations: {
        artist: true,
        songs: {
          album: true,
          artist: true,
          genres: true,
        },
      },
    });

    if (!album) {
      throw new NotFoundError(`Album with ID ${id} not found`);
    }

    return album as IAlbum;
  }

  public async getAll(
    sort?: string,
    order?: string,
  ): Promise<IAlbum[]> {
    const queryBuilder = this.albumRepository
      .createQueryBuilder('album')
      .leftJoinAndSelect('album.artist', 'artist')
      .select([
        'album.id',
        'album.title',
        'album.releaseDate',
        'album.coverImage',
        'artist.id',
        'artist.name',
      ]);

    if (sort === 'releaseDate') {
      queryBuilder
        .where('album.releaseDate IS NOT NULL')
        .orderBy('album.releaseDate', order === 'asc' ? 'ASC' : 'DESC');
    }

    const albums = await queryBuilder.getMany();
    return albums as IAlbum[];
  }

  public async searchByTitle(title: string): Promise<IAlbum[]> {
    const albums = await this.albumRepository.find({
      where: { title: ILike(`%${title}%`) },
      select: {
        id: true,
        title: true,
        releaseDate: true,
        coverImage: true,
        artist: {
          id: true,
          name: true,
        },
      },
      relations: {
        artist: true,
      },
      take: 20,
    });

    return albums as IAlbum[];
  }

  public async delete(id: string): Promise<void> {
    const album = await this.albumRepository.findOne({
      where: { id },
      relations: { songs: true },
    });

    if (!album) {
      throw new NotFoundError(`Album with ID ${id} not found`);
    }

    const storageUrls = [
      ...(album.songs ?? []).map((song) => song.audioFile),
      album.coverImage,
    ].filter((url): url is string => Boolean(url));

    // DB cascade (Song.album onDelete CASCADE) removes the songs rows.
    await this.albumRepository.remove(album);

    const results = await Promise.allSettled(
      storageUrls.map((url) => this.supabaseStorage.deleteByPublicUrl(url)),
    );
    results.forEach((r) => {
      if (r.status === 'rejected') {
        console.error('Failed to delete file from storage:', r.reason);
      }
    });
  }
}
