// The most recent explicit audio action owns the page. Interrupting capture
// discards the unfinished clip instead of sending it to transcription.
let release: (() => void) | undefined;
export function takeAudioFocus(stop: () => void) {
  release?.();
  release = stop;
  return () => {
    if (release === stop) release = undefined;
  };
}
