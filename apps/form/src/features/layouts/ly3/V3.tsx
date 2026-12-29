// 3. One page in four folds: front, side, what helps, look again. The part you are in grows and the others fold to a single
// line that keeps your answer, so the whole flow is always in sight and nothing is a step away. New here: the last fold
// writes a note to take along, for a doctor, a physical therapist or a class.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useLater, usePath, useSmall } from './flow';
import { CARE, changeLine, checkOf, compare, describe, describeMove, figureSide, focusIn, FOCUS_NAME, HURTS, minutes, mirrored, MOVES, note, optionOf, picksIn, PLACES, postureOf, TODAY_SHORT, UNSURE, weekOf, WEEKS, type CheckId, type FocusId } from './model';
import { Person } from './person/Person';
import type { LookId } from './person/looks';
import type { MoveId } from './person/poses';
import { VIEW, type Camera } from './person/props';
import { Arrive, canCopy, Care, Choice, Link, Main, Page, s, T, Tint, TONES, Undo, useRoom, type Tone } from './ui';
import { cameraFor } from './V1';

type Fold = 'front' | 'side' | 'help' | 'later';
const FIRST: Record<string, Fold> = { check: 'front', noticed: 'side', why: 'help', small: 'help', doing: 'help', saved: 'later', again: 'later' };
const SHEET: Record<Fold, { name: string; title: string; tone: Tone; look: LookId }> = {
  front: { name: 'From the front', title: 'From the front', tone: TONES.paper, look: 'paper' }, side: { name: 'From the side', title: 'From the side', tone: { ...TONES.mist, bg: '#f1f5f5', fill: '#ffffff' }, look: 'white' },
  help: { name: 'What helps', title: 'What helps', tone: TONES.mist, look: 'mist' }, later: { name: 'Look again', title: 'Look again', tone: TONES.sage, look: 'sage' },
};
const FOLDS: readonly Fold[] = ['front', 'side', 'help', 'later'], FRONT: readonly CheckId[] = ['shoulders', 'weight', 'knees'], LAP = 28;
const SEEN: Record<CheckId, Record<string, string>> = { shoulders: { left: 'left shoulder', right: 'right shoulder' }, weight: { left: 'left foot', right: 'right foot' }, knees: { left: 'left knee', right: 'right knee' }, head: {} };
const NEAR: Record<CheckId, Camera> = { shoulders: { yaw: 0, y: 0.92, tall: 2.06 }, weight: { yaw: 0, y: 0.92, tall: 2.06 }, knees: { yaw: 0, y: 0.92, tall: 2.06 }, head: { yaw: Math.PI / 2, y: 0.92, tall: 2.06, x: 0.03 } };
/** The person stands left of the words, in shares of the page. */
const BESIDE = -0.275;

