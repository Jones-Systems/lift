// The film itself. On a phone this prototype has no video player, so still pictures stand in; the web preview plays the real clip (`Film.web.tsx`).
import { useEffect, useRef } from 'react';
import { Image, View } from 'react-native';
import { bodyAt, FPS, OTHER } from './judge';
import { clip } from './tokens';

export type Run = { from: number; to: number };
export type FilmProps = { /** The frame to hold while nothing runs. */ frame: number; run: Run | null; onFrame: (frame: number) => void; onEnd: () => void; label?: string };
const low = require('./clip/low.jpg'), stand = require('./clip/stand.jpg'), highLow = require('./clip/high-low.jpg'), highStand = require('./clip/high-stand.jpg');
/** The still picture nearest to this moment. */
export const stillOf = (frame: number) => (bodyAt(frame).hip[1] > clip.height / 2 ? (frame < OTHER ? low : highLow) : frame < OTHER ? stand : highStand);
export function Film({ frame, run, onFrame, onEnd, label }: FilmProps) {
  const told = useRef({ onFrame, onEnd }); told.current = { onFrame, onEnd };
  useEffect(() => {
    if (!run) return undefined; const begun = Date.now();
    const timer = setInterval(() => { const at = Math.min(run.to, run.from + Math.floor(((Date.now() - begun) / 1000) * FPS)); told.current.onFrame(at); if (at >= run.to) { clearInterval(timer); told.current.onEnd(); } }, 1000 / FPS);
    return () => clearInterval(timer);
  }, [run]);
  return <View accessible={!!label} accessibilityLabel={label} style={fill}><Image source={stillOf(frame)} style={fill} resizeMode="cover" accessible={false} /></View>;
}
const fill = { width: '100%', height: '100%' } as const;
