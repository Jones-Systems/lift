// The web version needs no measuring: the browser places the picture itself, so it is there in the very first frame.
import { Asset } from 'expo-asset';
import { createElement } from 'react';
import { FRAMES, roomFor } from '../../../athlete3d/frames';
import type { MoveId } from '../../../athlete3d/moves';
import { STILLS } from './stills';

const uri = (id: MoveId) => Asset.fromModule(STILLS[id]).uri;
const share = (x: number) => `${(x * 100).toFixed(3)}%`;

/** The still of an exercise at the exact size and place the live person has in this box. Fills its parent. */
export function StillInPlace({ id }: { id: MoveId }) {
  const { across, down, foot } = roomFor(FRAMES[id]);
  return createElement('img', {
    src: uri(id), alt: '', 'aria-hidden': true, draggable: false, decoding: 'sync',
    style: { position: 'absolute', left: share((1 - across) / 2), width: share(across), top: share(foot * (1 - down)), height: share(down), objectFit: 'contain', objectPosition: `50% ${share(foot)}` },
  });
}

let kept: HTMLImageElement[] | null = null;
/** Fetches every still once and keeps it, so the next exercise never waits for its picture. */
export function preloadStills(): void {
  if (kept) return; kept = [];
  setTimeout(() => { kept = (Object.keys(STILLS) as MoveId[]).map(id => { const image = new window.Image(); image.src = uri(id); return image; }); }, 0);
}
