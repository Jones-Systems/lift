// ON2, the moving body. One room and one person in it, from hello to the first exercise. The page is only a title above
// and choices on the floor below; everything between belongs to the host, who answers each tap by moving.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DAY_KEYS, DAY_NAMES } from '../shared/controls/model';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { openAt, type SheetId, type TryStage } from './demo';
import { EXPLAIN } from './explain';
import * as M from './model';
import { MOVES, type MoveId } from './moves';
import { AboutPanel, CarePanel, CheckPanel, ExperiencePanel, GoalPanel, KitPanel, LookPanel, PausePanel, PlanPanel, ReadyPanel, WeekPanel, type PanelProps } from './panels';
import { Account, Confirm, Explain, HowTo, Reasons, Swap, Urgent } from './sheets';
import { CAN_TURN, Stage } from './stage/Stage';
import { MARKS, SPOT_IDS } from './stage/spots';
import type { Beat, SpotId } from './stage/types';
import type { ShotKind } from './stage/frame';
import { LIGHTS, type LightId } from './stage/looks';
import { Ground, Stones, TurnHint } from './flourish';
import { size, space } from './tokens';
import { Action, Credit, KitProvider, Pill, Quiet, Round, Steps, T, Walk, Why } from './ui';

type Doing = { act: MoveId; cue: number; yaw?: number; reps?: number; pace?: number; side?: number };
/** The light of a day passes over the first run, from dawn to dusk. */
const LIGHT: Readonly<Record<M.StepId, LightId>> = { welcome: 'dawn', look: 'morning', goal: 'gold', experience: 'morning', week: 'noon', kit: 'late', care: 'rose', about: 'noon', plan: 'dawn', try: 'gold', ready: 'dusk' };
const SPOT_LABELS = Object.fromEntries(M.AREAS.filter((a) => a.key !== 'other').map((a) => [a.key, a.label])) as Record<SpotId, string>;
const COUNT_WORD = ['', 'One', 'Two', 'Three'];
export const TRY_REPS = 3;
/** How long the third count stands before the cheer. */
const HOLD_MS = 700;

/** Where choices go on below the edge, they thin out instead of being cut. */
const SOFT_EDGE = Platform.OS === 'web' ? ({ maskImage: 'linear-gradient(to bottom, #000 calc(100% - 28px), transparent)' } as object) : null;

/** What the host does when a step opens. */
function opening(step: M.StepId, a: M.Answers, plan: M.Plan): Omit<Doing, 'cue'> {
  switch (step) {
    case 'welcome': return { act: 'wave' };
    case 'look': return { act: 'offer' };
    case 'goal': return a.goal ? { act: M.GOALS.find((g) => g.id === a.goal)!.move, reps: 3 } : { act: 'think' };
    case 'experience': return a.experience ? { act: M.EXPERIENCES.find((e) => e.id === a.experience)!.move, reps: 3 } : { act: 'offer' };
    case 'kit': return a.place ? { act: a.kit.includes('dumbbells') ? 'biceps-curl' : 'offer', reps: 2 } : { act: 'think' };
    case 'about': return M.asksDumbbells(a) ? { act: 'biceps-curl', reps: 3 } : { act: 'stretch' };
    case 'plan': case 'try': return { act: plan.moves[0].move, reps: step === 'plan' ? 4 : undefined };
    case 'ready': return { act: 'proud' };
    default: return { act: 'rest' };
  }
}