export function V3() {
  const { s: state, act, from, still, top, bottom, short, big, h } = useRoom(), path = usePath<Fold>(FIRST[from]), { step: open, go } = path;
  const [ask, setAsk] = useState<CheckId>('shoulders'), [part, setPart] = useState<'why' | 'list' | 'doing'>(from === 'small' ? 'list' : from === 'doing' ? 'doing' : 'why'), [pick, setPick] = useState<MoveId | null>(null), [plays, setPlays] = useState(0), [care, setCare] = useState(false), [paper, setPaper] = useState(false), [copied, setCopied] = useState(false);
  const small = useSmall(state, act, () => { setPart('why'); go('later'); }), focus = focusIn(state), picks = picksIn(state), week = weekOf(state.weeks), lead = Math.max(0, top - 6), line = big ? 76 : short ? 56 : 64, tall = h - lead - line * 3 - bottom, later = !!state.before && !!optionOf('head', state.answers);
  const { later: soon, stop } = useLater(still);
  const turn = (f: Fold) => { stop(); setCare(false); setPaper(false); setPick(null); go(f); };
  const front = FRONT.flatMap((id) => { const o = optionOf(id, state.answers); return o && !o.even ? [SEEN[id][o.id]] : []; }), any = FRONT.some((id) => state.answers[id]);
  const kept: Record<Fold, string> = {
    front: front.length ? front.length === 1 ? front[0].replace(/^./, (x) => x.toUpperCase()) : `${front.length === 2 ? 'Two' : 'Three'} things noticed` : any ? 'Nothing stood out' : 'Shoulders, feet, knees', side: optionOf('head', state.answers)?.label ?? (state.answers.head ? 'You couldn’t tell' : 'Your head'),
    help: any || state.answers.head ? focus.title : 'Three small exercises', later: state.place || state.done.length ? week.day : 'In a few weeks',
  };
  const answer = (id: CheckId, value: string) => { act({ type: 'answer', id, value }); const next = FRONT[FRONT.indexOf(id) + 1]; soon(() => { if (id === 'head') turn(state.before ? 'later' : 'help'); else if (next) setAsk(next); else turn('side'); }); };

  /** One question beside the person who stands the way you say. */
  const question = (id: CheckId, look: LookId) => { const c = checkOf(id), then = state.before && optionOf(id, state.before.answers), p = postureOf(state.answers, id === 'head' ? 'head' : undefined); return (
    <View style={[s.fill, v.split]}>
      {big ? null : <View style={v.figure}><Person scene={{ posture: id === 'head' ? p : { ...mirrored(p), bend: id === 'knees' ? 0.8 : p.bend } }} camera={{ ...NEAR[id], x: BESIDE + (NEAR[id].x ?? 0) }} look={look} guide={id === 'head' ? 'stack' : id === 'weight' ? 'none' : 'level'} label={describe(state.answers)} still={still} style={s.over} /></View>}
      <Page style={[v.ask, big && v.askBig]}><Arrive on={id} from="right" style={v.gap}>
        <T as="strong">{c.ask}</T><T soft>{c.how}</T>
        {c.options.map((o) => <Choice key={o.id} testID={`v3-${id}-${o.id}`} label={o.label} chosen={state.answers[id] === o.id} onPress={() => answer(id, o.id)} />)}
        <Link testID={`v3-${id}-unsure`} label="I can’t tell" onPress={() => answer(id, UNSURE)} style={v.middle} />
        {then ? <T as="note" soft>Last time: {then.label.toLowerCase()}</T> : null}
      </Arrive></Page>
    </View>); };

  const doing = part === 'doing' ? small.move ?? picks[0] : null, showing = doing ?? (part === 'list' ? pick : null), title = open === 'help' ? doing ? MOVES[doing].name : part === 'list' ? 'Three small ones' : focus.title : open === 'later' ? later ? 'Then and now' : state.place === 'snack' ? 'Done for today' : 'Look again' : SHEET[open].title;
  const inside: Record<Fold, () => ReactNode> = {
    front: () => <>{question(ask, 'paper')}<View style={v.trail}>{FRONT.map((id) => ask === id ? <View key={id} style={s.link}><T as="label">{checkOf(id).name}</T></View> : <Link key={id} testID={`v3-ask-${id}`} label={checkOf(id).name} onPress={() => { stop(); setAsk(id); }} />)}</View></>,
    side: () => question('head', 'white'),
    help: () => <>
      <View style={[s.fill, v.split]}>
        {big ? null : <View style={v.figure}><Person scene={showing ? { move: showing, side: figureSide(focus), at: doing ? 0 : 1 } : { posture: { marks: focus.marks, markSide: focus.side ? figureSide(focus) : null } }} camera={showing ? { ...cameraFor(showing), x: BESIDE } : { yaw: Math.PI + 0.5, y: 0.92, tall: 2.06, x: BESIDE }} look="mist" play={doing ? small.play : plays} label={showing ? describeMove(showing) : describe(state.answers)} still={still} style={s.over} /></View>}
        <Page style={[v.ask, big && v.askBig]}><Arrive on={`${part}${focus.id}${doing}${care}`} from="right" style={v.gap}>
          {care ? <><Care /><Link testID="v3-care-close" label="Close" onPress={() => setCare(false)} /></> : doing ? <><Undo at="sore" /><T as="strong">{MOVES[doing].dose}</T><T>{MOVES[doing].cue}</T><T soft>{MOVES[doing].feel}</T><Link testID="v3-show" label="Show again" onPress={small.show} /></>
            : part === 'list' ? <>{picks.map((m) => <Pressable key={m} testID={`v3-move-${m}`} accessibilityRole="button" accessibilityState={{ expanded: pick === m }} onPress={() => { setPick(pick === m ? null : m); setPlays((n) => n + 1); }} style={v.move}><T as="strong" color={pick === m ? TONES.mist.link : undefined}>{MOVES[m].name}</T>{pick === m ? <T>{MOVES[m].cue}</T> : <T as="note" soft>{MOVES[m].short}</T>}</Pressable>)}{pick ? <Link testID="v3-swap" label="Swap this one" onPress={() => { act({ type: 'swap', move: pick }); setPick(null); }} /> : null}<Undo at={[...picks]} style={v.stacked} /></>
            : <><T>{focus.why}</T><Undo at="focus" style={v.stacked} />{short ? null : (['hip', 'back', 'feet'] as FocusId[]).filter((f) => f !== focus.id).map((f) => <Link key={f} testID={`v3-focus-${f}`} label={FOCUS_NAME[f]} onPress={() => act({ type: 'focus', id: f })} />)}</>}
        </Arrive></Page>
      </View>
      {care ? null : <View style={v.foot}>{doing ? <><Main testID="v3-done" label="Done" onPress={small.done} /><View style={s.links}><Link testID="v3-skip" label="Skip this one" onPress={small.skip} /><Link testID="v3-hurts" label="This hurts" onPress={small.sore} end /></View></>
        : part === 'list' ? <><Main testID="v3-start" label={`Do them now, ${minutes(picks)} minutes`} onPress={() => { act({ type: 'place', place: 'snack' }); setPick(null); setPart('doing'); }} /><View style={s.links}><Link testID="v3-why" label="Why these" onPress={() => setPart('why')} /><Link testID="v3-plan" label="Add to Thursday" onPress={() => { act({ type: 'place', place: 'warmup' }); turn('later'); }} end /></View></>
        : <><Main testID="v3-next" label="Small exercises for this" onPress={() => setPart('list')} /><Link testID="v3-care" label={CARE.title} onPress={() => setCare(true)} style={v.middle} /></>}</View>}</>,
    later: () => <>
      <Page style={v.last}><Arrive on={`${paper}${care}${later}`} style={v.gap}>
        {care ? <><Care /><Link testID="v3-care-close" label="Close" onPress={() => setCare(false)} /></> : paper ? <>{note(state).split('\n').map((x) => <T key={x}>{x}</T>)}<T as="note" soft live>{copied ? 'Copied. Paste it into a message or an email.' : 'Hand over your phone, or copy the text. Form sends it to nobody.'}</T></>
          : later ? <><View style={[v.two, short && v.twoShort]}>{[state.before!.answers, state.answers].map((a, i) => <View key={i} style={s.fill}><Person scene={{ posture: mirrored(postureOf(a)) }} camera={VIEW.front} look="sage" guide="level" label={describe(a)} still={still} style={s.fill} /><T as="strong" center>{i ? 'Today' : TODAY_SHORT}</T></View>)}</View><T>{changeLine(state)}</T>{compare(state).filter((x) => !x.same).map((x) => <T key={x.id} as="strong">{x.now}</T>)}</>
          : <><T as="read">{state.sore.length ? HURTS : state.place === 'snack' ? 'That was enough. The same four folds ask you again on' : `${PLACES[state.place ?? 'warmup'].line}. The same four folds ask you again on`}</T><T as="read" style={v.day}>{week.day}</T><View style={s.wrap}>{WEEKS.map((x) => <Choice key={x.weeks} testID={`v3-weeks-${x.weeks}`} label={`${x.weeks} weeks`} chosen={x.weeks === state.weeks} onPress={() => act({ type: 'weeks', weeks: x.weeks })} />)}</View><Undo at={['weeks', 'place']} /></>}
      </Arrive></Page>
      {care ? null : <View style={v.foot}>{paper ? <><Main testID="v3-copy" icon={copied ? 'check' : 'copy'} label={copied ? 'Copied' : 'Copy the note'} onPress={() => { if (canCopy) void navigator.clipboard?.writeText(note(state)).catch(() => undefined); setCopied(true); }} /><Link testID="v3-note-close" label="Close the note" onPress={() => setPaper(false)} style={v.middle} /></>
        : <><Main testID="v3-again" label={later ? 'Keep the same three' : 'Check again now'} onPress={() => { if (later) { act({ type: 'place', place: 'warmup' }); setPart('list'); turn('help'); } else { act({ type: 'again' }); setAsk('shoulders'); setPart('why'); turn('front'); } }} /><View style={s.links}><Link testID="v3-note-open" label="A note to take along" onPress={() => { setCopied(false); setPaper(true); }} /><Link testID="v3-care" label="See someone?" hint={CARE.title} onPress={() => setCare(true)} end /></View></>}</View>}</>,
  };

  return (
    <View style={[s.fill, { backgroundColor: TONES.paper.bg, paddingTop: lead }]} testID={`v3-${open}`}>
      {FOLDS.map((id, i) => <Sheet key={id} id={id} open={open === id} last={i === 3} first={i === 0} line={line} tall={tall} bottom={bottom} still={still} title={open === id ? title : SHEET[id].name} kept={big ? '' : kept[id]} onOpen={() => turn(id)}>{open === id ? inside[id]() : null}</Sheet>)}
    </View>);
}

