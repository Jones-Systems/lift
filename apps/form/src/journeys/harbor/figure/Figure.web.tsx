import { Asset } from 'expo-asset';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { personEngine, type Host, type PersonEngine } from './engine';
import type { FigureProps } from './props';
import { Still } from './Still';

const mesh = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** `3d=0` opens the preview the way a browser without 3D sees it. */
const blocked = () => { try { return new URLSearchParams(window.location.search).get('3d') === '0'; } catch { return false; } };

/** The live person. A still stands in until the body has loaded, and stays where the browser cannot draw 3D. */
export function Figure(props: FigureProps) {
  const { movement, playing, at, place, calm, turnable, label } = props;
  const box = useRef<View>(null), host = useRef<Host | null>(null), engine = useRef<PersonEngine | null>(null);
  const [state, setState] = useState<'loading' | 'live' | 'none'>(() => blocked() ? 'none' : 'loading');
  const options = { movement, playing, at, place, calm, turnable };
  const latest = useRef({ options, props });
  latest.current = { options, props };
  useEffect(() => {
    if (state === 'none') { latest.current.props.onReady?.('none'); return; }
    let gone = false;
    personEngine(mesh).then(body => {
      if (gone || !box.current) return;
      engine.current = body;
      host.current = { el: box.current as unknown as HTMLElement, options: latest.current.options,
        onRep: count => latest.current.props.onRep?.(count), onTurn: () => latest.current.props.onTurn?.(),
        onLive: () => { if (!gone) { setState('live'); latest.current.props.onReady?.('live'); } } };
      body.attach(host.current);
    }).catch(() => { if (!gone) { setState('none'); latest.current.props.onReady?.('none'); } });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
    // The person is borrowed once per mounted screen; later changes go through `update`.
  }, []);
  useEffect(() => { if (host.current) engine.current?.update(host.current, latest.current.options); },
    [movement, playing, at, place.x, place.y, place.w, place.h, calm, turnable]);
  const turn = (radians: number) => { if (host.current) engine.current?.turn(host.current, radians); };
  return <View style={StyleSheet.absoluteFill} pointerEvents={turnable ? 'auto' : 'none'} accessible accessibilityRole="image" accessibilityLabel={label}
    {...(turnable ? { accessibilityActions: [{ name: 'left', label: 'Turn left' }, { name: 'right', label: 'Turn right' }],
      onAccessibilityAction: ({ nativeEvent }: { nativeEvent: { actionName: string } }) => turn(nativeEvent.actionName === 'left' ? 0.8 : -0.8) } : null)}>
    {state !== 'live' && <Still movement={movement} place={place} playing={state === 'none' && playing} at={state === 'loading' ? at ?? 0 : at} onRep={props.onRep} />}
    <View ref={box} style={StyleSheet.absoluteFill} />
  </View>;
}
