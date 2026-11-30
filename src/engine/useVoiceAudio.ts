import { useEffect, useState } from 'react';
import type { VoiceRef } from '@/types';
import { assetUrl } from '@/lib/assets';

/** The reel's voice-over as an HTMLAudioElement (null when the reel has none). Pass it to `usePlayer({ audio })`. */
export function useVoiceAudio(voice?: VoiceRef): HTMLAudioElement | null {
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const id = voice?.assetId;
  useEffect(() => {
    if (!id) {
      setAudio(null);
      return;
    }
    let live = true;
    let el: HTMLAudioElement | null = null;
    void assetUrl(id).then((u) => {
      if (!live || !u) return;
      el = new Audio(u);
      el.preload = 'auto';
      setAudio(el);
    });
    return () => {
      live = false;
      el?.pause();
      setAudio(null);
    };
  }, [id]);
  return audio;
}