export function OnboardingON2({ state }: { state?: string }) {
  const first = useMemo(() => openAt(state), [state]);
  const [answers, setAnswers] = useState(first.answers), [step, setStep] = useState(first.step), [care, setCare] = useState(first.care);
  const [sheet, setSheet] = useState<SheetId | null>(first.sheet), [said, setSaid] = useState<{ key: M.MentionKey; words?: string } | null>(null), [nudge, setNudge] = useState<string | null>(null);
  const [trying, setTrying] = useState<TryStage>(first.trying), [rep, setRep] = useState(0), [picked, setPicked] = useState(0), [muscles, setMuscles] = useState(true), [end, setEnd] = useState(first.end), started = end === 'started', later = end === 'later';
  const [turned, setTurned] = useState(false), [live, setLive] = useState(CAN_TURN), [spin, setSpin] = useState(0), [back, setBack] = useState(false);
  const plan = useMemo(() => M.buildPlan(answers), [answers]);
  const [doing, setDoing] = useState<Doing>(() => ({ ...(first.trying === 'done' ? { act: 'cheer' } : first.end ? { act: first.end === 'later' ? 'wave' : 'march' } : opening(first.step, first.answers, M.buildPlan(first.answers))), cue: 0 }));
  const still = useReduceMotion(), easy = answers.look === 'easy', beat = useRef(new Animated.Value(0)).current, turn = useRef(new Animated.Value(0)).current, insets = useSafeAreaInsets();
  const window = useWindowDimensions(), [box, setBox] = useState({ width: window.width, height: window.height }), [head, setHead] = useState(170), [foot, setFoot] = useState(280), [cover, setCover] = useState(320), [tall, setTall] = useState(0), [shown, setShown] = useState(0), more = tall > shown + 2;

  /** At the largest text sizes only the question stays put; the rest scrolls above the button. */
  const large = (usePreviewTextScale() ?? window.fontScale) >= 1.5;
  /** Only a moving host can count for the person. With a still picture or reduced motion they count with a tap. */
  const counts = live && !still;
  const small = box.height < size.small || box.width < size.narrow;
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(hold.current), []);
  /** Whoever waits for the host to finish a repeat. */
  const listen = useRef<(() => void) | null>(null);
  const show = useCallback((act: MoveId, more: Partial<Doing> = {}) => setDoing((d) => ({ act, reps: 2, ...more, cue: d.cue + 1 })), []);
  const tell = useCallback((next: M.Answers, key: M.MentionKey | null, words?: string) => { setAnswers(next); setSaid(key ? { key, words } : null); setNudge(null); }, []);
  const go = useCallback((to: M.StepId, a: M.Answers = answers) => {
    setStep(to); setSaid(null); setNudge(null); setSheet(null); clearTimeout(hold.current); setTrying('before'); setRep(0); setPicked(0); setBack(false); setEnd(null); if (to !== 'care') setCare('ask');
    setDoing((d) => ({ ...opening(to, a, M.buildPlan(a)), cue: d.cue + 1 }));
  }, [answers]);
  const at = M.STEP_IDS.indexOf(step), forward = (a: M.Answers = answers) => go(M.STEP_IDS[Math.min(at + 1, M.STEP_IDS.length - 1)], a);
  const backward = () => { if (end) { setEnd(null); setSaid(null); show('rest'); return; } if (step === 'care' && care !== 'ask') { setCare(care === 'pause' ? 'check' : 'ask'); setSaid(null); setNudge(null); show('rest'); return; } go(M.STEP_IDS[Math.max(0, at - 1)]); };

  // The page around a frame listens for which screen is showing.
  const screen = started ? 'Started' : later ? 'See you soon' : step === 'care' && care !== 'ask' ? (care === 'check' ? 'A quick check' : 'Checked first') : step === 'try' && trying !== 'before' ? (trying === 'going' ? 'Moving together' : 'Well done') : M.STEPS[at].label;
  useEffect(() => { if (Platform.OS === 'web' && globalThis.window?.parent) globalThis.window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); }, [screen]);

  const today = DAY_KEYS[(new Date().getDay() + 6) % 7], next = M.nextDay(answers, answers.start.when === 'next' ? DAY_KEYS[(DAY_KEYS.indexOf(today) + 1) % 7] : today);
  /** One more done. The last count stands for a moment, then the host cheers. */
  const count = (n: number) => { setRep(n); if (n < TRY_REPS) return; clearTimeout(hold.current); hold.current = setTimeout(() => { setTrying('done'); show('cheer'); }, HOLD_MS); };
  const says = M.mention(answers), gate = M.ready(step, answers, care), move = plan.moves[Math.min(picked, plan.moves.length - 1)], firstMove = plan.moves[0];
  const why = (id: keyof typeof EXPLAIN) => () => setSheet({ kind: 'explain', id });
  const panel: PanelProps = { answers, tell, show, still: !counts, spots: live };

  let title = '', lead = '', about: { label: string; id: keyof typeof EXPLAIN } | null = null, body: ReactNode = null, action: { label: string; go: () => void } = { label: 'Next', go: () => forward() }, second: ReactNode = null;
  switch (step) {
    case 'welcome':
      title = 'Strength for the life you lead.'; lead = 'A few questions, then your plan and your first exercise, shown step by step.'; action = { label: 'Get started', go: () => forward() };
      second = <View style={s.pair}><Quiet label="Why movement matters" mark onPress={why('movement')} testID="on2-why-movement" /><Quiet label="Sign in" onPress={() => setSheet({ kind: 'account' })} testID="on2-sign-in" /></View>;
      break;
    case 'look': title = 'Choose your display and guide'; lead = 'Pick the text that’s easiest to read, and who shows you each exercise.'; about = { label: 'Two ways to see form', id: 'look' }; body = <LookPanel {...panel} onOutfit={() => setSpin((n) => n + 1)} />; break;
    case 'goal': title = 'What would you like to do more easily?'; lead = 'Choose one to see an exercise for it.'; about = { label: 'What your answer changes', id: 'goal' }; body = <GoalPanel {...panel} />; break;
    case 'experience': title = 'Have you trained before?'; lead = 'This sets where your plan begins.'; about = { label: 'Why we ask', id: 'experience' }; body = <ExperiencePanel {...panel} />; break;
    case 'week': title = 'Which days suit you?'; lead = counts ? 'This is how your week would look.' : 'Pick the days that usually have room.'; about = { label: 'Why there are gaps', id: 'restDays' }; body = <WeekPanel {...panel} listen={listen} />; break;
    case 'kit': title = 'Where will you train, and with what?'; lead = 'Choose what you have, and see how it’s used.'; about = { label: 'What if I have nothing?', id: 'kit' }; body = <KitPanel {...panel} />; break;
    case 'care':
      if (care === 'check') { title = M.CHECK_TITLE; lead = M.checkLead(answers.care.areas); body = <CheckPanel {...panel} />; second = <View style={s.pair}><Quiet label="Skip" onPress={() => { setSaid(null); forward(); }} testID="on2-skip" /><Quiet label={M.URGENT_LINK} tone="care" icon="shield-alert" onPress={() => setSheet({ kind: 'urgent' })} testID="on2-urgent" /></View>; }
      else if (care === 'pause') { title = M.PAUSE_TITLE; lead = M.pauseNotice(answers.care.areas); body = <PausePanel />; action = { label: 'Continue carefully', go: () => forward() }; second = <Quiet label={M.URGENT_LINK} tone="care" icon="shield-alert" onPress={() => setSheet({ kind: 'urgent' })} testID="on2-urgent" />; }
      else { title = M.CARE_TITLE; lead = M.CARE_LEAD; about = { label: 'Why we ask about sore spots', id: 'care' }; body = <CarePanel {...panel} onBack={setBack} />; }
      if (care !== 'pause') action = { label: 'Next', go: () => { const to = M.nextCareStage(care, answers); if (!to) forward(); else { setCare(to); setSaid(null); setNudge(null); setBack(false); show(to === 'pause' ? 'heart' : 'rest'); } } };
      break;
    case 'about': title = 'A little about you'; lead = 'Your age sets the warm-up and the rests.'; about = { label: 'Why we ask your age', id: 'age' }; body = <AboutPanel {...panel} onNoBody={why('noBody')} />; break;
    case 'plan':
      title = plan.name; lead = plan.hold ?? (small ? `${plan.minutes} minutes, ${M.weekView(answers).filter((d) => d.kind === 'strength').map((d) => d.short).join(', ')}.` : null) ?? `${M.daysPhrase(answers.days)}, with ${plan.warmup} minutes to warm up.`;
      body = <PlanPanel plan={plan} picked={picked} onPick={(i) => { setPicked(i); show(plan.moves[i].move, { reps: 4 }); }} onHow={() => { setSheet({ kind: 'howto' }); show(move.move, { reps: 6 }); }} onSwap={() => setSheet({ kind: 'swap' })} onReasons={() => setSheet({ kind: 'reasons' })} />;
      action = { label: 'Try the first exercise', go: () => forward() }; break;
    case 'try':
      title = trying === 'before' ? `${firstMove.name}, three times` : trying === 'going' && !counts ? 'Three of these, at your own pace' : trying === 'going' ? (rep ? `${COUNT_WORD[rep]}${rep < TRY_REPS ? '' : '. Well done'}` : 'Follow along') : 'Your first three are done';
      lead = trying === 'done' ? 'The rest of your plan works the same way: steady and controlled.' : MOVES[firstMove.move].cues[Math.min(rep, MOVES[firstMove.move].cues.length - 1)] ?? 'In through your nose, slowly out.';
      action = trying === 'before' ? { label: 'Do three together', go: () => { setRep(0); setTrying('going'); show(firstMove.move, { reps: TRY_REPS }); } } : trying === 'going' && !counts ? { label: `That’s ${COUNT_WORD[Math.min(rep + 1, TRY_REPS)].toLowerCase()}`, go: () => { if (rep < TRY_REPS) count(rep + 1); } } : trying === 'going' ? { label: 'Stop', go: () => { clearTimeout(hold.current); setTrying('before'); setRep(0); show(firstMove.move, { reps: undefined }); } } : { label: 'Continue', go: () => forward() };
      if (trying === 'before' || (trying === 'going' && !counts)) second = <Quiet label="Not now" onPress={() => forward()} testID="on2-skip" />; else if (trying === 'done') second = <Quiet label="Three more" icon="rotate-ccw" onPress={() => { setRep(0); setTrying('going'); show(firstMove.move, { reps: TRY_REPS }); }} testID="on2-again" />;
      break;
    case 'ready':
      if (started) { title = 'Your workout'; lead = `${plan.name} opens here, with ${plan.warmup} minutes of warming up first. This preview stops before the workout.`; action = { label: 'Back to my plan', go: () => { setEnd(null); show('rest'); } }; break; }
      if (later) {
        title = next ? `See you ${DAY_NAMES[next]}` : 'See you soon'; lead = `${plan.name} is ready when you are. ${answers.start.remind === 'none' || !answers.start.remind ? 'No reminders, just open Form.' : `We’ll remind you in the ${answers.start.remind}.`}`;
        action = { label: 'Look at my plan again', go: () => go('plan') }; second = <Quiet label="Save it with an account" icon="lock-keyhole" onPress={() => setSheet({ kind: 'account' })} testID="on2-save" />; break;
      }
      title = 'Your plan is ready'; lead = small ? `${plan.name}, ${plan.minutes} minutes. When shall we start?` : 'When shall we start?'; body = <ReadyPanel {...panel} plan={plan} next={next} />;
      action = answers.start.when === 'next' ? { label: next ? `See you ${DAY_NAMES[next]}` : 'See you soon', go: () => { setSaid(null); setEnd('later'); show('wave'); } } : { label: 'See today’s workout', go: () => setSheet({ kind: 'confirm' }) };
      second = <Quiet label="Save it with an account" icon="lock-keyhole" onPress={() => setSheet({ kind: 'account' })} testID="on2-save" />;
      break;
  }
  if (M.SKIPPABLE.includes(step) && step !== 'try' && care !== 'pause' && !second) second = <Quiet label={small ? 'Skip' : 'Skip this one'} onPress={() => { const a = M.skipStep(step, answers); setAnswers(a); forward(a); }} testID="on2-skip" />;
  const press = () => { if (gate.ready) action.go(); else { setNudge(gate.reason ?? null); show('offer'); } };
  /** On a small phone a short second way sits beside the first. */
  const beside = small && second !== null && step !== 'welcome' && step !== 'ready' && step !== 'try' && !(step === 'care' && care !== 'ask');
  /** Or it follows the choices, where they can be scrolled. */
  const tucked = large || (small && step === 'ready' && !end);
  const line = nudge ?? (said ? said.words ?? says[said.key] : null) ?? lead;

  const spoken = <T role="lead" tone={nudge ? 'action' : said ? 'ink' : 'soft'} live testID="on2-line">{line}</T>;
  const spots = step === 'care' ? answers.care.areas.filter((k): k is SpotId => k !== 'other') : [], light: LightId = easy ? 'plain' : LIGHT[step];
  const way = M.progress(step), going = step === 'try' && trying === 'going', lying = MOVES[doing.act].kind === 'exercise';
  const bottom = (sheet ? cover : foot) + (small ? space.s14 : space.s24), top = sheet ? space.s32 * 2 : head + space.s8;
  /** Near for a hello and a cheer, in on the sore spot when we talk about it, and whole for anything that moves. */
  const sore = spots.map((id) => MARKS[id].at[1]), high = Math.max(...sore), low = Math.min(...sore);
  const shot: ShotKind = sheet || large ? 'whole' : step === 'welcome' || step === 'about' || later || (step === 'try' && trying === 'done') ? 'close' : step === 'care' && care !== 'ask' && sore.length ? { at: (high + low) / 2, span: Math.max(0.78, high - low + 0.5) } : 'whole';
  /** With the largest words on a small page there is no room left for the host: the room closes over it. */
  const cramped = !sheet && box.height - head - foot < size.cramped;
  const behindOnly = spots.length > 0 && spots.every((id) => id === 'upper-back' || id === 'lower-back');
  const onBeat = useCallback((b: Beat) => { beat.setValue(b.move === 'rest' ? 0 : b.depth); turn.setValue(b.t); }, [beat, turn]);
  const soon = useMemo<MoveId[]>(() => step === 'look' || step === 'goal' ? M.GOALS.map((g) => g.move) : step === 'experience' ? M.EXPERIENCES.map((e) => e.move) : step === 'week' || step === 'kit' ? ['march', 'sit', M.JUST_ME.move, ...M.KIT.map((k) => k.move)] : ['welcome', 'care'].includes(step) ? ['offer', 'think', 'rest'] : plan.moves.map((m) => m.move), [step, plan]);

  return (
    <KitProvider easy={easy} still={still} beat={beat} small={small}>
      <View style={s.page} testID="screen-onboarding-on2" onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setBox((b) => (b.width === width && b.height === height ? b : { width, height })); }}>
        <Stage act={doing.act} cue={doing.cue} reps={doing.reps} pace={doing.pace} playing={!(step === 'try' && trying === 'before')} still={still} top={top} bottom={bottom} light={light} shot={shot} side={doing.side} outfit={answers.outfit} glow={step === 'try' && trying === 'done'} easy={easy} spin={spin}
          yaw={step === 'care' && care === 'ask' ? (back ? 180 : 12) : step === 'care' ? (behindOnly ? 150 : 24) : doing.yaw} muscles={muscles && (step === 'plan' || step === 'try') && lying} spots={spots} onSpot={step === 'care' && care === 'ask' && !sheet && !cramped ? (id) => { tell(M.toggleArea(answers, id), 'care'); } : undefined} spotLabels={SPOT_LABELS}
          onBeat={onBeat} onRep={(n) => { listen.current?.(); if (going && counts) count(n); if (doing.act === 'cheer' && n > 1) show('proud', { reps: undefined }); }} onTurn={() => setTurned(true)} onStill={() => setLive(false)} soon={soon} label={`Your guide. ${MOVES[doing.act].name}.`} />
        {sheet || (shot === 'whole' && !large && !cramped) ? null : <Ground tint={LIGHTS[light].floor[1]} height={foot - space.s14} />}
        {sheet || (typeof shot === 'string' && !cramped) ? null : <Ground above tint={LIGHTS[light].wall[0]} height={head - space.s14} />}
        <View style={[s.over, { paddingTop: insets.top, paddingBottom: insets.bottom }]} pointerEvents="box-none"><View style={s.column} pointerEvents="box-none">
          <View style={[s.head, small && s.headSmall]} pointerEvents="box-none" onLayout={(e) => setHead(e.nativeEvent.layout.height + insets.top)}>
            <View style={s.bar} pointerEvents="box-none">
              {at ? <Round icon="chevron-left" label="Back" onPress={backward} testID="on2-back" /> : <T role="heading" testID="on2-wordmark">form</T>}
              {way ? <Walk {...way} /> : null}
              {way ? null : <View />}
            </View>
            {sheet ? null : (
              <View pointerEvents="none" style={s.titles}>
                <Steps key={title} text={title} role={at ? 'title' : 'hero'} testID="on2-title" />
                {large ? null : spoken}
              </View>
            )}
          </View>
          <View style={s.middle} pointerEvents="box-none">
            {sheet || cramped ? null : (
              <View style={s.aside} pointerEvents="box-none">
                {about ? <Why about={about.label} onPress={why(about.id)} testID="on2-why" /> : null}
                {step === 'care' && care === 'ask' && live ? <Round icon="rotate-ccw" label={back ? 'Show the front' : 'Show the back'} on={back} onPress={() => setBack((b) => !b)} testID="on2-turn" /> : null}
                {step !== 'plan' || !live ? null : large || small ? <Round icon="eye" label="Show the working muscles" on={muscles} onPress={() => setMuscles((m) => !m)} testID="on2-muscles" /> : <Pill many label="Muscles" say="Show the working muscles" on={muscles} onPress={() => setMuscles((m) => !m)} testID="on2-muscles" />}
                {step === 'try' && trying === 'before' && muscles && live ? <Why about="What lights up" onPress={why('muscles')} testID="on2-why-muscles" /> : null}
              </View>
            )}
            {going && !sheet ? <Stones rep={rep} total={TRY_REPS} turn={turn} still={!counts} /> : null}
            {live && !turned && !sheet && !large && (step === 'welcome' || (step === 'plan' && !small)) ? <TurnHint still={still} /> : null}
            {step === 'care' && care === 'ask' && live && !sheet && !large && !answers.care.areas.length && !answers.care.none ? <View style={s.hint} pointerEvents="none"><T role="small">Tap where it’s sore</T></View> : null}
          </View>
          {sheet ? null : (
            <View style={[s.foot, small && s.footSmall, { maxHeight: Math.max(size.minStage, box.height - head - (large ? ((step === 'care' && care !== 'ask') || small ? 0 : size.minStageLarge) : small ? (step === 'care' && care !== 'ask' ? 0 : size.minStageSmall) : size.minStage)) }]} pointerEvents="box-none" onLayout={(e) => setFoot(e.nativeEvent.layout.height + insets.bottom)}>
              {body || large ? <ScrollView style={[s.scroll, more && SOFT_EDGE]} onContentSizeChange={(_, h) => setTall(h)} onLayout={(e) => setShown(e.nativeEvent.layout.height)} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>{large ? spoken : null}{body}{cramped && about ? <Quiet label={about.label} mark onPress={why(about.id)} testID="on2-why" /> : null}{tucked ? second : null}</ScrollView> : null}
              <View style={beside ? s.beside : s.under}>
                <View style={beside ? s.grow : null}><Action key={`${step}${care}${trying}`} label={action.label} waiting={!gate.ready} onPress={press} testID="on2-next" icon={going ? (counts ? 'pause' : 'check') : 'chevron-right'} /></View>
                {tucked ? null : second}
              </View>
              <Credit />
            </View>
          )}
        </View></View>
        {sheet ? renderSheet() : null}
      </View>
    </KitProvider>
  );

  function renderSheet() {
    const close = () => setSheet(null), shared = { onClose: close, onHeight: setCover };
    switch (sheet!.kind) {
      case 'explain': return <Explain {...shared} item={EXPLAIN[sheet!.id]} />;
      case 'howto': return <HowTo {...shared} move={move} plan={plan} />;
      case 'swap': return <Swap {...shared} move={move} onPick={(id) => { setAnswers(M.rememberSwap(answers, plan, picked, id)); show(id, { reps: 4 }); }} onLook={(id) => show(id, { reps: 4 })} />;
      case 'reasons': return <Reasons {...shared} plan={plan} />;
      case 'urgent': return <Urgent {...shared} />;
      case 'confirm': return <Confirm {...shared} plan={plan} onYes={() => { close(); setSaid(null); setEnd('started'); show('march', { reps: undefined }); }} />;
      case 'account': return <Account {...shared} returning={step === 'welcome'} />;
    }
  }
}

const s = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' }, over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center' }, column: { flex: 1, width: '100%', maxWidth: size.column },
  head: { paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s8 }, headSmall: { paddingHorizontal: size.gutterS, gap: space.s2 }, bar: { minHeight: size.tap, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, titles: { gap: space.s4 },
  middle: { flex: 1 }, aside: { position: 'absolute', right: space.s12, top: space.s8, gap: space.s8, alignItems: 'flex-end' }, hint: { position: 'absolute', left: size.gutter, bottom: space.s4 },
  foot: { paddingHorizontal: size.gutter, paddingBottom: space.s12, gap: space.s8 }, footSmall: { paddingHorizontal: size.gutterS, paddingBottom: space.s8, gap: space.s4 }, scroll: { flexGrow: 0, flexShrink: 1, marginHorizontal: -size.gutter }, body: { gap: space.s10, paddingHorizontal: size.gutter, paddingVertical: space.s8 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, under: { gap: space.s8 }, grow: { flex: 1 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
});
