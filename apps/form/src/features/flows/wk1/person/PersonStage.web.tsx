// The live 3D person on web.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { person, type Host, type Person } from './engine';
import type { StageProps } from './stageProps';
import { Still } from './Still';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
/** `3d=0` opens the page as a browser without 3D sees it. */
const wanted = () => { try { return new URLSearchParams(window.location.search).get('3d') !== '0'; } catch { return true; } };

export function PersonStage(props: StageProps) {
  const { move, playing, at, side, calm, frames, share, run, onLive } = props;
  const box = useRef<View | null>(null), live = useRef<Person | null>(null), latest = useRef(props), where = useRef<number | null>(null); latest.current = props;
  const [state, setState] = useState<'loading' | 'live' | 'none'>(() => (wanted() ? 'loading' : 'none')), [ready, setReady] = useState(false);
  // The share is read before anything draws, so the first picture is already in its place.
  if (where.current === null) where.current = (share as unknown as { __getValue(): number }).__getValue();
  useEffect(() => {
    const id = share.addListener(({ value }) => { where.current = value; live.current?.place(latest.current.frames, value); });
    return () => share.removeListener(id);
  }, [share]);
  useEffect(() => {
    if (state === 'none') return undefined;
    let gone = false, host: Host | null = null;
    person(FIGURE).then((it) => {
      if (gone || !box.current) return;
      live.current = it; host = { el: box.current as unknown as HTMLElement, onLive: () => { if (!gone) setState('live'); }, onReps: (n) => latest.current.onReps(n), onTurn: () => latest.current.onTurn(), onTap: () => latest.current.onTap() };
      it.attach(host); setReady(true);
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; if (host) live.current?.detach(host); live.current = null; };
    // The person is borrowed once; later changes go through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (state !== 'loading') onLive(state === 'live'); }, [state, onLive]);
  useEffect(() => { if (ready) live.current?.place(frames, where.current ?? 0); }, [ready, frames]);
  useEffect(() => { if (ready) live.current?.show({ move, playing, at, side, calm }); }, [ready, move, playing, at, side, calm]);
  useEffect(() => { if (ready && run) live.current?.restart(); }, [ready, run]);
  return (
    <>
      <View ref={box} pointerEvents="none" style={StyleSheet.absoluteFill} />
      {state === 'live' ? null : <Still move={move} frames={frames} share={share} pair={state === 'none'} />}
    </>
  );
}
