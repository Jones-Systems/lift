// The athlete you can turn. It borrows the app's one 3D figure (engine.ts) while it is the stage on top. Until that has
// loaded, or where the browser cannot draw 3D, `onLive(false)` tells the screen to keep its flat athlete.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { athleteEngine, athleteLoaded, type AthleteEngine, type Host } from './engine';
import type { MoveId } from './moves';
import type { StageProps } from './stage';

const FIGURE = Asset.fromModule(require('../../../assets/figure/figure.bin')).uri;
/** `3d=0` shows the preview as a browser without WebGL sees it. */
const refused = () => { try { return new URLSearchParams(window.location.search).get('3d') === '0'; } catch { return false; } };

export { athleteLoaded };

/** True from the moment the figure can show on this page. */
export function useAthleteLoaded(): boolean {
  const [loaded, setLoaded] = useState(athleteLoaded);
  useEffect(() => {
    if (loaded || refused()) return undefined;
    let gone = false;
    athleteEngine(FIGURE).then(() => { if (!gone) setLoaded(true); }).catch(() => {});
    return () => { gone = true; };
  }, [loaded]);
  return loaded;
}

export function Turntable(props: StageProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<AthleteEngine | null>(null);
  const [live, setLive] = useState(false);
  const latest = useRef(props); latest.current = props;
  const { move, person, empty, playing, rounds, calm, metre, lift, turnable, facing, label, testID, handle } = props;
  useEffect(() => {
    let gone = false;
    if (refused()) { latest.current.onLive?.(false); return undefined; }
    athleteEngine(FIGURE).then(ready => {
      if (gone || !box.current) return;
      engine.current = ready;
      host.current = { el: box.current as unknown as HTMLElement, options: latest.current, onLive: () => { if (gone) return; setLive(true); latest.current.onLive?.(true); } };
      ready.attach(host.current);
    }).catch(() => { if (!gone) latest.current.onLive?.(false); });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
  }, []);
  useEffect(() => {
    if (host.current) engine.current?.update(host.current, { ...latest.current, onDone: () => latest.current.onDone?.(), onTurn: () => latest.current.onTurn?.() });
  }, [move, person, empty, playing, rounds, calm, metre, lift, turnable, facing]);
  useEffect(() => {
    if (!handle) return undefined;
    handle.current = { turn: () => { if (host.current) engine.current?.turn(host.current); } };
    return () => { handle.current = null; };
  }, [handle]);
  return (
    <View ref={box} testID={testID} pointerEvents={turnable ? 'auto' : 'none'} {...(label && live ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label } : { 'aria-hidden': true })}
      style={[StyleSheet.absoluteFill, s.box, live && s.live]} />
  );
}

/** Loads the figure and works out the next movements while nothing else happens, so a workout opens with the athlete ready. */
export function warmAthlete(moves: readonly MoveId[]): void {
  if (refused()) return;
  const idle = (work: () => void) => (window.requestIdleCallback ? window.requestIdleCallback(work, { timeout: 4000 }) : window.setTimeout(work, 1200));
  idle(() => { athleteEngine(FIGURE).then(engine => moves.forEach(move => idle(() => engine.prepare(move)))).catch(() => {}); });
}

const s = StyleSheet.create({ box: { opacity: 0 }, live: { opacity: 1 } });
