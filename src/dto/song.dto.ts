import {
  IsString,
  IsNotEmpty,
  MaxLength,
  IsOptional,
  IsUUID,
  IsArray,
  IsInt,
  Min,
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

  @IsUUID()
  @IsOptional()
  albumId?: string;

  @ToArray()
  @IsArray()
  @IsUUID('4', { each: true })
  @IsOptional()
  genreIds?: string[];
}
