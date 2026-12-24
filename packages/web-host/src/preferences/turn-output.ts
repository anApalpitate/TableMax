import { useEffect } from 'react';

// A player game explicitly opts in after its own gesture unlock. This is
// document-local and never changes the desktop output or a saved preference.
let playerOutput: (() => HTMLAudioElement | null) | undefined;
export function useTurnPromptOutput(
  enabled: boolean,
  media: () => HTMLAudioElement | null,
) {
  useEffect(() => {
    if (!enabled) return;
    playerOutput = media;
    return () => {
      if (playerOutput === media) playerOutput = undefined;
    };
  }, [enabled, media]);
}

export function canPlayTurnPrompt() {
  const audio = playerOutput?.();
  return !!audio && (audio.paused || audio.ended) && !audio.muted;
}
