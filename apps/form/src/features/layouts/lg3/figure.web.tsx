// The live 3D person on web. The box behind the canvas changes color with the page, and the body reads that color every
// frame, so the person always stands directly on the screen's own color.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { poseArt } from '../../../variants/d/body/stillAssets';
import { stageBody, type StageBody } from './body';
import type { PersonProps } from './figure.types';
import { fade } from './motion';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;

export function Person(props: PersonProps) {
  const { move, bg, top = 0, bottom = 0, calm, label } = props, box = useRef<View | null>(null), body = useRef<StageBody | null>(null), latest = useRef(props); latest.current = props;
  const [state, setState] = useState<'wait' | 'live' | 'none'>('wait');
  useEffect(() => {
    let gone = false; const el = box.current as unknown as HTMLElement;
    stageBody(FIGURE).then((made) => { if (gone) return; body.current = made; made.attach(el, latest.current, () => { if (!gone) setState('live'); }); }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; body.current?.detach(el); };
  }, []);
  const { run, at, again, shift, zoom, turn, glow } = props;
  useEffect(() => { if (box.current) body.current?.update(box.current as unknown as HTMLElement, latest.current); }, [move, bg, run, at, again, top, bottom, shift, zoom, turn, glow, calm]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: bg }, fade(calm, 'background-color')]}>
      {state === 'none' ? <Image source={poseArt[move][1]} resizeMode="contain" style={[StyleSheet.absoluteFill, { marginTop: top, marginBottom: bottom }]} /> : null}
      <View ref={box} style={[StyleSheet.absoluteFill, { backgroundColor: bg, opacity: state === 'live' ? 1 : 0 }, fade(calm, 'background-color, opacity')]} />
    </View>
  );
}
