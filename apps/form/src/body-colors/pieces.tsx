// What both ways share: the name of a part in its color, the answer in words, and two sets to do right now.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { quickMove, quickSession } from '../whole/areas/snacks/week';
import { nameOf, saySet } from '../whole/core/facts';
import { useWorkout } from '../whole/core/live';
import { useForm } from '../whole/core/store';
import { Button, Tap, Txt } from '../whole/kit';
import { makeStyles, size, space, useLook } from '../whole/look';
import { inView } from '../daylight/shared/Host';
import { Round } from '../daylight/open/parts';
import { SAFE } from '../daylight/open/tokens';
import { issuesOf, type Issue } from './issues';
import { nameOfPart, quickOnes } from './parts';
import { part, sizes, type PartId } from './tokens';

/** An address can open a long page right at the body parts. It stays with them while the page settles. */
export function useOpenAt(asked: boolean, h: number) {
  const scroller = useRef<ScrollView>(null), y = useRef(0), waits = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => waits.current.forEach(clearTimeout), []);
  return { scroller, onLayout: (e: LayoutChangeEvent) => {
    y.current = e.nativeEvent.layout.y; if (!asked || waits.current.length) return;
    waits.current = [0, 300, 900].map((ms) => setTimeout(() => scroller.current?.scrollTo({ y: h + y.current - SAFE.top - space.s16, animated: false }), ms));
  } };
}
/** The name inside its color, so nobody has to know the color. */
export function Tag({ id }: { id: PartId }) { const styles = useStyles(); return <View style={[styles.tag, { backgroundColor: part[id].full }]}><Txt role="caption" maxFontSizeMultiplier={1.4} style={styles.tagWord}>{nameOfPart[id]}</Txt></View>; }
/** The answer first, then what takes care of the rest. */
export function Answer({ main, more }: { main: string; more?: string }) { const styles = useStyles(); return <View testID="answer" style={styles.answer}><Txt role="bodyStrong">{main}</Txt>{more ? <Txt tone="soft">{more}</Txt> : null}</View>; }
/** Two sets for one part, without a whole workout. */
export function Quick({ id, most = 2 }: { id: PartId; most?: number }) {
  const { s } = useForm(), { start } = useWorkout(), styles = useStyles(), { roomy } = useLook(), list = quickOnes(s, id).slice(0, most); if (!list.length || s.profile.onHold || s.live) return null;
  return <View testID="quick">{list.map((m) => { const set = quickMove(s, m.id).sets[0]; return <View key={m.id} style={[styles.row, roomy && styles.tall]}><Round id={m.id} small /><View style={roomy ? undefined : styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone="soft" digits>{`2 sets, ${saySet(set, m.id, s.profile.units)}`}</Txt></View><Button small kind="quiet" icon="play" testID={`quick-${m.id}`} label="Start" spoken={`Start two sets of ${nameOf(m.id)}`} onPress={() => start(quickSession(s, m.muscle, m.id))} /></View>; })}</View>;
}
/** Two views side by side, body parts and the spots someone told the app about. Swipe, or tap a name. Without such a spot there is only the first. */
export function Views({ children, draw }: { children: ReactNode; draw: (x: Issue) => ReactNode }) {
  const { s } = useForm(), styles = useStyles(), { width, calm } = useLook(), list = useMemo(() => issuesOf(s), [s]), strip = useRef<ScrollView>(null), asked = inView(s.nav)?.p?.view === 'issues' ? 1 : 0, [at, setAt] = useState(asked);
  useEffect(() => { if (asked) { const wait = setTimeout(() => strip.current?.scrollTo({ x: width, animated: false }), 60); return () => clearTimeout(wait); } return undefined; }, [asked, width]);
  if (!list.length) return <>{children}</>;
  const to = (i: number) => { setAt(i); strip.current?.scrollTo({ x: i * width, animated: !calm }); };
  return <View style={styles.views}>
    <View accessibilityRole="tablist" style={styles.names}>{['Body parts', 'Your sore spots'].map((name, i) => <Tap key={name} role="tab" testID={`view-${i}`} chosen={at === i} label={name} onPress={() => to(i)} style={styles.viewName}><Txt role={at === i ? 'bodyStrong' : 'body'} tone={at === i ? 'ink' : 'soft'}>{name}</Txt><View style={[styles.under, at === i && styles.underOn]} /></Tap>)}</View>
    <ScrollView ref={strip} testID="views" horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => { const i = Math.round(e.nativeEvent.contentOffset.x / width); if (i !== at) setAt(i); }} style={styles.strip}>
      <View style={[styles.view, { width }]}>{children}</View>
      <View testID="issues" style={[styles.view, { width }]}><Answer main="Sets that help support each spot." more="Strength work, not treatment. Stop if it hurts." />{list.map((x) => <View key={x.id} accessible accessibilityLabel={`${x.name}, ${x.done} of ${x.aim} sets this week`} style={styles.issue}><View style={styles.ends}><Txt role="bodyStrong">{x.name}</Txt><Txt role="meta" digits>{x.aim ? `${x.done} of ${x.aim} sets` : `${x.done} sets`}</Txt></View>{draw(x)}{x.from.length ? <Txt role="meta" tone="soft">{`${x.done ? 'From' : 'Coming:'} ${x.from.map((id) => nameOf(id).toLowerCase()).join(' and ')}`}</Txt> : null}</View>)}</View>
    </ScrollView>
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  views: { gap: space.s12 }, names: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24 }, viewName: { minHeight: size.buttonSmall, justifyContent: 'center', gap: space.s4 }, under: { ...sizes.viewLine }, underOn: { backgroundColor: c.action }, strip: { marginHorizontal: -size.gutter }, view: { paddingHorizontal: size.gutter, gap: space.s12 }, issue: { gap: space.s8, paddingVertical: space.s4 }, ends: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: space.s8 },
  grow: { flex: 1, minWidth: 0 }, tag: { ...sizes.tag, paddingHorizontal: space.s12, justifyContent: 'center' }, tagWord: { color: c.ink, fontWeight: '700' as const }, answer: { gap: space.s2 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, tall: { flexDirection: 'column', alignItems: 'flex-start' },
}));
