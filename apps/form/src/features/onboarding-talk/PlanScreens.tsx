// What the sentence turns into: everything read back, a first plan for each place with the words behind each choice, and
// keeping it. Nothing here starts a workout, and a health condition waits for a doctor or nurse.
import { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { SignInButtons } from './Account';
import { limitSwaps } from './Insight';
import { Icon } from '../shared/icons';
import { DAY_KEYS, DAY_SHORT, GOOD_FOR, LIMITS, PLACES, checkFirst, firstPlan, list, saidFor, sore, swapsFor, yours, type Answers, type DayKey, type Limit, type Move, type Place } from './model';
import { Answer, Btn, Fade, T, Tile, focusRing, useTalk } from './parts';
import { Mark, Sentence, Spoken } from './Sentence';
import { forPlace, keptPrivate, sentence, type Provider, type Slot, type Told } from './told';
import { talkLayout as L, talkMotion as M, talkSpace as sp, talkStroke, topicColor } from './tokens';

const DAY_NAME = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' } as const;

function Page({ children, footer, testID, scroller }: { children: ReactNode; footer?: ReactNode; testID: string; scroller?: Ref<ScrollView> }) {
  const { c, bottom } = useTalk();
  return (
    <>
      <ScrollView ref={scroller} style={s.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false} testID={testID}>{children}</ScrollView>
      {footer ? <View style={[s.footer, { backgroundColor: c.table, paddingBottom: bottom + sp.sm }]}><Fade />{footer}</View> : null}
    </>
  );
}

export function setsLine(move: Move): string {
  const same = move.sets.every((n) => n === move.sets[0]);
  return `${move.sets.length} sets · ${same ? move.sets[0] : move.sets.join(', then ')} ${move.unit}`;
}

/* ---------------- what you told us ---------------- */

export function RecapScreen({ told, onWord, onPlan, wordRef }: { told: Told; wordRef?: (slot: Slot, view: View | null) => void; onWord: (slot: Slot) => void; onPlan: () => void }) {
  const { c } = useTalk();
  const segments = useMemo(() => sentence(told, null), [told]);
  const hidden = keptPrivate(told);
  return (
    <Page testID="talk-recap" footer={<Btn label="Yes, make my plan" onPress={onPlan} testID="talk-make-plan" />}>
      <Spoken text="Is this right?" header />
      <T color={c.soft}>Tap any marked words to change them.</T>
      <Sentence segments={segments} active={null} onWord={onWord} wordRef={wordRef} landing={[]} role="title" />
      {hidden.length ? <T role="small" color={c.soft} testID="talk-kept-private">{`You kept ${list(hidden)} to yourself. That’s fine, and you can add it at any time.`}</T> : null}
    </Page>
  );
}

/* ---------------- the first plan ---------------- */

/** Tells the page where each of the person's words sits in the plan, so the words can travel there. */
export type MarkRef = (key: string, slot: Slot, text: string, view: View | null) => void;
export function PlanScreen({ told, today, place, onPlace, onWord, onOn, onSwap, onCleared, markRef }: { today?: DayKey;
  told: Told; place: Place; onPlace: (p: Place) => void; onSwap: (move: Move) => void; onCleared: () => void; markRef?: MarkRef; onWord: (slot: Slot) => void; onOn: () => void;
}) {
  const { c, reduceMotion } = useTalk();
  const answers = useMemo(() => forPlace(told, place), [told, place]), plan = useMemo(() => firstPlan(answers), [answers]);
  const [open, setOpen] = useState<string | null>(null);
  const { moves } = plan, chosen = moves.find((m) => m.pattern === open)?.id;
  const page = useRef<ScrollView>(null), tops = useRef<Record<string, number>>({});
  // An opened movement comes to the top, once the row that closed has let go of its space.
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => page.current?.scrollTo({ y: Math.max(0, (tops.current.list ?? 0) + (tops.current[open] ?? 0) - sp.sm), animated: !reduceMotion }), 60);
    return () => clearTimeout(t);
    // Also after a swap, so the new movement is what you see.
  }, [open, chosen, reduceMotion]);
  const name = told.name.trim(), waiting = checkFirst(answers);
  if (plan.onHold) {
    return (
      <Page testID="talk-plan" footer={<Btn label="Next" onPress={onOn} testID="talk-plan-on" />}>
        <Spoken text="Let’s hold your workout for now." header />
        <T>{`You told us something is new, severe or getting worse, so we haven’t given you movements that load ${sore(answers.care.areas)}.`}</T>
        <T>Once a clinician has had a look, come back and tell us. Everything else you said is still here.</T>
        <Btn kind="second" label="Change what I said" onPress={() => onWord('care')} testID="talk-plan-care" />
      </Page>
    );
  }
  return (
    <Page testID="talk-plan" scroller={page} footer={<Btn label="Use this plan" onPress={onOn} testID="talk-plan-on" />}>
      <View style={s.tight}>
        <T role="strong" color={c.action}>{name ? `${name}, this is your first plan` : 'Your first plan'}</T>
        <Spoken text={plan.title} role="hero" header />
        <T>{plan.reason}</T>
      </View>
      {waiting ? (
        <Tile careful testID="talk-plan-wait">
          <T role="strong" color={c.carefulInk}>Check with your doctor first</T>
          <T color={c.carefulInk}>{`Because of ${yours(answers.care.condition ?? '')}, please show your doctor or nurse this plan before you start. It will be here when they agree.`}</T>
          <Btn kind="second" label="They have already agreed" onPress={onCleared} testID="talk-cleared" />
        </Tile>
      ) : null}
      {told.places.length > 1 ? (
        <View style={s.places} accessibilityRole="radiogroup" accessibilityLabel="Which place" testID="talk-plan-places">{PLACES.filter((o) => told.places.includes(o.id)).map((o, i) => <Answer key={o.id} index={i} label={o.say} on={place === o.id} testID={`talk-plan-at-${o.id}`} onPress={() => { setOpen(null); onPlace(o.id); }} />)}</View>
      ) : null}
      <AroundYou answers={answers} onWord={onWord} />
      <View style={s.tight}>
        <T role="title" accessibilityRole="header">{moves.length === 1 ? 'One movement for now' : `${moves.length} movements, in this order`}</T>
        <T role="small" color={c.soft}>{`Starts with a ${plan.warmup}-minute warm-up. Rest about ${plan.restSeconds} seconds between sets.${moves.some((m) => m.weighted) ? ' Your first workouts find the right weights, so there’s nothing to work out now.' : ''}`}</T>
      </View>
      <View style={s.moves} onLayout={(e) => { tops.current.list = e.nativeEvent.layout.y; }}>
        {moves.map((move, i) => (
          <View key={move.pattern} onLayout={(e) => { tops.current[move.pattern] = e.nativeEvent.layout.y; }}>
            <MoveRow move={move} index={i} answers={answers} open={open === move.pattern} markRef={markRef} onWord={onWord} onToggle={() => setOpen(open === move.pattern ? null : move.pattern)} onSwap={onSwap} />
          </View>
        ))}
      </View>
      {plan.leftOut.length ? <Tile careful title="On hold for now"><T color={c.carefulInk}>{`${upper(list(plan.leftOut.map((l) => l.name.toLowerCase())))}. ${plan.leftOut[0].why}`}</T></Tile> : null}
      <Week answers={answers} today={today} />
    </Page>
  );
}

