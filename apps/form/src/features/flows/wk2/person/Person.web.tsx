// The live person on web. A picture of the same movement stands in until it has loaded, or where the browser cannot draw 3D.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import { pictures } from '../art';
import { s } from '../styles.tokens';
import { personEngine, type Host, type PersonEngine } from './engine';
import type { PersonProps } from './props';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;

export function Person(props: PersonProps) {
  const { exercise, run, quarter, resting, label } = props;
  const box = useRef<View | null>(null), engine = useRef<PersonEngine | null>(null), latest = useRef(props), [live, setLive] = useState(false);
  latest.current = props;
  /** With Reduce Motion the still person shows the far end of the movement, which says more than the start. */
  const still = () => (latest.current.reduceMotion ? latest.current.exercise.far : 0);
  useEffect(() => {
    let gone = false, host: Host | null = null;
    personEngine(FIGURE).then((made) => {
      if (gone || !box.current) return;
      engine.current = made;
      host = { el: box.current as unknown as HTMLElement, exercise, resting: latest.current.resting, onPlaying: (on) => latest.current.onPlaying?.(on), onLive: () => { if (!gone) { setLive(true); latest.current.onLive?.(); } } };
      made.attach(host);
      if (latest.current.run > 0) made.play(); else made.stop(still());
    }).catch(() => { /* The picture stays. */ });
    return () => { gone = true; if (host) engine.current?.detach(host); engine.current = null; };
  }, [exercise]);
  const ran = useRef(run), turned = useRef(quarter);
  useEffect(() => { if (run !== ran.current) { ran.current = run; if (run > 0) engine.current?.play(); else engine.current?.stop(still()); } }, [run]);
  useEffect(() => { if (quarter !== turned.current) { turned.current = quarter; engine.current?.quarter(latest.current.reduceMotion); } }, [quarter]);
  useEffect(() => { engine.current?.rest(resting); }, [resting]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={s.over}>
      {live ? null : <Image source={pictures[exercise.id]} resizeMode="contain" accessible={false} style={s.person} />}
      <View ref={box} style={s.over} />
    </View>
  );
}
