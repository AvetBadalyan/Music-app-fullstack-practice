import {
  IsString,
  IsNotEmpty,
  MaxLength,
  IsOptional,
  IsUUID,
  IsArray,
  IsInt,
  Min,
  Max,
  Matches,
} from 'class-validator';
import { ToArray } from '../utils/transforms';

export class SearchSongDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  title: string;
}

/** Supabase's per-file upload limit on the free plan. */
export const MAX_AUDIO_FILE_BYTES = 50 * 1024 * 1024;

/** Three hours - longer than any track this app expects. */
const MAX_SONG_DURATION_SECONDS = 3 * 60 * 60;

export class CreateSongUploadUrlDto {
  @IsUUID()
  @IsNotEmpty()
  artistId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @Matches(/\.[A-Za-z0-9]{1,10}$/, {
    message: 'The audio file name needs an extension, such as .mp3',
  })
  fileName: string;

  @IsString()
  @Matches(/^audio\//, { message: 'Only audio files are allowed!' })
  contentType: string;

  @IsInt()
  @Min(1)
  @Max(MAX_AUDIO_FILE_BYTES, { message: 'Audio files can be at most 50 MB.' })
  fileSize: number;
}

export class CreateSongDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  title: string;

  @IsUUID()
  @IsNotEmpty()
  artistId: string;

  @IsUUID()
  @IsOptional()
  albumId?: string;

  @ToArray()
  @IsArray()
  @IsUUID('4', { each: true })
  @IsOptional()
  genreIds?: string[];

  /** Storage path returned by the upload-url endpoint, e.g. "ray-charles/song-1a2b3c4d.mp3". */
  @IsString()
  @Matches(/^[a-z0-9'-]+\/[a-z0-9'-]+\.[A-Za-z0-9]{1,10}$/, {
    message: 'audioPath is not a valid upload path',
  })
  audioPath: string;

  /** Whole seconds, measured by the browser from the selected file. */
  @IsInt()
  @Min(1)
  @Max(MAX_SONG_DURATION_SECONDS)
  duration: number;
}
