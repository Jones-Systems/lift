// The 3D person behind a set. It arrives when it has loaded; the screen works without it.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { person, type Person, type Pose } from './figure';
import type { PersonProps } from './personProps';
import type { MoveKey } from './plan';
import { ms } from './tokens';
import { glide } from './ui';

const FIGURE = () => Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** Loads the person ahead of time, so they are there when a part starts. */
export function preparePerson(move: MoveKey): void { person(FIGURE()).then((p) => { setTimeout(() => p.prepare(move), 60); }).catch(() => undefined); }

export function PersonStage({ move, tone, plays, calm, top = 0, bottom = 0, label, onLive }: PersonProps) {
  const box = useRef<View | null>(null), made = useRef<Person | null>(null), [live, setLive] = useState(false);
  const pose: Pose = { move, tone, plays, calm, top, bottom }, latest = useRef(pose); latest.current = pose;
  const tell = useRef(onLive); tell.current = onLive;
  useEffect(() => {
    let gone = false; const el = box.current as unknown as HTMLElement;
    const arrive = (p: Person) => { if (gone) return; made.current = p; p.attach(el, () => { if (!gone) { setLive(true); tell.current?.(true); } }); p.set(latest.current); };
    // The log paints first; the person comes in behind it.
    const wait = setTimeout(() => { person(FIGURE()).then(arrive).catch(() => { if (!gone) tell.current?.(false); }); }, 40);
    return () => { gone = true; clearTimeout(wait); made.current?.detach(el); made.current = null; };
  }, []);
  useEffect(() => { made.current?.set(latest.current); }, [move, tone, plays, calm, top, bottom]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill}>
      <View ref={box} style={[StyleSheet.absoluteFill, { opacity: live ? 1 : 0 }, glide(calm, 'opacity', ms.quick)]} />
    </View>
  );
}
