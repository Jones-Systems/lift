// The live 3D body, borrowed by whichever stage is on top. Where a browser cannot draw it, the cue stands in its place.
import { Asset } from 'expo-asset';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Txt } from '../../../../variants/a/primitives';
import { groundLook, st } from '../tokens';
import type { BodyProps } from './Body';
import { bodyEngine, type BodyEngine, type Host, type StageOptions } from './engine';
import { moveInfo } from './moves';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
const PACE = 0.6;

export function Body({ move, ground = 'mist', playing, calm, top = 0, bottom = 0 }: BodyProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<BodyEngine | null>(null), [failed, setFailed] = useState(false);
  const [start] = useState(playing);
  const options = useMemo<StageOptions>(() => ({ move, world: ground, mode: playing ? 'play' : 'still', at: playing || start ? null : moveInfo(move).still, speed: PACE, marks: false, show: null, top, bottom, sun: null, scene: false, calm }), [move, ground, playing, start, calm, top, bottom]);
  const latest = useRef(options); latest.current = options;
  useEffect(() => {
    let gone = false;
    bodyEngine(FIGURE).then((body) => {
      if (gone || !box.current) return;
      engine.current = body; host.current = { el: box.current as unknown as HTMLElement, options: latest.current, camera: null, goal: null, picture: null }; body.attach(host.current);
    }).catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
  }, []);
  useEffect(() => { if (host.current) engine.current?.update(host.current, options); }, [options]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`A person doing a ${moveInfo(move).name.toLowerCase()}, bodyweight`} style={[st.cover, st.middle, { backgroundColor: groundLook[ground].sky[1] }]}>
      {failed ? <Txt role="body">{moveInfo(move).cues[0]}</Txt> : <View ref={box} style={st.cover} />}
    </View>
  );
}
