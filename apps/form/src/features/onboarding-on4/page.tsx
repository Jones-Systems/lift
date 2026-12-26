// The frame every ON4 screen shares: a slim header, a picture area where the stripe lives, the content and one
// clear button. The stripe itself is drawn once, behind everything, by the flow.
import type { ReactNode, Ref } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedScrollHandler, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { QUESTIONS, questionNumber, STEP_NAMES, type Answers, type Step } from './model';
import { HERO, pickedColors } from './bandShapes';
import { edge, phone, size, sp, state, stripe, white } from './tokens';
import { Button, Tap, Txt, useUi, type Ui } from './ui';

export type ScreenProps = {
  step: Step; answers: Answers; set: (patch: Partial<Answers>) => void; next: (patch?: Partial<Answers>) => void; back: () => void; go: (step: Step) => void;
  /** How far the person has moved, 0–1. The stripe follows it. */
  drive: SharedValue<number>;
  /** Repetitions finished, so the stripe can gain bands. */
  setReps: (reps: number) => void;
  /** Full-bleed screens measure where their picture is (from below the header), so the stripe fits any text size. */
  setStage: (y: number, height: number) => void;
  scrollY: SharedValue<number>;
  restart: () => void;
};

/** Height of the picture area. Shorter on small phones and with large words, so the question stays in view. */
export function heroHeight(step: Step, ui: Ui): number {
  const h = HERO[step] ?? 0;
  if (typeof h === 'function') return Math.round(h(ui));
  return Math.round(h * (ui.large ? 0.72 : 1) * (ui.short ? 0.66 : 1));
}
export const FULL_BLEED: readonly Step[] = ['hello', 'minute', 'done', 'first'];

export function Header({ step, answers, onBack, onLook, back = true, field, scrollY }: { step: Step; answers: Answers; onBack: () => void; onLook: () => void; back?: boolean; field: string; scrollY: SharedValue<number> }) {
  const ui = useUi();
  // Once the page moves, the header takes the screen's own colour, so nothing slides under the words.
  const cover = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, scrollY.value / size.fade)) }));
  const n = questionNumber(step);
  return (
    <View style={s.header}>
      <Reanimated.View pointerEvents="none" style={[s.cover, cover]}>
        <View style={[s.fill, { backgroundColor: field }]} />
        <Svg width="100%" height={size.fade}><Defs><LinearGradient id="on4-fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={field} /><Stop offset="1" stopColor={field} stopOpacity={0} /></LinearGradient></Defs><Rect width="100%" height={size.fade} fill="url(#on4-fade)" /></Svg>
      </Reanimated.View>
      {back ? <Tap label="Back" onPress={onBack} testID="on4-back" style={s.round}><Icon name="arrow-left" color={ui.ink} /></Tap> : <Txt role="wordmark" style={s.name} testID="on4-wordmark">form</Txt>}
      <View style={s.middle} accessible={n > 0} accessibilityRole={n > 0 ? 'progressbar' : undefined}
        accessibilityLabel={n > 0 ? `Question ${n} of ${QUESTIONS.length}, ${STEP_NAMES[step]}` : undefined} accessibilityValue={n > 0 ? { min: 0, max: QUESTIONS.length, now: n } : undefined}>
        {n > 0 ? <Beads n={n} answers={answers} /> : null}
      </View>
      <Tap role="switch" on={ui.easier} label="Easier to see" hint="Larger words and stronger edges" onPress={onLook} testID="on4-easier"
        style={[s.easier, { backgroundColor: ui.easier ? ui.ink : state.veil }]}>
        <Txt role="strong" tone={ui.easier ? 'white' : 'ink'}>{ui.large && !ui.easier ? 'Aa' : 'Aa+'}</Txt>
      </Tap>
    </View>
  );
}

