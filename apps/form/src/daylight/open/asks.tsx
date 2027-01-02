// What a question stands on: a color of its own, or the person where a movement is shown; the way back, how far along it is, a
// microphone, and one line of reply to the last answer. Under it, the first workout as it is so far.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { nameOf } from '../../whole/core/facts';
import { Arrive, Button, Buttons, Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { Wave } from '../stage/bits';
import { lift, rich } from '../shared/tokens';
import { Curve, Glass, Mat } from './Mat';
import { Round, useStage } from './parts';
import { k, SAFE, sizes } from './tokens';

const bands = [rich.wash.sun, rich.wash.aqua, rich.wash.leaf, rich.wash.sandDeep];
export type Act = { id: string; still?: boolean; /** What the person shows, in a few words. */ says?: string; sub?: string };
export function Question({ title, line, reply, act, hint, pic, at, of, onBack, onTalk, children, foot, soFar, tall, testID, picture }: {
  title: string; /** Why it is asked. */ line?: string; /** What the last answer did. */ reply?: string | null; /** Who acts out the answer. Left out where no movement is shown. */ act?: Act; /** In words, what the last thing picked does. */ hint?: string; /** A small picture of the movement `hint` is about. */ pic?: string; at: number; of: number; onBack?: () => void; onTalk?: () => void; children?: ReactNode; foot?: ReactNode; /** The movements in the plan so far. */ soFar?: readonly string[]; /** A short question leaves more room for the person. */ tall?: boolean; testID: string; /** In place of the one who acts out the answer. */ picture?: ReactNode;
}) {
  const styles = useStyles(), { c, palette, calm, short, roomy } = useLook(), h = useStage(tall ? k.askTall : k.ask), under = short || roomy, strip = !!soFar?.length && !short && !roomy, plain = !act && !picture, [past, setPast] = useState(false), [tall1, setTall] = useState<number>(k.pageTop), band = palette === 'day' ? bands[at % bands.length] : c.stage, [far] = useState(() => new Animated.Value(Math.max(0, at - 1) / of));
  useEffect(() => { const run = Animated.timing(far, { toValue: at / of, duration: calm ? 1 : motion.move, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, far, of]);
  return <View testID={testID} style={styles.page}>
    <ScrollView testID={`${testID}-scroll`} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => { const now = e.nativeEvent.contentOffset.y > (plain ? tall1 : h) - SAFE.top - sizes.glass.height; if (now !== past) setPast(now); }} contentContainerStyle={styles.room}>
      {picture ?? (!act ? <View onLayout={(e) => setTall(e.nativeEvent.layout.height)} style={[styles.band, { backgroundColor: band }]}>{reply ? <Arrive rise={8}><Txt role="bodyStrong" tone="action" testID="reply">{reply}</Txt></Arrive> : null}
        <View style={styles.bandRow}><View style={styles.bandWords}><Txt role="pageTitle" accessibilityRole="header">{title}</Txt>{hint ? <Arrive key={hint} fast rise={6}><Txt role="bodyStrong" tone="action" testID="act-says" accessibilityLiveRegion="polite">{hint}</Txt></Arrive> : line ? <Txt>{line}</Txt> : null}</View>{pic && !roomy ? <Arrive key={pic} fast><View style={styles.bandPic}><Round id={pic} playing /></View></Arrive> : null}</View></View>
        : <Mat id={act.id} h={h} top={SAFE.top + space.s24} pose={act.still ? 'stands' : 'plays'} warm={!act.still} shift={act.says && !roomy ? 0.16 : 0} controls={false} quiet bare label={`${nameOf(act.id)}, shown by a person`}>
        {act.says && !roomy ? <View pointerEvents="none" style={styles.says}><Arrive key={act.says} fast rise={6}><Txt role="bodyStrong">{act.says}</Txt>{act.sub && !under ? <Txt role="meta" tone="soft">{act.sub}</Txt> : null}</Arrive></View> : null}
      </Mat>)}
      <View style={styles.rise}><Curve /></View>
      <View style={[styles.body, plain && styles.bodyPlain]}>{plain ? null : <View style={styles.words}>{reply ? <Arrive rise={8}><Txt role="meta" tone="action" testID="reply">{reply}</Txt></Arrive> : null}<Txt role="pageTitle" accessibilityRole="header">{title}</Txt>{line ? <Txt tone="soft">{line}</Txt> : null}{act?.says && under ? <Arrive key={act.says} fast><Txt tone="action" testID="act-says">{roomy ? `${act.says}. ${act.sub ?? ''}` : act.sub}</Txt></Arrive> : null}</View>}{children}</View>
    </ScrollView>
    <View pointerEvents="box-none" style={[styles.top, past && styles.topPast]}>{onBack ? <Glass icon="chevron-left" label="Back to the last question" testID="first-back" onPress={onBack} /> : <View style={styles.side} />}
      <View accessible accessibilityLabel={`Question ${at} of ${of}`} style={[styles.rail, past && styles.railPast]}><Animated.View style={[styles.railOn, { width: far.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>
      {onTalk ? <Glass icon="mic" label="Say or type your answer" testID="talk" onPress={onTalk} /> : <View style={styles.side} />}</View>
    {foot || strip ? <View style={styles.foot}>{strip ? <SoFar ids={soFar} /> : null}{foot}</View> : null}
  </View>;
}
/** The first workout as it stands. A picture changes when an answer changes it. */
function SoFar({ ids }: { ids: readonly string[] }) {
  const styles = useStyles();
  return <View testID="so-far" accessible accessibilityLabel={`Your first workout so far: ${ids.map(nameOf).join(', ')}`} style={styles.soFar}><Txt role="caption" tone="soft" style={styles.soFarWords}>{'Your workout\nso far'}</Txt>{ids.slice(0, 5).map((id, i) => <Arrive key={`${i}-${id}`} rise={10}><Round id={id} small /></Arrive>)}</View>;
}
/** One answer. With `onPick` alone a tap is the whole answer; `place` shows several, in the order they were picked. */
export function Answer({ title, sub, on, place, many, onPress, testID, end }: { title: string; sub?: string; on: boolean; /** 1 for the first one picked. */ place?: number; many?: boolean; onPress: () => void; testID: string; end?: ReactNode }) {
  const styles = useStyles();
  return <Tap role={many ? 'checkbox' : 'radio'} testID={testID} chosen={on} label={[title, sub, place ? `picked ${place}` : ''].filter(Boolean).join('. ')} onPress={onPress} style={[styles.answer, on && styles.answerOn]}><View style={styles.grow}><Txt role="bodyStrong">{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>
    {end ?? (many ? <View style={[styles.mark, on && styles.markOn]}>{on ? place ? <Txt role="bodyStrong" tone="onAction" digits maxFontSizeMultiplier={1.1}>{place}</Txt> : <Icon name="check" tone="onAction" box={size.iconSmall - 2} /> : null}</View> : on ? <Icon name="check" tone="action" /> : <Icon name="chevron-right" tone="soft" box={size.iconSmall} />)}</Tap>;
}
export const Answers = ({ children, label, many }: { children: ReactNode; label: string; many?: boolean }) => <View accessibilityRole={many ? undefined : 'radiogroup'} accessibilityLabel={label} style={useStyles().answers}>{children}</View>;

/** Saying it or typing it. It shows whether it hears anything, the words as they come, and what was understood before it counts. */
export function Talk({ title, sample, like, read, onUse, onClose }: { title: string; /** What this preview pretends to hear. */ sample: string; /** What an answer could sound like. */ like: string; read: (words: string) => string[]; onUse: (words: string) => void; onClose: () => void }) {
  const styles = useStyles(), { calm } = useLook(), all = sample.split(' '), [n, setN] = useState(-3), [typing, setTyping] = useState(false), [typed, setTyped] = useState(''), words = typing ? typed : all.slice(0, Math.max(0, n)).join(' '), ended = typing || n >= all.length, got = ended && words.trim() ? read(words) : [], hears = n >= 0;
  useEffect(() => { if (typing) return undefined; const timer = setInterval(() => setN((x) => Math.min(all.length, x + 1)), calm ? 200 : 320); return () => clearInterval(timer); }, [all.length, calm, typing]);
  return <View role="dialog" aria-modal aria-label="Say or type your answer" accessibilityViewIsModal style={styles.over}><Tap testID="talk-scrim" label="Close" onPress={onClose} down={null} style={styles.scrim}><View /></Tap>
    <Arrive rise={60}><View testID="first-talk" style={[styles.sheet, lift.high]}>
      <View style={styles.sheetHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt><IconButton icon="x" label="Close" testID="talk-close" onPress={onClose} /></View>
      {typing ? <Field label="Your answer" testID="talk-words" placeholder={like} value={typed} onChangeText={setTyped} autoFocus multiline /> : <><Wave on={hears && !ended} /><View accessibilityLiveRegion="polite" style={styles.heard}><Txt role="meta" tone={hears ? 'action' : 'care'}>{ended ? 'We heard you' : hears ? 'We can hear you' : 'We don’t hear anything yet'}</Txt><Txt role="sectionTitle">{words || like}</Txt></View></>}
      {got.length ? <Arrive fast><Txt tone="soft">{`So that’s: ${got.join(', ')}.`}</Txt></Arrive> : typing && typed.trim() ? <Txt tone="soft">{`We can’t match that to an answer yet. ${like}.`}</Txt> : null}
      <Buttons>{typing ? null : <Button fill kind="quiet" testID="talk-type" icon="pencil" label={ended ? 'Fix the words' : 'Type it'} onPress={() => { setTyped(ended ? words : ''); setTyping(true); }} />}<Button fill testID="talk-use" label="Use it" disabled={!got.length} onPress={() => onUse(words)} /></Buttons>
      <Txt role="caption" tone="soft">Sample words. Nothing is recorded here.</Txt>
    </View></Arrive></View>;
}

const useStyles = makeStyles(({ c, short }) => ({
  grow: { flex: 1, minWidth: 0 }, page: { flex: 1, backgroundColor: c.page }, room: { paddingBottom: space.s32 }, rise: { height: k.curve, marginTop: -k.curve }, body: { paddingHorizontal: size.gutter, paddingTop: space.s4, gap: space.s16 }, words: { gap: space.s4 },
  says: { position: 'absolute', left: size.gutter, bottom: k.curve + space.s8, maxWidth: '46%' as const },
  band: { paddingTop: SAFE.top + sizes.glass.height + space.s12, paddingHorizontal: size.gutter, paddingBottom: k.curve + space.s16, gap: space.s8 }, bandRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, bandWords: { flex: 1, minWidth: 0, gap: space.s4 }, bandPic: { backgroundColor: c.panel, borderRadius: k.round }, bodyPlain: { paddingTop: space.s8 },
  topPast: { backgroundColor: c.page }, top: { position: 'absolute', zIndex: 2, left: 0, right: 0, top: 0, paddingHorizontal: space.s12, paddingTop: SAFE.top - space.s4, paddingBottom: space.s4, flexDirection: 'row', alignItems: 'center', gap: space.s16 }, side: { width: sizes.glass.width, height: sizes.glass.height }, rail: { flex: 1, ...sizes.rail, backgroundColor: c.panel, overflow: 'hidden' }, railPast: { backgroundColor: c.quietDown }, railOn: { height: '100%', backgroundColor: c.action, borderRadius: sizes.rail.borderRadius },
  foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, paddingBottom: SAFE.bottom + (short ? 0 : space.s4), gap: space.s8, backgroundColor: c.page }, soFar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, soFarWords: { ...sizes.soFar },
  answers: { marginHorizontal: -space.s12, gap: space.s2 }, answer: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s12, paddingVertical: space.s8, ...sizes.cell, ...sizes.lit }, answerOn: { backgroundColor: c.chosen }, mark: { ...sizes.pickMark, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }, markOn: { backgroundColor: c.action, borderColor: c.action },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end', zIndex: 3 }, scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.scrim }, sheet: { backgroundColor: c.panel, ...sizes.sheet, paddingHorizontal: size.gutter, paddingTop: space.s16, paddingBottom: SAFE.bottom + space.s8, gap: space.s16 }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, heard: { gap: space.s4 },
}));
