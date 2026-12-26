// What the talk turns into: your words read back, the first plan with the word behind each choice, one gentle move
// together, and keeping it. The first workout is always confirmed by name and never starts by itself.
import { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { STAND_DROP } from './Coach';
import { CoachMove } from './Moves';
import { DAY_KEYS, DAY_SHORT, GOOD_FOR, checkFirst, firstPlan, list, saidFor, sentence, slotPhrase, sore, swapsFor, yours, type Answers, type Move, type SlotId } from './model';
import { Btn, Fade, Panel, T, focusRing, useTalk } from './parts';
import { Mark, Sentence, Spoken } from './Sentence';
import { talkLayout as L, talkMotion as M, talkSpace as sp, talkStroke as stroke, talkType, topicColor } from './tokens';

const DAY_NAME = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' } as const;
const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five'] as const;

function Page({ children, footer, testID, scroller, top }: { /** Sits on the table, above the part that scrolls. */ top?: ReactNode; children: ReactNode; footer?: ReactNode; testID: string; scroller?: Ref<ScrollView> }) {
  const { c, large } = useTalk();
  const insets = useSafeAreaInsets();
  const foot = footer ? <View style={[s.footer, { backgroundColor: c.table, paddingBottom: insets.bottom + sp.md }, large && s.footerLoose]}>{large ? null : <Fade />}{footer}</View> : null;
  return (
    <>
      {top}
      <ScrollView ref={scroller} style={s.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" testID={testID}>
        {children}
        {large ? foot : null}
      </ScrollView>
      {large ? null : foot}
    </>
  );
}

export function setsLine(move: Move): string {
  const same = move.sets.every((n) => n === move.sets[0]);
  return `${move.sets.length} sets · ${same ? move.sets[0] : move.sets.join(', then ')} ${move.unit}`;
}

/* ---------------- what I heard ---------------- */

export function RecapScreen({ answers, onWord, onPlan, setAnswers, wordRef }: { wordRef?: (slot: SlotId, view: View | null) => void; answers: Answers; onWord: (slot: SlotId) => void; onPlan: () => void; setAnswers: (a: Answers) => void }) {
  const { c, forced, scale } = useTalk();
  const segments = useMemo(() => sentence(answers, null), [answers]);
  const [naming, setNaming] = useState(false);
  return (
    <Page testID="talk-recap" footer={<Btn label="That’s right. Make my plan" onPress={onPlan} testID="talk-make-plan" />}>
      <Spoken text="Here is what I heard." header />
      <Sentence segments={segments} active={null} onWord={onWord} wordRef={wordRef} landing={[]} role="title" />
      <T role="small" color={c.soft}>Tap any marked words to change them.</T>
      {naming || answers.name ? (
        <View style={s.nameRow}>
          <T role="strong">And I’m</T>
          <TextInput testID="talk-name" value={answers.name} onChangeText={(name) => setAnswers({ ...answers, name })} placeholder="your first name" placeholderTextColor={c.soft} maxLength={40}
            accessibilityLabel="What should I call you? Optional" autoFocus={naming && !answers.name} allowFontScaling={!forced}
            style={[s.name, { color: c.ink, borderColor: c.chipLine, backgroundColor: c.paper, fontFamily: talkType.strong.fontFamily, fontSize: talkType.strong.fontSize * Math.min(scale, 1.5) }]} />
        </View>
      ) : <Btn kind="quiet" icon="plus" label="Add my name (optional)" onPress={() => setNaming(true)} testID="talk-add-name" style={s.start} />}
    </Page>
  );
}

/* ---------------- the first plan ---------------- */

/** Tells the talk where each of the person's words sits in the plan, so the words can travel there. */
export type MarkRef = (key: string, slot: SlotId, text: string, view: View | null) => void;
export function PlanScreen({ answers, onWord, onOn, onSwap, width, markRef, small }: { small: boolean; onSwap: (move: Move) => void; markRef?: MarkRef; answers: Answers; onWord: (slot: SlotId) => void; onOn: () => void; width: number }) {
  const { c, reduceMotion } = useTalk();
  const plan = useMemo(() => firstPlan(answers), [answers]);
  const [open, setOpen] = useState<string | null>(null);
  const { moves } = plan;
  const chosen = moves.find((m) => m.pattern === open)?.id;
  const page = useRef<ScrollView>(null);
  const tops = useRef<Record<string, number>>({});
  // An opened movement comes up under the picture, once the row that closed has let go of its space.
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => page.current?.scrollTo({ y: Math.max(0, (tops.current.list ?? 0) + (tops.current[open] ?? 0) - sp.sm), animated: !reduceMotion }), 60);
    return () => clearTimeout(t);
    // Also after a swap, so the new movement is what you see.
  }, [open, chosen, reduceMotion]);
  const name = answers.name.trim();
  if (plan.onHold) {
    return (
      <Page testID="talk-plan" footer={<Btn label="Carry on" onPress={onOn} testID="talk-plan-on" />}>
        <Spoken text="Let’s hold your workout for now." header />
        <T>{`You told me something is new, severe or getting worse, so I haven’t given you movements that load ${sore(answers.care.areas)}.`}</T>
        <T>Once a clinician has had a look, come back and tell me. Everything else you said is still here.</T>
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
      {small ? null : <Sessions answers={answers} markRef={markRef} />}
      <View style={s.tight}>
        <T role="title" accessibilityRole="header">{moves.length === 1 ? 'One movement for now' : `${moves.length} movements, in this order`}</T>
        <T role="small" color={c.soft}>{`Starts with a ${plan.warmup}-minute warm-up. Rest about ${plan.restSeconds} seconds between sets.`}</T>
      </View>
      <View style={s.moves} onLayout={(e) => { tops.current.list = e.nativeEvent.layout.y; }}>
        {moves.map((move, i) => (
          <View key={move.pattern} onLayout={(e) => { tops.current[move.pattern] = e.nativeEvent.layout.y; }}><MoveRow move={move} index={i} answers={answers} open={open === move.pattern} markRef={markRef} width={width} onWord={onWord}
            onToggle={() => setOpen(open === move.pattern ? null : move.pattern)} onSwap={onSwap} /></View>
        ))}
      </View>
      {small ? <Sessions answers={answers} markRef={markRef} /> : null}
      {plan.leftOut.length ? (
        <View style={[s.left, { backgroundColor: c.carefulFill }]}>
          <T role="strong" color={c.carefulInk}>On hold for now</T>
          <T color={c.carefulInk}>{`${upper(list(plan.leftOut.map((l) => l.name.toLowerCase())))}. ${plan.leftOut[0].why}`}</T>
        </View>
      ) : null}
    </Page>
  );
}

