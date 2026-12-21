import type { Request, Response, NextFunction } from 'express';
import { SongService } from '../services/song';
import type { ISong } from '../types/song';
import type {
  SearchSongDto,
  CreateSongDto,
  CreateSongUploadUrlDto,
} from '../dto/song.dto';

export class SongController {
  private songService: SongService;

  constructor() {
    this.songService = new SongService();
  }

  public createUploadUrl = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const uploadData = req.validatedData as CreateSongUploadUrlDto;
      const uploadTarget = await this.songService.createUploadUrl(uploadData);
      res.status(201).json(uploadTarget);
    } catch (error) {
      next(error);
    }
  };

  public create = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const songData = req.validatedData as CreateSongDto;
      const newSong: ISong = await this.songService.create(songData);
      res.status(201).json(newSong);
    } catch (error) {
      next(error);
    }
  };

  public getById = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const song: ISong = await this.songService.getById(req.params.id);
      res.json(song);
    } catch (error) {
      next(error);
    }
  };

  public getAll = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const songs: ISong[] = await this.songService.getAll();
      res.status(200).json(songs);
    } catch (error) {
      next(error);
    }
  };

  public searchByTitle = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { title } = req.validatedData as SearchSongDto;
      const songs: ISong[] = await this.songService.searchByTitle(title);
      res.json(songs);
    } catch (error) {
      next(error);
    }
  };

  public delete = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await this.songService.delete(req.params.id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };
}