/** One fold. Closed it is a line with your answer; open it takes all the room the others leave. */
function Sheet({ id, open, first, last, line, tall, bottom, still, title, kept, onOpen, children }: { id: Fold; open: boolean; first: boolean; last: boolean; line: number; tall: number; bottom: number; still: boolean; title: string; kept: string; onOpen: () => void; children: ReactNode }) {
  const at = useRef(new Animated.Value(open ? 1 : 0)).current, tone = SHEET[id].tone, under = last ? bottom : LAP;
  useEffect(() => { if (still) at.setValue(open ? 1 : 0); else Animated.timing(at, { toValue: open ? 1 : 0, duration: 320, useNativeDriver: false }).start(); }, [open, still, at]);
  return (
    <Tint tone={tone}><Animated.View style={[v.sheet, !first && v.lap, { backgroundColor: tone.bg, height: at.interpolate({ inputRange: [0, 1], outputRange: [line + under, tall + under] }) }]}>
      {open ? <View style={{ height: tall, paddingTop: first ? 4 : 14 }}><View style={v.top}><T as="title" heading>{title}</T></View>{children}</View>
        : <Pressable testID={`v3-fold-${id}`} accessibilityRole="button" accessibilityLabel={`${title}${kept ? `: ${kept}` : ''}`} accessibilityState={{ expanded: false }} onPress={onOpen} style={({ pressed }) => [v.closed, { height: line }, pressed && s.dim]}><T as="strong">{title}</T><T as="note" soft lines={1} style={s.shrink}>{kept}</T></Pressable>}
    </Animated.View></Tint>);
}

const v = StyleSheet.create({
  sheet: { overflow: 'hidden', borderTopLeftRadius: LAP, borderTopRightRadius: LAP }, lap: { marginTop: -LAP }, closed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingHorizontal: 24 }, top: { paddingHorizontal: 24, paddingBottom: 4 },
  split: { flexDirection: 'row' }, figure: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, ask: { marginLeft: '46%', paddingRight: 22, justifyContent: 'center', paddingVertical: 6 }, askBig: { marginLeft: 0, paddingLeft: 24 }, gap: { gap: 10 }, trail: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 6 }, middle: { alignSelf: 'center' }, move: { minHeight: 52, justifyContent: 'center', gap: 2 }, stacked: { flexWrap: 'wrap', gap: 0 },
  foot: { paddingHorizontal: 22, paddingBottom: 8, gap: 4 }, last: { paddingHorizontal: 24, paddingTop: 8, justifyContent: 'center' }, day: { fontFamily: 'AtkinsonNext600' }, two: { flexDirection: 'row', height: 270, marginHorizontal: -10 }, twoShort: { height: 170 },
});
