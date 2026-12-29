// The moving figure on web: a person who can be turned by dragging, and who stops and goes on with a tap. The canvas is
// clear, so the page's own colour is the background.
import { Asset } from 'expo-asset';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GROUNDS, PAPER, role, S } from '../tokens';
import type { FigureMove, MoveFigureProps } from './contract';
import { hurry } from './slices';
import { Still, STILLS } from './Still';
import { studio, warm, type Host, type Options } from './studio';

export { FIGURE_CREDIT } from './contract';
export type { FigureMove, MoveFigureProps } from './contract';

const MODEL = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** Call it on a page before the first figure, so the figure is there at once. It works in idle moments and never holds the page up. */
export function warmFigure(): void {
  for (const pair of Object.values(STILLS)) for (const id of [pair.light, pair.deep]) new window.Image().src = Asset.fromModule(id).uri;
  void warm(MODEL).catch(() => undefined);
}
const QUIET = { light: PAPER.soft, deep: GROUNDS.welcome.soft } as const;

export function MoveFigure({ move, height, playing, onToggle, tone = 'light', calm = false, label }: MoveFigureProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), [failed, setFailed] = useState(false);
  // The movement the live figure is showing. Until that is the one asked for, the still of the right one stands in its place.
  const [live, setLive] = useState<FigureMove | null>(null);
  const latest = useRef<Options>({ move, playing, tone, calm }), tap = useRef(onToggle);
  useLayoutEffect(() => { latest.current = { move, playing, tone, calm }; tap.current = onToggle; host.current?.set(latest.current); }, [move, playing, tone, calm, onToggle]);
  useEffect(() => {
    let gone = false; const done = hurry(), fail = () => { if (!gone) { setLive(null); setFailed(true); } };
    studio(MODEL).then((s) => { if (!gone && box.current) host.current = s.join(box.current as unknown as HTMLElement, latest.current, { tap: () => tap.current?.(), live: (m) => { if (!gone) setLive(m); }, fail }); }).catch(fail).finally(done);
    return () => { gone = true; done(); host.current?.leave(); host.current = null; };
  }, []);
  // Left and right turn the person; Enter and Space do what a tap does.
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); host.current?.turn(e.key === 'ArrowLeft' ? 0.5 : -0.5); } else if (onToggle && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onToggle(); }
  };
  // The live figure tells a tap from a drag by itself. A tap on the still, before the live figure is there, counts as well.
  const click = (e: MouseEvent) => { if (!(box.current as unknown as HTMLElement | null)?.contains(e.target as Node)) onToggle?.(); };
  const web = { onKeyDown: keys, onClick: click, tabIndex: 0 } as object;
  return <View {...web} accessible accessibilityRole={onToggle ? 'button' : 'image'} accessibilityLabel={label} style={{ height, alignSelf: 'stretch', overflow: 'hidden' }}>
    <Still move={move} tone={tone} hidden={live === move} foot={failed ? S.x40 : 0} />
    <View ref={box} pointerEvents={failed ? 'none' : 'auto'} style={StyleSheet.absoluteFill} />
    {failed ? <Text style={{ position: 'absolute', bottom: S.x8, left: S.x12, right: S.x12, color: QUIET[tone], fontSize: role.small.size, lineHeight: role.small.line, textAlign: 'center' }}>The moving figure is not available on this device</Text> : null}
  </View>;
}
