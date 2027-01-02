// The real clip. It has no sound and is always muted. The lines drawn over it follow the video's own clock, frame by frame.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import type { FilmProps } from './Film';
import { FPS, OTHER } from './judge';
import { times } from './tokens';

export type { Run, FilmProps } from './Film';
let kept: Promise<string> | null = null;
/** Read once, whole, so it can jump to any moment on any server. */
function load(): Promise<string> {
  kept ??= (async () => {
    const mp4 = !!document.createElement('video').canPlayType('video/mp4; codecs="avc1.64001f"'), { uri } = Asset.fromModule(mp4 ? require('./clip/squat.mp4') : require('./clip/squat.webm')), answer = await fetch(uri);
    if (!answer.ok) throw new Error('The film did not load'); return URL.createObjectURL(new Blob([await answer.arrayBuffer()], { type: mp4 ? 'video/mp4' : 'video/webm' }));
  })();
  kept.catch(() => { kept = null; }); return kept;
}
const timeOf = (frame: number) => (frame + 0.5) / FPS;
export function Film({ frame, run, onFrame, onEnd, label }: FilmProps) {
  const video = useRef<HTMLVideoElement>(null), [src, setSrc] = useState<string | null>(null), [lost, setLost] = useState(false), told = useRef({ onFrame, onEnd }); told.current = { onFrame, onEnd };
  useEffect(() => { let here = true; load().then((x) => { if (here) setSrc(x); }, () => { if (here) setLost(true); }); return () => { here = false; }; }, []);
  useEffect(() => { const v = video.current; if (!v || run) return; v.pause(); v.currentTime = timeOf(frame); }, [frame, run, src]);
  useEffect(() => {
    if (!run || !(src || lost)) return undefined; const v = lost ? null : video.current; let begun = Date.now(), last = -1, own = !v, ask = 0;
    if (v) { v.currentTime = timeOf(run.from); v.play().catch(() => { own = true; begun = Date.now(); }); }
    const tick = () => {
      // Some browsers will not start a video by themselves. Then the same moments are shown by stepping through them.
      if (v && !own && Date.now() - begun > times.stuck && v.currentTime <= timeOf(run.from) + 0.01) { own = true; begun = Date.now(); }
      const at = Math.min(run.to, own || !v ? run.from + Math.floor(((Date.now() - begun) / 1000) * FPS) : Math.max(run.from, Math.floor(v.currentTime * FPS)));
      if (at !== last) { last = at; if (own && v) v.currentTime = timeOf(at); told.current.onFrame(at); }
      if (at >= run.to) { v?.pause(); told.current.onEnd(); return; } ask = requestAnimationFrame(tick);
    };
    ask = requestAnimationFrame(tick); return () => { cancelAnimationFrame(ask); v?.pause(); };
  }, [run, src, lost]);
  return <video ref={video} src={src ?? undefined} poster={Asset.fromModule(frame < OTHER ? require('./clip/low.jpg') : require('./clip/high-low.jpg')).uri} muted playsInline preload="auto" disablePictureInPicture aria-label={label} style={fill} />;
}
const fill = { width: '100%', height: '100%', objectFit: 'cover', display: 'block' } as const;