/** What is different because of movements that are hard: what would have been here, and what is here instead. */
const NEVER: Readonly<Partial<Record<Limit, string>>> = { kneel: 'Nothing here needs kneeling.', floor: 'Nothing here is on the floor.', lie: 'Nothing here is done lying down.', overhead: 'Nothing here goes overhead.', grip: 'Nothing here needs a strong grip.', bend: 'Nothing here bends you to the floor.', balance: 'Nothing here leaves you without a hand on something.', stand: 'The long standing parts are done seated.', doctor: 'No weights until you’ve shown your doctor this plan.' };
function AroundYou({ answers, onWord }: { answers: Answers; onWord: (slot: Slot) => void }) {
  const { c } = useTalk();
  const ids = LIMITS.map((o) => o.id).filter((id) => answers.limits?.[id]);
  if (!ids.length) return null;
  const swaps = limitSwaps(answers);
  return (
    <Tile title="Changed because of what you told us" testID="talk-plan-limits">
      {swaps.map((x) => <T key={x.to}><T color={c.soft}>{`Instead of ${lower(x.from)}: `}</T><T role="strong">{lower(x.to)}</T></T>)}
      <T>{ids.map((id) => NEVER[id]).join(' ')}</T>
      <Btn kind="quiet" label="Change what I said" onPress={() => onWord('limits')} testID="talk-plan-limits-change" style={s.start} />
    </Tile>
  );
}

