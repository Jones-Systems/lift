import React, { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { notes, type Note, type Topic } from '../data/notes';
import { useNav } from '../nav';
import { TextLink } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Icon } from '../paper/Icon';
import { useSheetFocus } from '../paper/sheetFocus';
import { fold, Tap, useUnfold } from '../paper/motion';
import { useSkin, Words } from '../theme';
import { a, size } from './ask.tokens';

type Spot = { x: number; y: number; w: number; h: number };
type Open = { topic: Topic; spot: Spot };
type Value = { enabled: boolean; open: Topic | null; first: string | null; show(topic: Topic, spot: Spot): void };
const Context = createContext<Value>({ enabled: false, open: null, first: null, show: () => undefined });

/** Holds the one open note and draws it over the screen, next to the mark that opened it. */
export function AskProvider({ enabled, first, children }: { enabled: boolean; first: string | null; children: ReactNode }) {
  const root = useRef<View>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [open, setOpen] = useState<Open | null>(null);
  const { route, overlay } = useNav();
  useEffect(() => setOpen(null), [route, overlay]);
  const show = useCallback((topic: Topic, spot: Spot) => {
    // The mark is measured in the window. The phone may sit in the middle of a wider one.
    root.current?.measureInWindow((left, top) => setOpen({ topic, spot: { ...spot, x: spot.x - left, y: spot.y - top } }));
  }, []);
  return <Context.Provider value={{ enabled, open: open?.topic ?? null, first, show }}>
    <View ref={root} style={a.fill} onLayout={({ nativeEvent: { layout } }) => setBox({ w: layout.width, h: layout.height })}>
      {children}
      {open && <Card key={open.topic} note={notes[open.topic]} spot={open.spot} box={box} done={() => setOpen(null)} />}
    </View>
  </Context.Provider>;
}

/** The small filled question mark. Sits beside the words it explains. */
export function Ask({ topic }: { topic: Topic }) {
  const { enabled, open, first, show } = useContext(Context);
  const skin = useSkin();
  const ref = useRef<View>(null);
  const press = useCallback(() => ref.current?.measureInWindow((x, y, w, h) => show(topic, { x, y, w, h })), [show, topic]);
  // Lets the preview link straight to an open note.
  useEffect(() => {
    if (first !== topic) return;
    const timer = setTimeout(press, 900);
    return () => clearTimeout(timer);
  }, []);
  if (!enabled) return null;
  const on = open === topic;
  return <Tap label={notes[topic].title} hint="Opens a short explanation" onPress={press} state={{ expanded: on }} style={a.target} testID={'ask-' + topic}>
    <View ref={ref} collapsable={false} style={a.targetInner}>
      <View style={a.mark}>
        <Cutout flat shape="tab" color={on ? skin.ink : skin.action} style={a.paper} />
        <Svg style={{ position: 'relative' }} width={14} height={16} viewBox="0 0 14 16">
          <Path d="M2.500 5C2.500 2.400 4.400 1.300 7 1.300s4.500 1.300 4.500 3.500C11.500 7.600 7.200 7.500 7.200 10.200" stroke={skin.onAction} strokeWidth={2.600} fill="none" strokeLinecap="round" />
          <Path d="M7.200 14.200h.01" stroke={skin.onAction} strokeWidth={3.200} strokeLinecap="round" />
        </Svg>
      </View>
    </View>
  </Tap>;
}

function Card({ note, spot, box, done }: { note: Note; spot: Spot; box: { w: number; h: number }; done(): void }) {
  const nav = useNav();
  const skin = useSkin();
  const [open, setOpen] = useState(true);
  const value = useUnfold(open, done);
  const middle = spot.x + spot.w / 2;
  // Unfold away from the nearest edge, so the words being explained stay readable.
  const below = spot.y + spot.h / 2 < box.h * 0.56;
  const place = below ? { top: spot.y + spot.h / 2 + size.mark / 2 + size.tail } : { bottom: box.h - (spot.y + spot.h / 2) + size.mark / 2 + size.tail };
  const leave = () => setOpen(false);
  const root = useRef<View>(null);
  useSheetFocus(root, leave);
  return <View ref={root} style={a.cover}>
    <Pressable accessibilityLabel="Close this note" accessibilityRole="button" onPress={leave} style={a.behind} />
    <Animated.View accessibilityViewIsModal style={[a.card, place, fold(value, below ? 'top' : 'bottom')]}>
      <View style={[a.tail, { left: Math.max(18, Math.min(box.w - 76, middle - size.edge - 13)) }, below ? { top: -size.tail + 1 } : { bottom: -size.tail + 1 }]}>
        <Svg width="100%" height="100%" viewBox="0 0 26 14"><Path d={below ? 'M0 14 C8 13 10 2 14 0 C16 4 18 13 26 14Z' : 'M0 0 C8 1 10 12 14 14 C16 10 18 1 26 0Z'} fill={skin.sun} /></Svg>
      </View>
      <View style={[a.sheet, { backgroundColor: skin.sun }]}>
        <View style={a.head}>
          <Words as="heading" color={skin.ink} style={a.fill}>{note.title}</Words>
          <Tap label="Close" onPress={leave} style={a.close}><View style={a.targetInner}><Icon name="close" color={skin.ink} size={20} /></View></Tap>
        </View>
        <Words color={skin.ink} style={a.text}>{note.text}</Words>
        {note.link && <TextLink label={note.link.label} icon={note.link.route.screen === 'movement' ? 'library' : 'learn'} color={skin.ink}
          onPress={() => { const route = note.link?.route; done(); if (route) nav.go(route); }} />}
      </View>
    </Animated.View>
  </View>;
}