const STAGES = ['First workout', 'Same movements', 'One step up', 'Repeat and refine', 'Steady practice', 'Easy version', 'Easy version'] as const;
function Sessions({ answers, markRef }: { answers: Answers; markRef?: MarkRef }) {
  const { c } = useTalk();
  const days = DAY_KEYS.filter((d) => answers.days.includes(d));
  if (!days.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.sessions} contentContainerStyle={s.sessionsRow} testID="talk-upcoming" accessibilityLabel="Coming up">
      {days.map((d, i) => (
        <Bob key={d} index={i}>
          <View ref={i === 0 ? (v) => markRef?.('sessions', 'days', slotPhrase('days', answers) ?? '', v) : undefined} collapsable={false} style={[s.session, { backgroundColor: i === 0 ? topicColor.days : c.tableDeep }]} accessible accessibilityLabel={`${DAY_NAME[d]}: ${STAGES[i]}`}>
            <T role="title">{DAY_SHORT[d]}</T>
            <T role="small">{STAGES[i]}</T>
          </View>
        </Bob>
      ))}
    </ScrollView>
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

function MoveRow({ move, index, open, onToggle, onSwap, onWord, answers, width, markRef }: {
  markRef?: MarkRef; move: Move; index: number; open: boolean; onToggle: () => void; onSwap: (move: Move) => void; onWord: (slot: SlotId) => void; answers: Answers; width: number;
}) {
  const { c, reduceMotion, large } = useTalk();
  // Swap goes round every version that suits you, one at a time.
  const all = swapsFor(move.pattern, answers);
  const others = all.length > 1 ? [all[(all.findIndex((m) => m.id === move.id) + 1) % all.length]] : [];
  const said = saidFor(move, answers);
  const grow = useSharedValue(open ? 1 : 0);
  useEffect(() => { grow.value = reduceMotion ? (open ? 1 : 0) : withSpring(open ? 1 : 0, M.land); }, [open, grow, reduceMotion]);
  const figure = useAnimatedStyle(() => ({ transform: [{ scale: 0.72 + grow.value * 0.28 }] }));
  const big = Math.min(width - L.gutter * 4, 250);
  const prop = heldBy(answers);
  return (
    <Bob index={index}>
      <View style={[s.move, open && { backgroundColor: c.paper }]} testID={`talk-move-${move.pattern}`}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={`${move.name}. ${setsLine(move)}. ${move.weighted ? move.load : 'Bodyweight'}`} accessibilityHint={open ? 'Closes the details' : 'Shows how to do it, every set and the reason'}
          onPress={onToggle} testID={`talk-move-${move.pattern}-open`} style={(state) => [s.moveHead, large && s.moveHeadLarge, state.pressed && { backgroundColor: c.tableDeep }, (state as { focused?: boolean }).focused && focusRing(c)]}>
          <View style={[s.thumb, { backgroundColor: c.tableDeep }]}><CoachMove clip={move.clip} size={76} playing={false} reduceMotion={false} weighted={move.weighted} prop={prop} /></View>
          <View style={s.moveText}>
            <T role="strong">{move.name}</T>
            <T role="small" color={c.soft}>{setsLine(move)}</T>
            {said ? <View style={s.because}><T role="small" color={c.soft}>you said</T><View ref={(v) => markRef?.(move.pattern, said.slot, said.text, v)} collapsable={false} style={s.markBox}><Mark slot={said.slot} text={said.text} /></View></View> : <T role="small" color={c.soft}>{GOOD_FOR[move.pattern]}</T>}
          </View>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={sp.xl + 2} color={c.action} />
        </Pressable>
        {open ? (
          <View style={s.detail}>
            <Reanimated.View style={[s.figure, figure]}><CoachMove clip={move.clip} size={big} playing reduceMotion={reduceMotion} weighted={move.weighted} prop={prop} /></Reanimated.View>
            <T role="small" color={c.soft} center>Side view only, for now.</T>
            <View style={s.cues}>
              {move.cues.map((cue, i) => <View key={cue} style={s.cue}><View style={[s.cueDot, { backgroundColor: topicColor.experience }]}><T role="smallStrong" allowFontScaling={false}>{String(i + 1)}</T></View><T style={s.fill}>{cue}</T></View>)}
            </View>
            <View style={s.sets} accessible accessibilityLabel={move.sets.map((n, i) => `Set ${i + 1}, ${n} ${move.unit}`).join('. ')}>
              {move.sets.map((n, i) => (
                <Bob key={i} index={i + 1}><View style={[s.set, { backgroundColor: c.tableDeep }]}><T role="title">{String(n)}</T><T role="small">{i === 0 ? `${move.unit}, set 1` : `set ${i + 1}`}</T></View></Bob>
              ))}
              <T role="small" style={s.load}>{move.weighted ? `Use ${move.load}.` : move.load === 'Bodyweight' ? 'Bodyweight only.' : `Use ${move.load}.`}</T>
            </View>
            <View style={s.tight}><T role="strong">Why this one</T><T>{move.why}</T></View>
            <View style={s.pair}>
              {others[0] ? <Btn kind="second" icon="repeat" label={`Swap for ${lower(others[0].name)}`} onPress={() => onSwap(others[0])} testID={`talk-swap-${move.pattern}`} /> : null}
              {move.because[0] ? <Btn kind="quiet" label="Change what I said" onPress={() => onWord(move.because[0])} testID={`talk-because-${move.pattern}`} /> : null}
            </View>
          </View>
        ) : null}
      </View>
    </Bob>
  );
}
type Held = 'dumbbells' | 'kettlebell';
/** What the figure holds: the thing you said you own. */
const heldBy = (a: Answers): Held => (a.gear.includes('kettlebell') && !a.gear.includes('dumbbells') ? 'kettlebell' : 'dumbbells');
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/* ---------------- a gentle way in ---------------- */

export function StartScreen({ answers, practised, setPractised, onOn, onFull, note, stage, brief, moving, onMove, onCleared }: { onCleared: () => void; brief: boolean; /** How tall the coach stands on the floor, in points. */ stage: number; moving: boolean; onMove: () => void; onFull: () => void; note: string; answers: Answers; practised: number; setPractised: (n: number) => void; onOn: () => void }) {
  const { c } = useTalk();
  const plan = useMemo(() => firstPlan(answers), [answers]);
  const [nudge, setNudge] = useState<string | null>(null);
  // With a health condition nothing starts here until a doctor or nurse has agreed.
  const waiting = checkFirst(answers);
  const first = waiting ? undefined : plan.moves[0];
  const day = DAY_KEYS.find((d) => answers.days.includes(d));
  if (moving && first) return <Together brief={brief} move={first} practised={practised} setPractised={setPractised} onOn={onOn} stage={stage} prop={heldBy(answers)} />;
  return (
    <>
      <Page testID="talk-begin">
        <Spoken text={waiting ? 'Check with your doctor first.' : first ? 'How would you like to begin?' : 'There is no hurry.'} header />
        {waiting ? <T>{`Because of ${yours(answers.care.condition ?? '')}, please show your doctor or nurse this plan before you start. It will be here when they agree.`}</T> : null}
        {waiting ? <Btn kind="second" label="They have already agreed" onPress={onCleared} testID="talk-cleared" /> : null}
        {first ? (
          <Bob index={0}>
            <Pressable testID="talk-try" accessibilityRole="button" accessibilityLabel={`Try one movement together: ${first.name}. About a minute.`} onPress={onMove}
              style={(state) => [s.invite, { backgroundColor: state.pressed ? c.chipPressed : c.tableDeep }, (state as { focused?: boolean }).focused && focusRing(c)]}>
              <View style={s.inviteText}><T role="title">Try one movement with me</T><T>{`${first.name}, three slow repetitions. About a minute.`}</T></View>
              <CoachMove clip={first.clip} size={112} playing={false} reduceMotion={false} weighted={first.weighted} prop={heldBy(answers)} />
            </Pressable>
          </Bob>
        ) : null}
        {day && !waiting ? (
          <View style={s.tight}>
            <T role="strong">{`Or start on ${DAY_NAME[day]}`}</T>
            <T role="small" color={c.soft}>One reminder on workout days, none on rest days.</T>
            <View style={s.pair}>
              {['Morning', 'Evening', 'No reminder'].map((label) => (
                <Pressable key={label} testID={`talk-nudge-${label.split(' ')[0].toLowerCase()}`} accessibilityRole="radio" accessibilityState={{ checked: nudge === label }} aria-checked={nudge === label} onPress={() => setNudge(label)}
                  style={(state) => [s.nudge, { backgroundColor: nudge === label ? topicColor.days : c.chip, borderColor: nudge === label ? c.ink : c.chipLine }, (state as { focused?: boolean }).focused && focusRing(c)]}><T role="strong">{label}</T></Pressable>
              ))}
            </View>
          </View>
        ) : null}
        {note ? <T role="strong" color={c.action} accessibilityLiveRegion="polite" testID="talk-start-note">{note}</T> : null}
        <View style={s.fill} />
        <Btn label={nudge && day && !waiting ? `Start on ${DAY_NAME[day]}` : 'Save it for later'} onPress={onOn} testID="talk-later" />
        {first ? <Btn kind="quiet" label="Start the whole workout now" onPress={onFull} testID="talk-full" /> : null}
      </Page>
    </>
  );
}

/** Names the workout and everything in it. Nothing begins until someone says so here. */
export function ConfirmPanel({ answers, onStart, onClose }: { answers: Answers; onStart: () => void; onClose: () => void }) {
  const { c } = useTalk();
  const plan = useMemo(() => firstPlan(answers), [answers]);
  return (
    <Panel title={`Start “${plan.title}”?`} onClose={onClose} testID="talk-confirm"
      actions={<><Btn label="Start workout" onPress={onStart} testID="talk-confirm-start" /><Btn kind="quiet" label="Not yet" onPress={onClose} testID="talk-confirm-no" /></>}>
      <T>{`About ${plan.minutes} minutes, with a ${plan.warmup}-minute warm-up first.`}</T>
      {plan.moves.map((m) => <View key={m.id} style={s.confirmRow}><T role="strong" style={s.fill}>{m.name}</T><T role="small" color={c.soft}>{setsLine(m)}</T></View>)}
    </Panel>
  );
}

const TOGETHER = ['Start when you’re ready.', 'Good. Keep it slow.', 'Two. Keep breathing.', 'Three. Well done.'] as const;
/** The coach gets up from the table and does it with you: three reps at your own pace. Tap after each one; stop whenever you like. */
function Together({ brief, move, prop, practised, setPractised, onOn, stage }: { /** Little room: one cue for each rep instead of all of them at once. */ brief: boolean; move: Move; prop: Held; practised: number; setPractised: (n: number) => void; onOn: () => void; stage: number }) {
  const { reduceMotion, large } = useTalk();
  const done = practised >= 3;
  // She walks round from the table first; the words and buttons are there from the start.
  const here = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { here.value = reduceMotion ? 1 : withDelay(M.arrive.wait, withTiming(1, { duration: M.arrive.time })); }, [here, reduceMotion]);
  const arrive = useAnimatedStyle(() => ({ opacity: here.value, transform: [{ translateX: (1 - here.value) * M.arrive.from }] }));
  const feet = move.clip === 'floorpress' ? L.feet.lying : L.feet.standing;
  const figure = (
    <View style={s.floor}>
      <Reanimated.View style={[s.stand, { top: STAND_DROP - stage * feet }, arrive]}><CoachMove clip={move.clip} size={stage} playing={!done} reps={practised} cheer={done} weighted={move.weighted} prop={prop} reduceMotion={reduceMotion} /></Reanimated.View>
    </View>
  );
  return (
    <Page testID="talk-together" top={figure} footer={done ? <Btn label="Carry on" onPress={onOn} testID="talk-together-on" /> : <><Btn label={`${upper(COUNT_WORDS[practised + 1])} done`} onPress={() => setPractised(practised + 1)} testID="talk-rep" /><Btn kind="quiet" label="That’s enough for now" onPress={onOn} testID="talk-enough" /></>}>
      <Spoken text={TOGETHER[Math.min(practised, 3)]} header center={!large} />
      <View style={s.beats} accessible accessibilityLabel={`${practised} of 3 done`}>{[1, 2, 3].map((n) => <Beat key={n} on={practised >= n} word={COUNT_WORDS[n]} />)}</View>
      {done ? <T center>{`${move.name}: three slow repetitions done. Your first workout begins the same way.`}</T>
        : <View style={s.cues}>{(brief ? move.cues.slice(practised, practised + 1) : move.cues).map((cue) => <T key={cue} center>{cue}</T>)}</View>}
    </Page>
  );
}
function Beat({ on, word }: { on: boolean; word: string }) {
  const { c, reduceMotion } = useTalk();
  const fill = useSharedValue(on ? 1 : 0);
  useEffect(() => { fill.value = reduceMotion ? (on ? 1 : 0) : withSpring(on ? 1 : 0, M.land); }, [on, fill, reduceMotion]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }], transformOrigin: 'left center' }));
  return <View style={[s.beat, { backgroundColor: c.tableDeep }]}><Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: topicColor.experience }, style]} /><T role="strong">{word}</T></View>;
}

