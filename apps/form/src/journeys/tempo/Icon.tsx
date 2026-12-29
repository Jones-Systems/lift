import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { color } from './tokens';

const paths = {
  today: 'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-5v-7h-4v7H5a2 2 0 0 1-2-2Z',
  plan: 'M8 3v4m8-4v4M3 10h18m-13 5h2m4 0h2',
  progress: 'M4 20V10m8 10V4m8 16v-6',
  coach: 'M12 3C6 3 2.5 6.7 2.5 12c0 2 .5 3.3 2.1 5.3L4 21l4.5-1.3c1 .4 2 .5 3.5.5 5.6 0 9.5-3.8 9.5-8.4C21.5 6.8 17.7 3 12 3ZM8 11v2m4-5v8m4-6v4',
  close: 'm6 6 12 12M6 18 18 6',
  down: 'm5 9 7 7 7-7', next: 'm9 5 7 7-7 7', back: 'm15 5-7 7 7 7',
  clock: 'M12 7v5l3.5 2',
  bell: 'M1 12h22M3 8v8m3-10v12m12-12v12m3-10v8',
  check: 'm5 12 5 5L20 7',
  play: 'M5.5 4.3q0-3.2 2.8-1.6l12 7.5q2.6 1.8 0 3.6l-12 7.5q-2.8 1.6-2.8-1.6Z',
  pause: 'M8 5v14M16 5v14',
  short: 'M13 3a9 9 0 1 1-8.4 12M13 7v5l3 2M2 6h5m-6 4h4',
  timer: 'M10 2h4m-2 0v3m6 3 2-2m-8 4v4l3 2',
  sliders: 'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11',
  cue: 'M2 10v4m5-8v12m5-15v18m5-14v10m5-7v4',
  info: 'M12 11v5m0-9v.3',
  person: 'M4 20c0-8 16-8 16 0',
  mark: 'M4 17V11m8 6V7m8 10V4',
  swap: 'M4 8h13l-4-4M20 16H7l4 4', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  up: 'm5 15 7-7 7 7', heart: 'M12 20S3.5 15 3.5 8.8A4.6 4.6 0 0 1 12 6.5a4.6 4.6 0 0 1 8.5 2.3C20.5 15 12 20 12 20Z',
  bolt: 'M13 2 5 14h6l-1 8 8-12h-6Z', send: 'M4 12h15m-6-7 7 7-7 7', turn: 'M3 12c0-3 4-5 9-5s9 2 9 5-4 5-9 5m3-3-3 3 3 3',
  history: 'M4 5v5h5M4.5 10a8.5 8.5 0 1 1-.5 4M12 8v5l3 2', edit: 'm4 20 1-5L16 4l4 4L9 19Z', star: 'm12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2L3 9.6l6.3-.8Z',
  list: 'M9 6h12M9 12h12M9 18h12M4 6h.1M4 12h.1M4 18h.1', phone: 'M6 3h3l2 5-2.5 1.8a12 12 0 0 0 5.7 5.7L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3Z',
  gear: 'M10.3 5.0L10.5 2.2L13.5 2.2L13.7 5.0L15.7 5.8L17.9 4.0L20.0 6.1L18.2 8.3L19.0 10.3L21.8 10.5L21.8 13.5L19.0 13.7L18.2 15.7L20.0 17.9L17.9 20.0L15.7 18.2L13.7 19.0L13.5 21.8L10.5 21.8L10.3 19.0L8.3 18.2L6.1 20.0L4.0 17.9L5.8 15.7L5.0 13.7L2.2 13.5L2.2 10.5L5.0 10.3L5.8 8.3L4.0 6.1L6.1 4.0L8.3 5.8Z',
  search: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Zm5 11.5L20.5 20.5',
  replay: 'M20 4v5h-5M20 9a8.5 8.5 0 1 0 .5 5',
};

export type SymbolName = keyof typeof paths;
const weights: Partial<Record<SymbolName, number>> = {
  progress: 3.6, pause: 3.6, check: 2.8, cue: 2.6, bell: 2.6, mark: 3.2,
};

export function Icon({ name, size = 22, tint = color.ink }: { name: SymbolName; size?: number; tint?: string }) {
  const play = name === 'play';
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill={play ? tint : 'none'}
    stroke={play ? 'none' : tint} strokeWidth={weights[name] ?? 2} strokeLinecap="round" strokeLinejoin="round"
    accessible={false}>
    <Path d={paths[name]} transform={name === 'bell' ? 'rotate(-37 12 12)' : undefined} />
    {name === 'plan' && <Rect x={3} y={5} width={18} height={16} rx={4} />}
    {(name === 'clock' || name === 'info') && <Circle cx={12} cy={12} r={9} />}
    {name === 'timer' && <Circle cx={12} cy={14} r={8} />}
    {name === 'person' && <Circle cx={12} cy={8} r={4} />}
    {name === 'gear' && <Circle cx={12} cy={12} r={3} />}
    {name === 'sliders' && <>
      <Circle cx={11} cy={6} r={2} />
      <Circle cx={16} cy={12} r={2} />
      <Circle cx={8} cy={18} r={2} />
    </>}
  </Svg>;
}
