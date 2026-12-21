import { useRef, useState, type FormEvent } from 'react';
import { useCreateArtistMutation } from '../../services/artistsApi';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import { UPLOAD_LIMITS, getFileSizeError } from '../../constants/uploadLimits';
import type { IArtist } from '../../types/api';
import FormFeedbackMessage from './FormFeedbackMessage';
import {
  idleFeedback,
  getErrorMessage,
  type FormFeedback,
} from './formHelpers';
import './forms.scss';

interface CreateArtistFormProps {
  /** Called with the new artist after a successful create. Used by callers
   * that embed this form inline (e.g. ArtistPicker's "create new" modal) and
   * need to react immediately, instead of the visitor following the success
   * link to the artist's page. */
  onCreated?: (artist: IArtist) => void;
}

const CreateArtistForm = ({ onCreated }: CreateArtistFormProps) => {
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [profilePicture, setProfilePicture] = useState<File | null>(null);
  const [feedback, setFeedback] = useState<FormFeedback>(idleFeedback);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [createArtist, { isLoading }] = useCreateArtistMutation();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(idleFeedback);

    const sizeError = getFileSizeError(profilePicture, UPLOAD_LIMITS.imageBytes);
    if (sizeError) {
      setFeedback({ kind: 'error', message: sizeError });
      return;
    }

    try {
      const created = await createArtist({
        name: name.trim(),
        bio: bio.trim() || undefined,
        profilePicture: profilePicture ?? undefined,
      }).unwrap();

      setName('');
      setBio('');
      setProfilePicture(null);
      // File inputs cannot be controlled by React, so clear this one directly.
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFeedback({
        kind: 'success',
        message: `Artist "${created.name}" created successfully.`,
        linkPath: `/artists/${created.id}`,
        linkLabel: 'Open artist',
      });
      onCreated?.(created);
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrorMessage(error) });
    }
  };

  return (
    <section className="entity-form">
      <form onSubmit={handleSubmit}>
        <label>
          <span>
            Name <span className="required-mark">*</span>
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={FIELD_LIMITS.artistName}
          />
        </label>
        <label>
          <span>Bio</span>
          <textarea
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            rows={4}
            maxLength={FIELD_LIMITS.artistBio}
          />
        </label>
        <label>
          <span>Profile picture</span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(event) =>
              setProfilePicture(event.target.files?.[0] ?? null)
            }
          />
        </label>
        <button type="submit" disabled={isLoading}>
          {isLoading ? 'Uploading...' : 'Create artist'}
        </button>
      </form>
      <FormFeedbackMessage feedback={feedback} />
    </section>
  );
};

export default CreateArtistForm;
