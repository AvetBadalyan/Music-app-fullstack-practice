/**
 * Read an audio file's length in whole seconds, using the browser's own
 * decoder, so the server never has to download and parse the file.
 */
export const readAudioDuration = (file: File): Promise<number> =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const audio = new Audio();

    const finish = () => {
      // Detach first: unloading the source can fire one more error event.
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(objectUrl);
    };

    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const { duration } = audio;
      finish();
      if (Number.isFinite(duration) && duration >= 1) {
        resolve(Math.round(duration));
      } else {
        reject(new Error('Could not read the length of this audio file.'));
      }
    };
    audio.onerror = () => {
      finish();
      reject(
        new Error('This audio file cannot be played. Try an MP3, M4A or WAV file.'),
      );
    };
    audio.src = objectUrl;
  });
