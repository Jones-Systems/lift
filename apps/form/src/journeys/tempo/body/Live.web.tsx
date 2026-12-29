// The live 3D person in a browser. It borrows the app's one person (engine.ts) while it is on screen.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { kit } from '../tokens';
import { personEngine, type Host, type PersonEngine } from './engine';
import type { LiveProps } from './liveProps';
import { FIGURE, off } from './source.web';

export function Live({ name, still, movement, person, playing, phase, breathe, turnable, enter, calm }: LiveProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<PersonEngine | null>(null);
  const [state, setState] = useState<'loading' | 'live' | 'none'>(() => (off() ? 'none' : 'loading'));
  const latest = useRef({ movement, person, playing, phase, breathe, turnable, enter, calm }); latest.current = { movement, person, playing, phase, breathe, turnable, enter, calm };
  useEffect(() => {
    if (state === 'none') return undefined;
    let gone = false;
    personEngine(FIGURE).then((ready) => {
      if (gone || !box.current) return;
      engine.current = ready;
      host.current = { el: box.current as unknown as HTMLElement, options: latest.current, camera: null, goal: null, t: 0, picture: null, onLive: () => { if (!gone) setState('live'); } };
      ready.attach(host.current);
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
    // The person is borrowed once for each place; later changes go through `update`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (host.current) engine.current?.update(host.current, latest.current); }, [movement, person, playing, phase, breathe, turnable, enter, calm]);
  const live = turnable && state !== 'none';
  const keys = live ? { tabIndex: 0, onKeyDown: (e: { key: string; preventDefault(): void }) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!step || !host.current) return; e.preventDefault(); engine.current?.turn(host.current, step);
  } } : {};
  return <View {...keys as object} accessible accessibilityRole="image" accessibilityLabel={live ? name + ' figure. Drag sideways to turn it.' : name + ' demonstration'} style={kit.figureFill}>
    {state !== 'live' && still}
    <View ref={box} style={kit.figureLive} />
  </View>;
}
