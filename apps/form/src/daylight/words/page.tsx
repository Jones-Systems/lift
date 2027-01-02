// A page: a quiet top row, its sentence and what follows from it, and the dock, where its one action always sits above the say line.
import { createContext, useContext, useEffect, useState, type ReactNode, type Ref } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { useForm } from '../../whole/core/store';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { Wordmark } from '../shared/Logo';
import { lift, wash } from '../shared/tokens';
import { L, TextScaleOverride } from '../../variants/a/theme';
import { bar, k } from './tokens';

export const SAFE_TOP = L.viewport.safeTop, SAFE_BOTTOM = L.viewport.safeBottom;
/** The say line and the room under it. */
export const BASE = bar.pill + SAFE_BOTTOM + bar.lift;
/** A set on a small phone needs the room of the say line, so it folds into one round button beside Log. */
export const foldsFor = (page: string, short: boolean) => short && page === 'workout';
export const FOLDED = SAFE_BOTTOM + bar.lift;
/** What the frame gives every page: say something, listen, and tell it how tall the dock is, so an answer sits just above it. */
/** Coach in the open workout. While it is on, typed words go to it, and the microphone in the line starts it. */
export type LiveLine = { on: boolean; say: (words: string) => void; press: () => void };
export const Voice = createContext<{ say: (words: string) => void; listen: () => void; dock: (tall: number) => void; live: { current: LiveLine | null }; setLive: (on: boolean) => void }>({ say: () => {}, listen: () => {}, dock: () => {}, live: { current: null }, setLive: () => {} });
export const useVoice = () => useContext(Voice);

/** Small things beside large ones stop growing here, so the words that matter keep their room. */
export function Cap({ max, children }: { max: number; children: ReactNode }) { return useLook().scale > max ? <TextScaleOverride fontScale={max}>{children}</TextScaleOverride> : <>{children}</>; }
/** Back into the workout that is open, from anywhere. */
export function useReturn() { const { go, home, s } = useForm(); return () => { if (s.nav.covers.length) home(s.nav.tab); go('workout'); }; }

export function Page({ title, trailing, action, children, testID, scroller, still, root: asRoot }: {
  /** Small, in the top row. The sentence is the real title. */ title?: string; trailing?: ReactNode; /** The one thing to do here. */ action?: ReactNode; children: ReactNode; testID?: string; scroller?: Ref<ScrollView>;
  /** No way back to the open workout here. */ still?: boolean; /** Left by its own action or by the menu, never with a back arrow. */ root?: boolean;
}) {
  const styles = useStyles(), { short, roomy } = useLook(), spot = useSpot(), { s, back, go } = useForm(), { dock } = useVoice(), toSet = useReturn(), [tall, setTall] = useState(BASE + k.panel.paddingTop), root = asRoot || !spot.canBack;
  useEffect(() => { if (spot.showing) dock(tall); }, [spot.showing, tall, dock]);
  const act = action ?? (s.live && !still ? <Button kind="quiet" icon="play" testID="live-strip" label="Back to your set" onPress={toSet} /> : null);
  return <View testID={testID} style={styles.page}>
    <View style={[styles.head, { paddingTop: spot.top }]}>
      {root ? <Tap label="Form. Go to Today" onPress={() => go('today')} style={styles.mark}><Wordmark /></Tap> : <IconButton bare icon="chevron-left" label="Back" testID="back" onPress={back} />}
      <Cap max={1.4}><Txt role="meta" tone="soft" numberOfLines={1} style={[styles.title, root && styles.right]}>{title}</Txt></Cap>{trailing}
    </View>
    <ScrollView ref={scroller} testID={testID ? `${testID}-scroll` : undefined} keyboardShouldPersistTaps="handled" style={styles.fill} contentContainerStyle={[styles.body, { paddingBottom: tall + space.s24 }]}>{children}</ScrollView>
    <View onLayout={(e) => setTall(e.nativeEvent.layout.height)} style={[styles.panel, { paddingBottom: act ? BASE + k.actionGap : BASE }]}>{short && roomy ? <Cap max={1.35}>{act}</Cap> : act}</View>
  </View>;
}
/** A part further down a page. Space and a smaller sentence set it apart, never a box. */
export const Part = ({ children, testID }: { children: ReactNode; testID?: string }) => <View testID={testID} style={useStyles().part}>{children}</View>;
/** One thing on its own line, under a hairline: a picture or a face, its words, and where it leads. Never a box. */
export function Line({ pic, left, title, sub, right, onPress, testID, tone, first, label }: { pic?: string; left?: ReactNode; title: string; sub?: string; right?: ReactNode; onPress?: () => void; testID?: string; tone?: 'ink' | 'soft' | 'action' | 'stop'; /** No line above it. */ first?: boolean; label?: string }) {
  const styles = useStyles(), inside = <>{pic ? <Pic id={pic} box={k.pic} plain /> : left}<View style={styles.fillIn}><Txt role="bodyStrong" tone={tone}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>{right ?? (onPress ? <Icon name="chevron-right" tone="soft" box={space.s16} /> : null)}</>;
  return onPress ? <Tap testID={testID} label={label ?? [title, sub].filter(Boolean).join('. ')} onPress={onPress} down={styles.lineDown} style={[styles.oneLine, !first && styles.hair]}>{inside}</Tap> : <View testID={testID} style={[styles.oneLine, !first && styles.hair]}>{inside}</View>;
}
/** Lines with a hairline between them. */
export function Lines({ children, label }: { children: ReactNode; label?: string }) { return <View accessibilityLabel={label} style={useStyles().lines}>{children}</View>; }

const useStyles = makeStyles(({ c, short, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: k.head, paddingHorizontal: k.gutter, gap: space.s8, backgroundColor: c.page }, mark: { minHeight: k.head, justifyContent: 'center' }, title: { flex: 1 }, right: { textAlign: 'right' as const },
  body: { paddingHorizontal: k.gutter, paddingTop: short || roomy ? space.s4 : space.s16, gap: short ? space.s16 : space.s24, width: '100%', maxWidth: k.wide, alignSelf: 'center' },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.panel, ...k.panel, ...lift.mid, gap: k.actionGap },
  fillIn: { flex: 1, minWidth: 0 }, oneLine: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: k.rowTight, paddingVertical: space.s8 }, hair: { borderTopWidth: k.hair, borderTopColor: c.line }, lineDown: { backgroundColor: wash.leafPale },
  part: { gap: space.s16, paddingTop: space.s16 }, lines: { borderTopWidth: k.hair, borderTopColor: wash.leaf },
}));
export const gutter = size.gutter;
