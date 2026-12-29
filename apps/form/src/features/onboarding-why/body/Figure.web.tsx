// The live 3D person on web. It borrows the one shared body (engine.ts) while it is on screen, and shows a picture of the
// same position until the body has loaded, or instead of it where the browser cannot draw 3D.
import { Asset } from 'expo-asset';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { bodyEngine, newHost, type BodyEngine, type Host, type Options } from './engine';
import type { FigureProps } from './figureProps';
import { Still } from './Still';
import { stills } from './stills';
import type { FigureMoveId } from './moves';
import { stage } from './tokens';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** `3d=0` in the address opens the page as a browser without WebGL sees it. */
const no3d = () => { try { return new URLSearchParams(window.location.search).get('3d') === '0'; } catch { return false; } };

const fetched = new Map<FigureMoveId, HTMLImageElement>();
const fetchStill = (m: FigureMoveId): void => { if (fetched.has(m) || typeof window.Image !== 'function') return; const img = new window.Image(); img.src = Asset.fromModule(stills[m][0] as number).uri; fetched.set(m, img); };
/** Works movements out before they are needed, and fetches their pictures, so opening one is instant. Safe to call at any time. */
export function prepareFigure(moves: readonly FigureMoveId[]): void { moves.forEach(fetchStill); if (!no3d()) bodyEngine(FIGURE).then((body) => moves.forEach((m) => body.prepare(m))).catch(() => undefined); }

export function Figure({ move, mode, at = null, calm, label, live = true, focus = false, style, onLive, testID }: FigureProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<BodyEngine | null>(null);
  const [state, setState] = useState<'loading' | 'live' | 'none'>(() => (no3d() ? 'none' : 'loading')), [gone, setGone] = useState(false);
  const options = useMemo<Options>(() => ({ move, mode, at, calm, focus }), [move, mode, at, calm, focus]), latest = useRef(options); latest.current = options;
  useEffect(() => {
    if (no3d() || !live) return undefined;
    let off = false; setState('loading'); setGone(false);
    bodyEngine(FIGURE).then((body) => {
      const el = box.current as unknown as HTMLElement | null; if (off || !el) return;
      engine.current = body; host.current = newHost(el, latest.current, (live) => { if (off) return; setGone(false); setState(live ? 'live' : 'loading'); }); body.attach(host.current);
    }).catch(() => { if (!off) setState('none'); });
    return () => { off = true; if (host.current) engine.current?.detach(host.current); host.current = null; setGone(false); setState((now) => (now === 'none' ? now : 'loading')); };
  }, [live]);
  useEffect(() => { if (host.current) engine.current?.update(host.current, options); }, [options]);
  useEffect(() => { if (state !== 'loading') onLive?.(state === 'live'); }, [state, onLive]);
  // The picture stays under the live body for a moment, so there is never an empty frame between them.
  useEffect(() => { if (state !== 'live') return undefined; const id = setTimeout(() => setGone(true), stage.arriveMs); return () => clearTimeout(id); }, [state]);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[s.fill, style]}>
      {state === 'live' && gone ? null : <View style={[StyleSheet.absoluteFill, state === 'live' && s.away]} pointerEvents="none"><Still move={move} mode={mode} at={at} calm={calm} label="" /></View>}
      <View ref={box} style={StyleSheet.absoluteFill} />
    </View>
  );
}
const s = StyleSheet.create({ fill: { flex: 1, width: '100%', height: '100%' }, away: { opacity: 0 } });