/* ---------------- keep it ---------------- */

export function SaveScreen({ answers, onOn }: { answers: Answers; onOn: () => void }) {
  const { c } = useTalk();
  const [note, setNote] = useState('');
  const name = answers.name.trim();
  return (
    <Page testID="talk-save">
      <Spoken text={name ? `Shall I save your plan, ${name}?` : 'Shall I save your plan?'} header />
      <T>Saving creates your account, so your plan and history are kept. Until then, your answers stay on this phone.</T>
      <View style={s.fill} />
      {note ? <T role="strong" color={c.action} accessibilityLiveRegion="polite" testID="talk-save-note">{note}</T> : null}
      <Btn label="Continue with Apple" icon="lock-keyhole" onPress={() => setNote('Sign in with Apple would open here. This preview creates nothing.')} testID="talk-apple" />
      <Btn kind="second" label="Continue with email" icon="mail" onPress={() => setNote('Email sign-up would open here. This preview creates nothing.')} testID="talk-email" />
      <Btn kind="quiet" label="Not now" onPress={onOn} testID="talk-not-now" />
    </Page>
  );
}

/** For someone who has been here before. Back goes to the welcome; nothing here pretends a talk took place. */
export function SignInScreen({ onNew }: { onNew: () => void }) {
  const { c } = useTalk();
  const [note, setNote] = useState('');
  return (
    <Page testID="talk-signin">
      <Spoken text="Welcome back." header />
      <T>Sign in and your plan and history will be as you left them.</T>
      <View style={s.fill} />
      {note ? <T role="strong" color={c.action} accessibilityLiveRegion="polite">{note}</T> : null}
      <Btn label="Sign in with Apple" icon="lock-keyhole" onPress={() => setNote('Sign in with Apple would open here. This preview signs nobody in.')} testID="talk-signin-apple" />
      <Btn kind="second" label="Sign in with email" icon="mail" onPress={() => setNote('Email sign-in would open here. This preview signs nobody in.')} testID="talk-signin-email" />
      <Btn kind="quiet" label="I’m new here" onPress={onNew} testID="talk-signin-new" />
    </Page>
  );
}

