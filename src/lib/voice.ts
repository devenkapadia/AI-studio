import type { Reel, Scene, VoiceRef } from '@/types';
import { uid } from './ids';
import { words } from './format';
import { useStore } from '@/store/useStore';

/**
 * Voice-over helpers. One audio track per reel; its clock IS the reel's clock:
 * scene N starts at the sum of the durations of scenes 0..N-1. Editing scene durations = editing timeframes.
 * Audio is stored like any other upload (IndexedDB `blobs` + `assetMeta`, folder VOICE_FOLDER) so backups include it.
 */
export const VOICE_FOLDER = 'voice';
export const MIN_SCENE = 0.5;

export const round1 = (n: number) => Math.round(n * 10) / 10;

/** Start time (s) of every scene on the reel timeline. */
export function sceneStarts(scenes: Pick<Scene, 'duration'>[]): number[] {
  let t = 0;
  return scenes.map((s) => {
    const at = t;
    t += s.duration || 0;
    return at;
  });
}

/** Durations after dragging the boundary between scene `i-1` and `i` to reel time `t`. Total length is unchanged. */
export function moveBoundary(scenes: Pick<Scene, 'duration'>[], i: number, t: number): number[] {
  const starts = sceneStarts(scenes);
  if (i < 1 || i >= scenes.length) return scenes.map((s) => s.duration);
  const a = starts[i - 1];
  const end = starts[i] + scenes[i].duration;
  const c = Math.min(end - MIN_SCENE, Math.max(a + MIN_SCENE, t));
  const d = scenes.map((s) => s.duration);
  d[i - 1] = round1(c - a);
  d[i] = round1(end - a - d[i - 1]);
  return d;
}

/** Which scene a reel time falls in, and the offset inside it. */
export function locate(scenes: Pick<Scene, 'duration'>[], t: number): { index: number; offset: number } {
  const starts = sceneStarts(scenes);
  let index = 0;
  for (let i = 0; i < starts.length; i++) if (t >= starts[i]) index = i;
  return { index, offset: Math.max(0, t - (starts[index] ?? 0)) };
}

/** Number of reveal items visible `t` seconds into a timed-reveal scene. An item with no time set appears at 90% of the scene. */
export function timedStep(revealAt: number[] | undefined, count: number, duration: number, t: number): number {
  let shown = 0;
  for (let i = 0; i < count; i++) if ((revealAt?.[i] ?? duration * 0.9) <= t) shown++;
  return shown;
}

/** Default timed-reveal schedule: items spread evenly over the scene. A starting point, not a final answer. */
export function evenReveal(count: number, duration: number): number[] {
  return Array.from({ length: count }, (_, i) => round1(duration * 0.1 + (i * duration * 0.8) / Math.max(1, count)));
}

/** Split `total` seconds across scenes in proportion to their spoken words (an estimate; scenes without words get a small share). */
export function fitByWords(scenes: Scene[], total: number): number[] {
  const weights = scenes.map((s) => Math.max(words(s.spoken || s.onScreen), 2));
  const sum = weights.reduce((a, b) => a + b, 0);
  return normalise(weights.map((w) => (w / sum) * total), total);
}

/** Scale existing durations so they add up to `total`. */
export function scaleTo(scenes: Scene[], total: number): number[] {
  const sum = scenes.reduce((a, s) => a + s.duration, 0) || 1;
  return normalise(scenes.map((s) => (s.duration / sum) * total), total);
}

/** Round to 0.1 s, enforce a minimum, and put the rounding error on the longest scene so the sum stays exact. */
function normalise(d: number[], total: number): number[] {
  const out = d.map((x) => Math.max(MIN_SCENE, round1(x)));
  const err = round1(total - out.reduce((a, b) => a + b, 0));
  if (out.length && err) {
    const i = out.indexOf(Math.max(...out));
    out[i] = Math.max(MIN_SCENE, round1(out[i] + err));
  }
  return out;
}

/* ------------------------------ audio ------------------------------- */

export async function decode(blob: Blob): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(await blob.arrayBuffer());
  } finally {
    void ctx.close();
  }
}

/** Peak amplitude (0..1) per bucket, for drawing the waveform. */
export function peaksOf(buf: AudioBuffer, buckets: number): number[] {
  const ch = buf.getChannelData(0);
  const size = Math.max(1, Math.floor(ch.length / buckets));
  const out: number[] = [];
  for (let b = 0; b < buckets; b++) {
    let m = 0;
    const end = Math.min(ch.length, (b + 1) * size);
    for (let i = b * size; i < end; i += 4) m = Math.max(m, Math.abs(ch[i]));
    out.push(m);
  }
  return out;
}

/** 16-bit mono WAV. Recorded audio is converted to this because browser-recorded WebM is not reliably seekable. */
export function encodeWav(buf: AudioBuffer): Blob {
  const n = buf.length;
  const mono = new Float32Array(n);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) mono[i] += d[i] / buf.numberOfChannels;
  }
  const out = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o: number, s: string) => [...s].forEach((ch, i) => out.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF');
  out.setUint32(4, 36 + n * 2, true);
  str(8, 'WAVEfmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, buf.sampleRate, true);
  out.setUint32(28, buf.sampleRate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  str(36, 'data');
  out.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, mono[i])) * 0x7fff, true);
  return new Blob([out], { type: 'audio/wav' });
}

/** A duplicated reel shares its voice file, so only delete the blob when no other reel still points at it. */
async function dropVoiceFile(assetId: string, exceptReelId: string) {
  const st = useStore.getState();
  const used = st.projects.some((p) => p.reels.some((r) => r.id !== exceptReelId && r.voice?.assetId === assetId));
  if (!used) await st.removeAsset(assetId);
}

/** Store a voice-over for a reel (replacing and deleting any previous one). */
export async function saveVoice(projectId: string, reel: Reel, blob: Blob, name: string): Promise<VoiceRef> {
  const st = useStore.getState();
  const buf = await decode(blob);
  const id = uid();
  await st.addAsset({ id, name, folder: VOICE_FOLDER, kind: 'file', mime: blob.type || 'audio/wav', size: blob.size, createdAt: Date.now() }, blob);
  const ref: VoiceRef = { assetId: id, name, duration: round1(buf.duration) };
  st.updateReel(projectId, reel.id, { voice: ref });
  if (reel.voice) await dropVoiceFile(reel.voice.assetId, reel.id);
  return ref;
}

export async function removeVoice(projectId: string, reel: Reel): Promise<void> {
  if (!reel.voice) return;
  const id = reel.voice.assetId;
  useStore.getState().updateReel(projectId, reel.id, { voice: undefined });
  await dropVoiceFile(id, reel.id);
}
