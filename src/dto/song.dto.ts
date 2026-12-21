import {
  IsString,
  IsNotEmpty,
  MaxLength,
  IsOptional,
  IsUUID,
  IsArray,
  IsInt,
  Min,
  IsUrl,
} from 'class-validator';
import { ToArray } from '../utils/transforms';

export class SearchSongDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  title: string;
}

export class CreateSongDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  title: string;

  @IsUUID()
  @IsNotEmpty()
  artistId: string;

  @IsInt()
  @Min(1)
  duration: number;

  @IsUrl()
  @IsNotEmpty()
  audioUrl: string;

  @IsUUID()
  @IsOptional()
  albumId?: string;

  @ToArray()
  @IsArray()
  @IsUUID('4', { each: true })
  @IsOptional()
  genreIds?: string[];
}
