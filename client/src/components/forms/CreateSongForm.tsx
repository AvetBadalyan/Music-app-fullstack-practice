import { useMemo, useRef, useState, type SubmitEvent } from 'react';
import { useGetAllAlbumsQuery } from '../../services/albumsApi';
import { useGetAllGenresQuery } from '../../services/genresApi';
import { useCreateSongMutation } from '../../services/songsApi';
import { uploadSongAudio, deleteSongAudio } from '../../services/storageUpload';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import type { IAlbum, IArtistRef, IGenre } from '../../types/api';
import Modal from '../common/Modal';
import ArtistPicker from './ArtistPicker';
import CreateAlbumForm from './CreateAlbumForm';
import CreateGenreForm from './CreateGenreForm';
import FormFeedbackMessage from './FormFeedbackMessage';
import {
  idleFeedback,
  getErrorMessage,
  type FormFeedback,
} from './formHelpers';
import './forms.scss';

interface CreateSongFormProps {
  initialArtist?: IArtistRef | null;
}

const CreateSongForm = ({ initialArtist = null }: CreateSongFormProps) => {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState<IArtistRef | null>(initialArtist);
  const [albumId, setAlbumId] = useState('');
  const [genreIds, setGenreIds] = useState<string[]>([]);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const audioFileRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<FormFeedback>(idleFeedback);
  const [isCreateAlbumOpen, setIsCreateAlbumOpen] = useState(false);
  const [isCreateGenreOpen, setIsCreateGenreOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const [createSong, { isLoading: isCreating }] = useCreateSongMutation();
  const { data: genres } = useGetAllGenresQuery();
  const { data: albums } = useGetAllAlbumsQuery();

  const isLoading = isUploading || isCreating;

  // A song belongs to one of its own artist's albums, so the select only
  // offers those once an artist is chosen.
  const albumOptions = useMemo(() => {
    if (!albums) return [];
    if (!artist) return albums;
    return albums.filter((album) => album.artist?.id === artist.id);
  }, [albums, artist]);

  const handleArtistSelect = (selected: IArtistRef | null) => {
    setArtist(selected);
    setAlbumId('');
  };

  const toggleGenre = (genreId: string) => {
    setGenreIds((current) =>
      current.includes(genreId)
        ? current.filter((id) => id !== genreId)
        : [...current, genreId],
    );
  };

  const handleAlbumCreated = (album: IAlbum) => {
    setIsCreateAlbumOpen(false);
    // The visitor may have swapped the artist inside the modal - follow it, or
    // the new album falls outside albumOptions and the select goes blank.
    if (album.artist) setArtist(album.artist);
    setAlbumId(album.id);
  };

  const handleGenreCreated = (genre: IGenre) => {
    setIsCreateGenreOpen(false);
    setGenreIds((current) => [...current, genre.id]);
  };

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(idleFeedback);

    if (!artist) {
      setFeedback({
        kind: 'error',
        message: 'Select an artist before creating a song.',
      });
      return;
    }

    if (!audioFile) {
      setFeedback({
        kind: 'error',
        message: 'Choose an audio file before submitting.',
      });
      return;
    }

    // Read duration in the browser so the server doesn't need to parse the file.
    let duration: number;
    try {
      const url = URL.createObjectURL(audioFile);
      duration = await new Promise<number>((resolve, reject) => {
        const audio = new Audio(url);
        audio.addEventListener('loadedmetadata', () => {
          URL.revokeObjectURL(url);
          const secs = Math.round(audio.duration);
          if (secs >= 1) resolve(secs);
          else reject(new Error('Could not read audio duration.'));
        });
        audio.addEventListener('error', () => {
          URL.revokeObjectURL(url);
          reject(new Error('Could not read audio duration.'));
        });
      });
    } catch {
      setFeedback({ kind: 'error', message: 'Could not read audio duration. Make sure the file is a valid audio file.' });
      return;
    }

    // Upload audio file directly to Supabase Storage.
    // This bypasses the serverless function payload limit (4.5MB on Vercel).
    let uploadResult: { publicUrl: string; storagePath: string };
    setIsUploading(true);
    try {
      uploadResult = await uploadSongAudio(audioFile, artist.name);
    } catch (uploadError) {
      setFeedback({
        kind: 'error',
        message: uploadError instanceof Error
          ? uploadError.message
          : 'Failed to upload audio file.',
      });
      return;
    } finally {
      setIsUploading(false);
    }

    try {
      const created = await createSong({
        title: title.trim(),
        artistId: artist.id,
        audioUrl: uploadResult.publicUrl,
        duration,
        albumId: albumId || undefined,
        genreIds,
      }).unwrap();

      setTitle('');
      setArtist(null);
      setAlbumId('');
      setGenreIds([]);
      setAudioFile(null);
      if (audioFileRef.current) audioFileRef.current.value = '';
      setFeedback({
        kind: 'success',
        message: `Song "${created.title}" created successfully.`,
        linkPath: `/songs/${created.id}`,
        linkLabel: 'Open song',
      });
    } catch (error) {
      // Song creation failed - clean up the uploaded file
      await deleteSongAudio(uploadResult.storagePath);
      setFeedback({ kind: 'error', message: getErrorMessage(error) });
    }
  };

  return (
    <section className="entity-form">
      <form onSubmit={handleSubmit}>
        <label>
          <span>
            Title <span className="required-mark">*</span>
          </span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={FIELD_LIMITS.songTitle}
          />
        </label>
        <ArtistPicker
          label="Artist"
          selectedArtist={artist}
          onSelect={handleArtistSelect}
          required
          hint="Pick an artist first. Album options update after selection."
        />
        <label>
          <span>Album (optional)</span>
          <div className="field-with-action">
            <select
              value={albumId}
              onChange={(event) => setAlbumId(event.target.value)}
            >
              <option value="">No album</option>
              {albumOptions.map((album) => (
                <option key={album.id} value={album.id}>
                  {album.title}
                  {album.artist ? ` - ${album.artist.name}` : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="field-action create-affordance"
              onClick={() => setIsCreateAlbumOpen(true)}
              disabled={!artist}
              title={artist ? undefined : 'Select an artist first'}
            >
              + New album
            </button>
          </div>
        </label>
        <div className="genre-selector">
          <span>Genres (optional)</span>
          <div className="checkbox-grid">
            {(genres ?? []).map((genre) => (
              <label key={genre.id} className="checkbox-pill">
                <input
                  type="checkbox"
                  checked={genreIds.includes(genre.id)}
                  onChange={() => toggleGenre(genre.id)}
                />
                <span>{genre.name}</span>
              </label>
            ))}
            <button
              type="button"
              className="checkbox-pill checkbox-pill--create create-affordance"
              onClick={() => setIsCreateGenreOpen(true)}
            >
              + New genre
            </button>
          </div>
        </div>
        <label>
          <span>
            Audio file <span className="required-mark">*</span>
          </span>
          <input
            type="file"
            accept="audio/*"
            ref={audioFileRef}
            onChange={(event) => setAudioFile(event.target.files?.[0] ?? null)}
            required
          />
        </label>
        <button type="submit" disabled={isLoading}>
          {isLoading ? 'Uploading...' : 'Create song'}
        </button>
      </form>
      <FormFeedbackMessage feedback={feedback} />

      <Modal
        open={isCreateAlbumOpen}
        title="Create new album"
        onClose={() => setIsCreateAlbumOpen(false)}
      >
        <CreateAlbumForm
          initialArtist={artist}
          onCreated={handleAlbumCreated}
        />
      </Modal>

      <Modal
        open={isCreateGenreOpen}
        title="Create new genre"
        onClose={() => setIsCreateGenreOpen(false)}
      >
        <CreateGenreForm onCreated={handleGenreCreated} />
      </Modal>
    </section>
  );
};

export default CreateSongForm;
