import { Pause, Play } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { playSong, togglePlay } from '../../features/player/playerSlice';
import type { ISong } from '../../types/api';
import './PlayAllButton.scss';

interface PlayAllButtonProps {
  songs: ISong[];
  label?: string;
}

/**
 * Starts the first song and queues the rest, in the order they are shown.
 * For a single song already in the player, it toggles Play / Pause instead.
 */
const PlayAllButton = ({ songs, label = 'Play All' }: PlayAllButtonProps) => {
  const dispatch = useAppDispatch();
  const isCurrentSong = useAppSelector(
    (state) =>
      songs.length === 1 && state.player.currentSong?.id === songs[0].id,
  );
  const isPlaying = useAppSelector((state) => state.player.isPlaying);
  const hasNoSongs = songs.length === 0;
  const showPause = isCurrentSong && isPlaying;
  const Icon = showPause ? Pause : Play;

  return (
    <button
      type="button"
      className="play-all-btn"
      onClick={() =>
        dispatch(
          isCurrentSong
            ? togglePlay()
            : playSong({ song: songs[0], queue: songs }),
        )
      }
      disabled={hasNoSongs}
      title={hasNoSongs ? 'No songs to play' : undefined}
    >
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
      <span>{showPause ? 'Pause' : label}</span>
    </button>
  );
};

export default PlayAllButton;
