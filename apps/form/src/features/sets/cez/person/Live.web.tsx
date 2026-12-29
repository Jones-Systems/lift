// The moving 3D person on web. The still picture stays until this one has drawn its first frame.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { person, type Person } from './engine';
import type { LiveProps } from './Live';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
/** `3d=0` opens the page as a browser without 3D sees it. */
const wanted = () => { try { return new URLSearchParams(window.location.search).get('3d') !== '0'; } catch { return true; } };

export function Live({ move, paper, run, onLive }: LiveProps) {
  const box = useRef<View | null>(null), live = useRef<Person | null>(null), latest = useRef({ move, paper, onLive }); latest.current = { move, paper, onLive };
  useEffect(() => {
    if (!wanted()) return undefined;
    let gone = false; const el = box.current as unknown as HTMLElement | null;
    person(FIGURE).then((it) => { if (gone || !el) return; live.current = it; it.attach(el, latest.current.move, latest.current.paper, () => { if (!gone) latest.current.onLive(true); }); }).catch(() => undefined);
    return () => { gone = true; if (el) live.current?.detach(el); live.current = null; latest.current.onLive(false); };
  }, []);
  useEffect(() => { live.current?.show(move, paper); }, [move, paper]);
  useEffect(() => { if (run) live.current?.again(); }, [run]);
  return <View ref={box} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}
