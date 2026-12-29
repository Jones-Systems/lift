// The live 3D person in a browser. It borrows the app's one person (engine.ts) while it is on screen.
import { Asset } from 'expo-asset';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { kit } from '../tokens';
import { personEngine, type Host, type PersonEngine } from './engine';
import type { LiveProps } from './liveProps';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** `3d=0` opens the preview as a browser without 3D drawing sees it. */
const off = () => { try { return new URLSearchParams(window.location.search).get('3d') === '0'; } catch { return true; } };

export function Live({ name, still, movement, playing, phase, breathe, turnable, enter, calm }: LiveProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<PersonEngine | null>(null);
  const [state, setState] = useState<'loading' | 'live' | 'none'>(() => (off() ? 'none' : 'loading'));
  const latest = useRef({ movement, playing, phase, breathe, turnable, enter, calm }); latest.current = { movement, playing, phase, breathe, turnable, enter, calm };
  useEffect(() => {
    if (state === 'none') return undefined;
    let gone = false;
    personEngine(FIGURE).then((person) => {
      if (gone || !box.current) return;
      engine.current = person;
      host.current = { el: box.current as unknown as HTMLElement, options: latest.current, camera: null, goal: null, t: 0, picture: null, onLive: () => { if (!gone) setState('live'); } };
      person.attach(host.current);
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
    // The person is borrowed once for each place; later changes go through `update`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (host.current) engine.current?.update(host.current, latest.current); }, [movement, playing, phase, breathe, turnable, enter, calm]);
  const live = turnable && state !== 'none';
  const keys = live ? { tabIndex: 0, onKeyDown: (e: { key: string; preventDefault(): void }) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!step || !host.current) return; e.preventDefault(); engine.current?.turn(host.current, step);
  } } : {};
  return <View {...keys as object} accessible accessibilityRole="image" accessibilityLabel={live ? name + ' figure. Drag sideways to turn it.' : name + ' demonstration'} style={kit.figureFill}>
    {state !== 'live' && still}
    <View ref={box} style={kit.figureLive} />
  </View>;
}
