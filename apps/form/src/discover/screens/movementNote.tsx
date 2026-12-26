import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import type { MovementItem } from '../contract';
import { Cutout } from '../paper/Cutout';
import { Icon } from '../paper/Icon';
import { native, Tap } from '../paper/motion';
import { useCalm, useSkin, Words } from '../theme';
import { listed, muscleName } from './libraryLayout';
import { Strip } from './libraryPaper';
import { m, size } from './movement.tokens';

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const swiped = (_: unknown, g: { dx: number; dy: number }) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4;
const spring = { toValue: 0, stiffness: 300, damping: 14, mass: 0.7, useNativeDriver: native, isInteraction: false };

/**
 * One reminder at a time on a small stack of notes. Tap or swipe and the top one is pulled away.
 * While the muscles are showing, the note names them instead.
 */
export function CueNote({ item, muscles }: { item: MovementItem; muscles: boolean }) {
  const skin = useSkin();
  const calm = useCalm();
  const [at, setAt] = useState(0);
  const pull = useRef(new Animated.Value(0)).current;
  const total = item.cues.length;
  const busy = useRef(false);
  const next = (way: number) => {
    if (busy.current) return;
    const move = () => setAt(n => (n + way + total) % total);
    if (calm) { move(); pull.setValue(0); return; }
    busy.current = true;
    Animated.timing(pull, { toValue: -way * 420, duration: 130, useNativeDriver: native, isInteraction: false }).start(() => {
      move();
      pull.setValue(way * 14);
      busy.current = false;
      Animated.spring(pull, spring).start();
    });
  };
  const latest = useRef(next);
  latest.current = next;
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: swiped, onMoveShouldSetPanResponderCapture: swiped,
    onPanResponderMove: (_, g) => pull.setValue(g.dx),
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) > 56 || Math.abs(g.vx) > 0.4) latest.current(g.dx < 0 ? 1 : -1);
      else Animated.spring(pull, spring).start();
    },
    onPanResponderTerminate: () => pull.setValue(0),
  }), [pull]);
  // Changing between reminders and muscles gives the note a small nod, so the change is noticed.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (calm) return;
    pull.setValue(16);
    Animated.spring(pull, spring).start();
  }, [muscles, calm, pull]);
  const main = listed(item.main.map(x => muscleName[x])), also = listed(item.also.map(x => muscleName[x]));
  return <View style={[m.note, { marginTop: -size.tuck }]}>
    <Strip color={skin.papers[item.family].sheet} flip style={m.noteBack} />
    <Animated.View {...(muscles ? {} : pan.panHandlers)} style={{ transform: [{ translateX: pull }, { rotate: pull.interpolate({ inputRange: [-420, 0, 420], outputRange: ['-14deg', '0deg', '14deg'] }) }] }}>
      {muscles ? <View style={m.noteInner}>
        <Strip shadow color={skin.sun} />
        <View style={m.noteWords}>
          <View style={m.works}><View style={[m.dot, m.hot]}><Cutout flat shape="dot" color={skin.heat} style={m.fit} /></View><Words as="label" live>{capital(main)}</Words></View>
          {!!also && <Words as="small">Helped by {also}</Words>}
        </View>
      </View> : <Tap lift={0} label={`Think about: ${item.cues[at]} ${at + 1} of ${total}`} hint="Shows the next reminder" onPress={() => next(1)} testID="cue">
        <View style={m.noteInner}>
          <Strip shadow color={skin.sun} />
          <View style={m.noteWords}>
              <Words as="label" live>{item.cues[at]}</Words>
              <View style={m.dots}>{item.cues.map((_, i) => <View key={i} style={m.dot}><Cutout flat shape="dot" color={i === at ? skin.ink : skin.page} style={m.fit} /></View>)}</View>
            </View>
            <View style={m.next}><Icon name="next" color={skin.ink} size={size.icon} /></View>
        </View>
      </Tap>}
    </Animated.View>
  </View>;
}
