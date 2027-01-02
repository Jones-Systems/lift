// What stands on the panel: a title, what belongs right under it, the rest, and the main button at the bottom. Every screen of
// this version is one Board, so the title, the way down and the button are always found in the same place.
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { LEVELS, useStage, type Acts, type Level, type Post, type Scene } from './scene';
import { k, sizes } from './tokens';

export type BoardProps = {
  title?: string; line?: string; /** A small word or control at the end of the title. */ aside?: ReactNode;
  /** In view at every height. */ under?: ReactNode; /** Above it, unless a small phone with large text has no room. Then it is the first thing further up. */ shelf?: ReactNode; /** The shelf stands below it instead. */ shelfLow?: boolean; children?: ReactNode; foot?: ReactNode;
  scene?: Scene; acts?: Omit<Acts, 'setLevel'>; /** How high it stands when it opens. */ start?: Level; levels?: readonly Level[];
  /** Set by the screen instead of by hand. */ level?: Level; onLevel?: (level: Level) => void; trail?: boolean; marks?: Post['marks']; testID?: string; scroller?: Ref<ScrollView>;
};
export function Board({ title, line, aside, under, shelf, shelfLow, children, foot, scene, acts, start = 'low', levels = LEVELS, level: set, onLevel, trail, marks, testID, scroller }: BoardProps) {
  const { post, grip, up, open } = useStage(), spot = useSpot(), id = useId(), styles = useStyles(), { short, roomy } = useLook(), tight = short && roomy, /** A long line gives its room to the person. */ later = tight && !!line && line.length > 44, [own, setOwn] = useState(start), level = set ?? own;
  const [high, setHigh] = useState({ head: 0, foot: 0 }), now = useRef(level); now.current = level;
  // Beside the small person the title stands taller. On the way back down only the height it ends on counts.
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null), left = useRef(0), before = useRef(level); if (before.current !== level) { if (before.current === 'full') left.current = Date.now(); before.current = level; }
  useEffect(() => () => { if (wait.current) clearTimeout(wait.current); }, []);
  const measure = (part: 'head' | 'foot', n: number) => { if (wait.current && part === 'head') { clearTimeout(wait.current); wait.current = null; } const soon = left.current + k.moves + 40 - Date.now(); if (part === 'head' && soon > 0 && now.current !== 'full') wait.current = setTimeout(() => take(part, n), soon); else take(part, n); };
  const take = (part: 'head' | 'foot', n: number) => { if (n && (part === 'foot' || now.current !== 'full')) setHigh((was) => (Math.abs(was[part] - n) < 1 ? was : { ...was, [part]: n })); };
  useLayoutEffect(() => {
    post(spot.place === 'sheet' ? 'sheet' : 'main', id, { scene, level, levels, low: high.foot ? k.edge + high.head + high.foot : 0, square: !!title, trail, marks },
      { ...acts, setLevel: (next) => { onLevel?.(next); if (set === undefined) setOwn(next); } }, spot.showing);
  });
  return <View testID={testID} style={styles.board}>
    <View onLayout={(e) => measure('head', e.nativeEvent.layout.height)} style={styles.head}>
      {title ? <Animated.View {...grip} style={[styles.titles, { paddingLeft: up.interpolate({ inputRange: [0, 1], outputRange: [0, k.mini + space.s16] }), minHeight: up.interpolate({ inputRange: [0, 1], outputRange: [0, k.mini] }) }]}>
        <View style={styles.name}><Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" numberOfLines={2}>{title}</Txt>{line && !later ? <Txt role={short ? 'meta' : 'body'} tone="soft">{line}</Txt> : null}</View>
        {tight ? null : aside}
      </Animated.View> : null}
      {tight || shelfLow ? null : shelf}{under}{shelfLow && !tight ? shelf : null}
    </View>
    <Animated.View style={[styles.body, { opacity: open }]}><ScrollView ref={scroller} testID={testID ? `${testID}-scroll` : undefined} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} accessibilityElementsHidden={level === 'low'} aria-hidden={level === 'low'} importantForAccessibility={level === 'low' ? 'no-hide-descendants' : 'auto'} style={styles.body} contentContainerStyle={styles.inside}>{later ? <Txt tone="soft">{line}</Txt> : null}{tight && (shelf || aside) ? <View style={styles.wide}>{shelf}<View style={styles.asideLow}>{aside}</View></View> : null}{children}</ScrollView></Animated.View>
    <View onLayout={(e) => measure('foot', e.nativeEvent.layout.height)} style={[styles.foot, { paddingBottom: spot.bottom }]}><Changed />{foot}</View>
  </View>;
}
/** What just changed and the way to put it back, right above the main button. Nothing else is covered by it. */
export function Changed() {
  const { s, undo } = useForm(), spot = useSpot(), styles = useStyles(), n = s.notice; if (!n || (!spot.showing && spot.place !== 'sheet')) return null;
  return <View key={n.id} accessibilityLiveRegion="polite" testID="notice" style={styles.changed}><Txt role="bodyStrong" style={styles.grow}>{n.text}</Txt>{n.before ? <Button small kind="plain" icon="undo-2" label="Undo" testID="undo" onPress={undo} /> : null}</View>;
}
/** A part of the panel with its own small title. No box around it, only air. */
export function Part({ title, action, onAction, actionID, children, testID }: { title?: string; action?: string; onAction?: () => void; actionID?: string; children: ReactNode; testID?: string }) {
  const styles = useStyles();
  return <View testID={testID} style={styles.part}>{title ? <View style={styles.partHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.partTitle}>{title}</Txt>{action ? <Button kind="plain" small testID={actionID} label={action} onPress={onAction} style={styles.action} /> : null}</View> : null}{children}</View>;
}
export const Hair = () => <View style={useStyles().hair} />;

const useStyles = makeStyles(({ c, roomy, short }) => ({
  board: { flex: 1 }, name: roomy ? { alignSelf: 'stretch' } : { flex: 1, minWidth: 0 }, grow: { flex: 1, minWidth: 0 }, head: { gap: short ? space.s8 : space.s12 },
  titles: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s8, marginHorizontal: size.gutter },
  body: { flex: 1 }, wide: { marginHorizontal: -size.gutter, gap: space.s8 }, asideLow: { paddingHorizontal: size.gutter, alignItems: 'flex-start' }, inside: { paddingHorizontal: size.gutter, paddingTop: space.s16, paddingBottom: space.s32, gap: short ? space.s20 : space.s32 },
  foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s8, backgroundColor: c.panel },
  changed: { flexDirection: 'row', alignItems: 'center', flexWrap: roomy ? 'wrap' : 'nowrap', gap: space.s8, paddingLeft: space.s16, paddingRight: space.s8, paddingVertical: space.s4, minHeight: size.target, backgroundColor: c.chosen, ...sizes.chip },
  part: { gap: space.s12 }, partHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: space.s8, flexWrap: roomy ? 'wrap' : 'nowrap' }, partTitle: { flexShrink: 1 }, action: { paddingHorizontal: 0 },
  hair: { ...sizes.hair, backgroundColor: c.line },
}));