const STAGES = ['First workout', 'Same movements', 'One step up', 'Repeat and refine', 'Steady practice', 'Easy version', 'Easy version'] as const;
function Week({ answers, today = 'mon' }: { answers: Answers; today?: DayKey }) {
  const { c } = useTalk();
  // From today, so the first workout is the next one that really comes.
  const from = DAY_KEYS.indexOf(today), week = [...DAY_KEYS.slice(from), ...DAY_KEYS.slice(0, from)], days = week.filter((d) => answers.days.includes(d));
  if (!days.length) return null;
  return (
    <Tile title="Your first week" testID="talk-upcoming">
      {week.map((d) => { const i = days.indexOf(d); return <View key={d} style={s.weekRow} accessible accessibilityLabel={`${DAY_NAME[d]}: ${i < 0 ? 'rest' : STAGES[i]}`}><View style={[s.weekDay, { backgroundColor: i < 0 ? c.table : topicColor.days }]}><T role="smallStrong">{DAY_SHORT[d]}</T></View><T color={i < 0 ? c.soft : c.ink} style={s.fill}>{i < 0 ? 'Rest' : STAGES[i]}</T></View>; })}
    </Tile>
  );
}

/** Comes up a little and settles, in reading order. */
function Bob({ index, children, style }: { index: number; children: ReactNode; style?: object }) {
  const { reduceMotion } = useTalk();
  const drop = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { drop.value = reduceMotion ? 1 : withDelay(80 + index * 60, withSpring(1, M.land)); }, [drop, index, reduceMotion]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - drop.value) * M.drop }] }));
  return <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>;
}

function MoveRow({ move, index, open, onToggle, onSwap, onWord, answers, markRef }: {
  markRef?: MarkRef; move: Move; index: number; open: boolean; onToggle: () => void; onSwap: (move: Move) => void; onWord: (slot: Slot) => void; answers: Answers;
}) {
  const { c } = useTalk();
  // Swap goes round every version that suits you, one at a time.
  const all = swapsFor(move.pattern, answers);
  const other = all.length > 1 ? all[(all.findIndex((m) => m.id === move.id) + 1) % all.length] : undefined;
  const said = saidFor(move, answers);
  return (
    <Bob index={index}>
      <View style={[s.move, { borderColor: open ? c.ink : c.line, backgroundColor: c.paper }]} testID={`talk-move-${move.pattern}`}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={`${move.name}. ${setsLine(move)}. ${move.weighted ? move.load : 'Bodyweight'}`} accessibilityHint={open ? 'Closes the details' : 'Shows how to do it, every set and the reason'}
          onPress={onToggle} testID={`talk-move-${move.pattern}-open`} style={(state) => [s.moveHead, state.pressed && { backgroundColor: c.tableDeep }, (state as { focused?: boolean }).focused && focusRing(c)]}>
          <View style={[s.dot, { backgroundColor: topicColor.goal }]}><T role="smallStrong" allowFontScaling={false} style={s.num}>{String(index + 1)}</T></View>
          <View style={s.moveText}>
            <T role="strong">{move.name}</T>
            <T role="small" color={c.soft}>{setsLine(move)}</T>
            {said ? <View style={s.because}><T role="small" color={c.soft}>you said</T><View ref={(v) => markRef?.(move.pattern, said.slot, said.text, v)} collapsable={false} style={s.shrink}><Mark slot={said.slot} text={said.text} /></View></View> : <T role="small" color={c.soft}>{GOOD_FOR[move.pattern]}</T>}
          </View>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={sp.xl + 2} color={c.action} />
        </Pressable>
        {open ? (
          <View style={s.detail}>
            <View style={s.cues}>{move.cues.map((cue) => <View key={cue} style={s.cue}><Icon name="check" size={sp.xl} color={c.action} /><T style={s.fill}>{cue}</T></View>)}</View>
            <View style={s.sets} accessible accessibilityLabel={move.sets.map((n, i) => `Set ${i + 1}, ${n} ${move.unit}`).join('. ')}>
              {move.sets.map((n, i) => <View key={i} style={[s.set, { backgroundColor: c.tableDeep }]}><T role="small" color={c.soft}>{`Set ${i + 1}`}</T><T role="strong">{`${n} ${move.unit}`}</T></View>)}
            </View>
            <T>{move.weighted ? `Start with ${move.load}. Your first workouts find the right weight.` : move.load === 'Bodyweight' ? 'Bodyweight only.' : `Use ${move.load}.`}</T>
            <View style={s.tight}><T role="strong">Why this one</T><T>{move.why}</T></View>
            <View style={s.pair}>
              {other ? <Btn kind="second" icon="repeat" label={`Swap for ${lower(other.name)}`} onPress={() => onSwap(other)} testID={`talk-swap-${move.pattern}`} /> : null}
              {move.because[0] ? <Btn kind="quiet" label="Change what I said" onPress={() => onWord(move.because[0])} testID={`talk-because-${move.pattern}`} /> : null}
            </View>
          </View>
        ) : null}
      </View>
    </Bob>
  );
}
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/* ---------------- keep it ---------------- */