/** Progress as beads threaded on a short piece of the person's own stripe. */
function Beads({ n, answers }: { n: number; answers: Answers }) {
  const ui = useUi();
  const colors = pickedColors(answers);
  // Very large words on a narrow phone: the words say how far along, whole, and the beads step aside.
  const tight = ui.large && ui.width < phone.width - sp.s24;
  return (
    <View style={s.beads}>
      {tight ? null : QUESTIONS.map((q, i) => (
        <View key={q} style={[s.bead, i + 1 === n && s.beadNow, { backgroundColor: i + 1 === n ? ui.ink : i + 1 < n ? stripe[colors[i % colors.length]] : white, borderColor: ui.ink }]} />
      ))}
      <Txt role="meta" numberOfLines={1} style={s.count}>{`${n} of ${QUESTIONS.length}`}</Txt>
    </View>
  );
}

export function Page({ hero, heroH, children, footer, scrollY, scroller, testID }: { scroller?: Ref<ScrollView>; hero?: ReactNode; heroH: number; children: ReactNode; footer?: ReactNode; scrollY: SharedValue<number>; testID?: string }) {
  const ui = useUi();
  const insets = useSafeAreaInsets();
  const onScroll = useAnimatedScrollHandler((e) => { scrollY.value = e.contentOffset.y; });
  // With very large words on a short phone the button joins the page, so the question keeps the screen.
  const inline = ui.large && ui.short;
  const foot = footer ? <View style={[s.footer, { paddingBottom: insets.bottom + sp.s16 }, inline && s.footerInline]}>{footer}</View> : null;
  return (
    <View style={s.fill} testID={testID}>
      <Reanimated.ScrollView ref={scroller as never} onScroll={onScroll} scrollEventThrottle={16} style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={{ height: heroH }}>{hero}</View>
        <View style={s.content}>{children}</View>
        {inline ? foot : null}
      </Reanimated.ScrollView>
      {inline ? null : foot}
    </View>
  );
}

export function NextBar({ label = 'Next', note, onNext, skip, onSkip }: { label?: string; note?: string | null; onNext: () => void; skip?: string; onSkip?: () => void }) {
  return (
    <View style={s.next}>
      {/* Until there is an answer the button's place says, kindly, what is needed. Nothing jumps when it arrives. */}
      {note ? <View style={s.waiting}><Txt role="button" align="center" accessibilityLiveRegion="polite" testID="on4-note">{note}</Txt></View>
        : <Button label={label} icon="arrow-right" onPress={onNext} testID="on4-next" />}
      {skip && onSkip ? <Button kind="quiet" label={skip} onPress={onSkip} testID="on4-skip" /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  cover: { position: 'absolute', left: 0, right: 0, top: 0, bottom: -size.fade },
  header: { zIndex: 2, minHeight: size.header, paddingHorizontal: sp.s12, flexDirection: 'row', alignItems: 'center', gap: sp.s8 },
  round: { width: size.small, height: size.small, alignItems: 'center', justifyContent: 'center' },
  name: { paddingLeft: sp.s10 },
  middle: { flex: 1, alignItems: 'center' },
  easier: { minWidth: size.small, height: size.small, borderRadius: size.small / 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.s10 },
  beads: { maxWidth: '100%', flexWrap: 'nowrap', flexDirection: 'row', alignItems: 'center', gap: sp.s4 },
  bead: { width: size.bead, height: size.bead, borderRadius: size.bead / 2, borderWidth: edge.thin },
  beadNow: { width: size.bead * 2 },
  count: { marginLeft: sp.s6 },
  scroll: { flexGrow: 1 },
  content: { paddingHorizontal: size.gutter, paddingBottom: sp.s20, gap: sp.s16, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' },
  footer: { paddingHorizontal: size.gutter, paddingTop: sp.s8, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' },
  footerInline: { paddingTop: sp.s4 },
  next: { gap: sp.s4 },
  waiting: { minHeight: size.button, borderRadius: size.button / 2, paddingHorizontal: sp.s20, paddingVertical: sp.s12, alignItems: 'center', justifyContent: 'center', backgroundColor: state.veil },
});