/** The close: what you said today is laid on the table between you, word by word. */
const KEPT: readonly SlotId[] = ['goal', 'days', 'minutes', 'place', 'gear'];
function KeptWords({ answers, few }: { answers: Answers; few: boolean }) {
  const words = (few ? KEPT.slice(0, 2) : KEPT).flatMap((slot) => { const text = slotPhrase(slot, answers); return text ? [{ slot, text }] : []; });
  return (
    <View style={s.kept} testID="talk-kept" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {words.map((w, i) => <KeptWord key={w.slot} slot={w.slot} text={w.text} i={i} />)}
    </View>
  );
}
function KeptWord({ slot, text, i }: { slot: SlotId; text: string; i: number }) {
  const { reduceMotion } = useTalk();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withDelay(M.settle.wait + i * M.settle.step, withTiming(1, { duration: M.settle.time, easing: Easing.out(Easing.cubic) })); }, [p, i, reduceMotion]);
  // They are laid down on the table one after another, in the order they were said.
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * -M.settle.from }], opacity: Math.min(1, p.value * 2) }));
  return <Reanimated.View style={[s.keptWord, { backgroundColor: topicColor[slot] }, style]}><T role="strong">{text}</T></Reanimated.View>;
}

export function DoneScreen({ answers, practised, onAgain, onPlan, few }: { few: boolean; answers: Answers; practised: number; onAgain: () => void; onPlan: () => void }) {
  const day = DAY_KEYS.find((d) => answers.days.includes(d));
  const plan = useMemo(() => firstPlan(answers), [answers]);
  const waiting = checkFirst(answers) || plan.onHold;
  return (
    <Page testID="talk-finished" top={<KeptWords answers={answers} few={few} />} footer={<><Btn label="See my plan" onPress={onPlan} testID="talk-plan-again" /><Btn kind="quiet" label="Start again" onPress={onAgain} testID="talk-over" /></>}>
      <Spoken text={day && !waiting ? `Your first workout is set for ${DAY_NAME[day]}.` : 'Your plan is saved for later.'} role="hero" header />
      <T>{plan.onHold ? 'Your answers are ready for when you’ve been seen.' : waiting ? 'Show it to your doctor or nurse, and start when they agree.' : `You’ll find “${plan.title}” on Today. It starts only when you choose to start it.`}{practised ? ` You’ve already done your first ${practised === 1 ? 'repetition' : `${COUNT_WORDS[Math.min(practised, 3)]} repetitions`}.` : ''}</T>
    </Page>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  start: { alignSelf: 'flex-start', marginLeft: -sp.lg },
  center: { alignItems: 'center' },
  tight: { gap: sp.xs },
  page: { flexGrow: 1, paddingHorizontal: L.gutter, paddingTop: sp.xxl, paddingBottom: sp.lg, gap: sp.lg },
  footer: { paddingHorizontal: L.gutter, paddingTop: sp.sm },
  footerLoose: { paddingHorizontal: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: sp.md },
  name: { flex: 1, minWidth: 0, minHeight: L.target, borderWidth: stroke.hair, borderRadius: L.radius.button, paddingHorizontal: sp.lg },
  sessions: { flexGrow: 0, marginHorizontal: -L.gutter, marginVertical: -M.drop },
  sessionsRow: { paddingHorizontal: L.gutter, paddingVertical: M.drop, gap: sp.sm + 2 },
  session: { borderRadius: L.radius.tile, paddingHorizontal: sp.lg, paddingVertical: sp.md },
  moves: { gap: sp.sm, marginHorizontal: -sp.sm },
  move: { borderRadius: L.radius.sheet },
  moveHead: { flexDirection: 'row', alignItems: 'center', gap: sp.md, padding: sp.sm, borderRadius: L.radius.sheet },
  moveHeadLarge: { flexWrap: 'wrap' },
  thumb: { width: L.thumb, height: L.thumb, borderRadius: L.thumb / 2, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  moveText: { flex: 1, minWidth: L.target * 3, gap: sp.xs / 2 },
  because: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp.sm, rowGap: sp.xs / 2 },
  markBox: { flexShrink: 1 },
  detail: { paddingHorizontal: sp.lg, paddingBottom: sp.lg, gap: sp.md },
  figure: { alignItems: 'center' },
  cues: { gap: sp.sm },
  cue: { flexDirection: 'row', alignItems: 'flex-start', gap: sp.md },
  cueDot: { width: L.helpDot, height: L.helpDot, borderRadius: L.helpDot / 2, alignItems: 'center', justifyContent: 'center' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp.sm + 2 },
  set: { minWidth: L.target + sp.xxl, borderRadius: L.radius.tile, paddingHorizontal: sp.md, paddingVertical: sp.sm, alignItems: 'center' },
  load: { flexGrow: 1, flexShrink: 1, flexBasis: L.target * 2 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp.sm },
  left: { borderRadius: L.radius.tile, padding: sp.lg, gap: sp.xs },
  invite: { flexDirection: 'row', alignItems: 'center', borderRadius: L.radius.sheet, paddingLeft: sp.xl, paddingRight: sp.sm, paddingVertical: sp.md },
  inviteText: { flex: 1, gap: sp.xs },
  nudge: { minHeight: L.target, borderRadius: L.radius.chip, borderWidth: stroke.hair, paddingHorizontal: sp.lg, justifyContent: 'center' },
  confirmRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: sp.sm },
  floor: { height: STAND_DROP + sp.lg },
  stand: { position: 'absolute', alignSelf: 'center' },
  beats: { flexDirection: 'row', justifyContent: 'center', gap: sp.sm },
  beat: { minWidth: L.target * 1.6, minHeight: L.target - sp.sm, borderRadius: L.radius.chip, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.md },
  kept: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.sm, paddingHorizontal: L.gutter, paddingTop: sp.xl },
  keptWord: { borderRadius: L.radius.word, maxWidth: L.full, paddingHorizontal: sp.md, paddingVertical: sp.xs + 2 },
});