export function SaveScreen({ told, onPick, onOn }: { told: Told; onPick: (p: Provider) => void; onOn: () => void }) {
  const name = told.name.trim();
  return (
    <Page testID="talk-save" footer={<Btn kind="second" label="Not now" onPress={onOn} testID="talk-not-now" />}>
      <Spoken text={name ? `Shall we save your plan, ${name}?` : 'Shall we save your plan?'} header />
      <T>Saving creates your account, so your plan and history are kept. Until then, your answers stay on this phone.</T>
      <SignInButtons onPick={onPick} />
    </Page>
  );
}

/** For someone who has been here before. */
export function SignInScreen({ onNew }: { onNew: () => void }) {
  const { c } = useTalk();
  const [note, setNote] = useState('');
  return (
    <Page testID="talk-signin" footer={<Btn kind="quiet" label="I’m new here" onPress={onNew} testID="talk-signin-new" />}>
      <Spoken text="Welcome back." header />
      <T>Continue the way you signed up, and your plan and history will be as you left them.</T>
      <SignInButtons onPick={() => setNote('Their own screen would open here. This preview signs nobody in.')} />
      {note ? <T role="strong" color={c.action} accessibilityLiveRegion="polite" testID="talk-signin-note">{note}</T> : null}
    </Page>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  start: { alignSelf: 'flex-start', marginLeft: -sp.lg },
  tight: { gap: sp.xs },
  page: { flexGrow: 1, paddingHorizontal: L.gutter, paddingTop: sp.lg, paddingBottom: sp.xxl, gap: sp.lg },
  footer: { paddingHorizontal: L.gutter, paddingTop: sp.sm },
  places: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.sm + 2 },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: sp.md },
  weekDay: { minWidth: L.target + sp.xs, borderRadius: L.radius.word, paddingVertical: sp.xs, paddingHorizontal: sp.sm, alignItems: 'center' },
  moves: { gap: sp.sm + 2 },
  move: { borderRadius: L.radius.tile, borderWidth: talkStroke.strong, overflow: 'hidden' },
  moveHead: { flexDirection: 'row', alignItems: 'center', gap: sp.md, padding: sp.md },
  dot: { width: L.dot, height: L.dot, borderRadius: L.dot / 2, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  num: L.num,
  moveText: { flex: 1, minWidth: 0, gap: sp.xs / 2 },
  because: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp.sm, rowGap: sp.xs / 2 },
  detail: { paddingHorizontal: sp.lg, paddingBottom: sp.lg, gap: sp.md },
  cues: { gap: sp.sm },
  cue: { flexDirection: 'row', alignItems: 'flex-start', gap: sp.md },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.sm + 2 },
  set: { borderRadius: L.radius.word + sp.xs, paddingHorizontal: sp.md, paddingVertical: sp.sm },
  pair: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp.sm },
});
