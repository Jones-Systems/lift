// The moving figure on web: a person who can be turned by dragging, and who stops and goes on with a tap. The canvas is
// clear, so the page's own colour is the background.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Text, View } from 'react-native';
import type { MoveFigureProps } from './contract';
import { Standin } from './Standin';
import { studio, type Host, type Options } from './studio';

export { FIGURE_CREDIT } from './contract';
export type { FigureMove, MoveFigureProps } from './contract';

const MODEL = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const QUIET = { light: '#4c625d', deep: '#c9d8d3' } as const;

export function MoveFigure({ move, height, playing, onToggle, tone = 'light', calm = false, label }: MoveFigureProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), [failed, setFailed] = useState(false);
  const options: Options = { move, playing, tone, calm }, latest = useRef(options), tap = useRef(onToggle);
  useEffect(() => { latest.current = { move, playing, tone, calm }; tap.current = onToggle; host.current?.set(latest.current); }, [move, playing, tone, calm, onToggle]);
  useEffect(() => {
    let gone = false;
    studio(MODEL).then((s) => { if (!gone && box.current) host.current = s.join(box.current as unknown as HTMLElement, latest.current, { tap: () => tap.current?.(), shown: () => undefined }); }).catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; host.current?.leave(); host.current = null; };
  }, []);
  if (failed) return <Standin height={height} label={label}><Text style={{ color: QUIET[tone], fontSize: 16, lineHeight: 24, textAlign: 'center', paddingHorizontal: 24 }}>The moving figure is not available on this device</Text></Standin>;
  // Left and right turn the person; Enter and Space do what a tap does.
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); host.current?.turn(e.key === 'ArrowLeft' ? 0.5 : -0.5); } else if (onToggle && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onToggle(); }
  };
  const web = { onKeyDown: keys, tabIndex: 0 } as object;
  return <View ref={box} {...web} accessible accessibilityRole={onToggle ? 'button' : 'image'} accessibilityLabel={label} style={{ height, alignSelf: 'stretch', overflow: 'hidden' }} />;
}
