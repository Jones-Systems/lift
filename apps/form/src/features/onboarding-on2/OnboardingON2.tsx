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
import { SPOT_IDS } from './stage/spots';
import type { Beat, SpotId } from './stage/types';
import type { LightId } from './stage/looks';
import { Stones, TurnHint } from './flourish';
import { size, space } from './tokens';
import { Action, Credit, KitProvider, Pill, Quiet, Round, Steps, T, Walk, Why } from './ui';

type Doing = { act: MoveId; cue: number; yaw?: number; reps?: number; pace?: number };
const LIGHT: Readonly<Record<M.StepId, LightId>> = { welcome: 'dawn', look: 'morning', goal: 'gold', experience: 'morning', week: 'noon', kit: 'gold', care: 'rose', about: 'morning', plan: 'dawn', try: 'gold', ready: 'dawn' };
const SPOT_LABELS = Object.fromEntries(M.AREAS.filter((a) => a.key !== 'other').map((a) => [a.key, a.label])) as Record<SpotId, string>;
const COUNT_WORD = ['', 'One', 'Two', 'Three'];
export const TRY_REPS = 3;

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
    case 'ready': return { act: 'cheer' };
    default: return { act: 'rest' };
  }
}

export function OnboardingON2({ state }: { state?: string }) {
  const first = useMemo(() => openAt(state), [state]);
  const [answers, setAnswers] = useState(first.answers), [step, setStep] = useState(first.step), [care, setCare] = useState(first.care);
  const [sheet, setSheet] = useState<SheetId | null>(first.sheet), [said, setSaid] = useState<M.MentionKey | null>(null), [nudge, setNudge] = useState<string | null>(null);
  const [trying, setTrying] = useState<TryStage>(first.trying), [rep, setRep] = useState(0), [picked, setPicked] = useState(0), [muscles, setMuscles] = useState(true), [started, setStarted] = useState(first.started);
  const [turned, setTurned] = useState(false), [live, setLive] = useState(CAN_TURN), [spin, setSpin] = useState(0), [back, setBack] = useState(false);
  const plan = useMemo(() => M.buildPlan(answers), [answers]);
  const [doing, setDoing] = useState<Doing>(() => ({ ...(first.trying === 'done' ? { act: 'cheer' } : opening(first.step, first.answers, M.buildPlan(first.answers))), cue: 0 }));
  const still = useReduceMotion(), easy = answers.look === 'easy', beat = useRef(new Animated.Value(0)).current, turn = useRef(new Animated.Value(0)).current, insets = useSafeAreaInsets();
  const window = useWindowDimensions(), [box, setBox] = useState({ width: window.width, height: window.height }), [head, setHead] = useState(170), [foot, setFoot] = useState(280), [cover, setCover] = useState(320), [tall, setTall] = useState(0), [shown, setShown] = useState(0), more = tall > shown + 2;

  /** At the largest text sizes only the question stays put; the rest scrolls above the button. */
  const large = (usePreviewTextScale() ?? window.fontScale) >= 1.5;
  /** Only a moving host can count for the person. With a still picture or reduced motion they count with a tap. */
  const counts = live && !still;
  const small = box.height < size.small || box.width < size.narrow;
  /** Whoever waits for the host to finish a repeat. */
  const listen = useRef<(() => void) | null>(null);
  const show = useCallback((act: MoveId, more: Partial<Doing> = {}) => setDoing((d) => ({ act, reps: 2, ...more, cue: d.cue + 1 })), []);
  const tell = useCallback((next: M.Answers, key: M.MentionKey | null) => { setAnswers(next); setSaid(key); setNudge(null); }, []);
  const go = useCallback((to: M.StepId, a: M.Answers = answers) => {
    setStep(to); setSaid(null); setNudge(null); setSheet(null); setTrying('before'); setRep(0); setPicked(0); setBack(false); setStarted(false); if (to !== 'care') setCare('ask');
    setDoing((d) => ({ ...opening(to, a, M.buildPlan(a)), cue: d.cue + 1 }));
  }, [answers]);
  const at = M.STEP_IDS.indexOf(step), forward = (a: M.Answers = answers) => go(M.STEP_IDS[Math.min(at + 1, M.STEP_IDS.length - 1)], a);
  const backward = () => { if (started) { setStarted(false); return; } if (step === 'care' && care !== 'ask') { setCare(care === 'pause' ? 'check' : 'ask'); setSaid(null); setNudge(null); show('rest'); return; } go(M.STEP_IDS[Math.max(0, at - 1)]); };

  // The page around a frame listens for which screen is showing.
  const screen = started ? 'Started' : step === 'care' && care !== 'ask' ? (care === 'check' ? 'A quick check' : 'Checked first') : step === 'try' && trying !== 'before' ? (trying === 'going' ? 'Moving together' : 'Well done') : M.STEPS[at].label;
  useEffect(() => { if (Platform.OS === 'web' && globalThis.window?.parent) globalThis.window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); }, [screen]);

  const today = DAY_KEYS[(new Date().getDay() + 6) % 7], next = M.nextDay(answers, answers.start.when === 'next' ? DAY_KEYS[(DAY_KEYS.indexOf(today) + 1) % 7] : today);
  const says = M.mention(answers), gate = M.ready(step, answers, care), move = plan.moves[Math.min(picked, plan.moves.length - 1)], firstMove = plan.moves[0];
  const why = (id: keyof typeof EXPLAIN) => () => setSheet({ kind: 'explain', id });
  const panel: PanelProps = { answers, tell, show, still: !counts, spots: live };

  let title = '', lead = '', about: { label: string; id: keyof typeof EXPLAIN } | null = null, body: ReactNode = null, action: { label: string; go: () => void } = { label: 'Next', go: () => forward() }, second: ReactNode = null;
  switch (step) {
    case 'welcome':
      title = 'Hello. Let’s get you moving.'; lead = 'A few easy questions, then we do your first move together.'; action = { label: 'Let’s go', go: () => forward() };
      second = <View style={s.pair}><Quiet label="Why movement matters" mark onPress={why('movement')} testID="on2-why-movement" /><Quiet label="Sign in" onPress={() => setSheet({ kind: 'account' })} testID="on2-sign-in" /></View>;
      break;
    case 'look': title = 'How shall I look?'; lead = 'Pick what’s easiest on your eyes, and what I wear.'; about = { label: 'Two ways to see form', id: 'look' }; body = <LookPanel {...panel} onOutfit={() => setSpin((n) => n + 1)} />; break;
    case 'goal': title = 'What would you like to do more easily?'; lead = 'Tap one and I’ll show you.'; about = { label: 'What your answer changes', id: 'goal' }; body = <GoalPanel {...panel} />; break;
    case 'experience': title = 'Have you trained before?'; lead = 'There’s no wrong answer. We start from it.'; about = { label: 'Why we ask', id: 'experience' }; body = <ExperiencePanel {...panel} />; break;
    case 'week': title = 'Which days suit you?'; lead = 'Watch me go through your week.'; about = { label: 'Why there are gaps', id: 'restDays' }; body = <WeekPanel {...panel} listen={listen} />; break;
    case 'kit': title = 'Where will you move, and with what?'; lead = 'Tap anything you have. I’ll try it out.'; about = { label: 'What if I have nothing?', id: 'kit' }; body = <KitPanel {...panel} />; break;
    case 'care':
      if (care === 'check') { title = M.CHECK_TITLE; lead = M.checkLead(answers.care.areas); body = <CheckPanel {...panel} />; second = <Quiet label={M.URGENT_LINK} tone="care" icon="shield-alert" onPress={() => setSheet({ kind: 'urgent' })} testID="on2-urgent" />; }
      else if (care === 'pause') { title = M.PAUSE_TITLE; lead = M.pauseNotice(answers.care.areas); body = <PausePanel />; action = { label: 'Carry on, carefully', go: () => forward() }; second = <Quiet label={M.URGENT_LINK} tone="care" icon="shield-alert" onPress={() => setSheet({ kind: 'urgent' })} testID="on2-urgent" />; }
      else { title = M.CARE_TITLE; lead = M.CARE_LEAD; about = { label: 'Why we ask about sore spots', id: 'care' }; body = <CarePanel {...panel} onBack={setBack} />; }
      if (care !== 'pause') action = { label: 'Next', go: () => { const to = M.nextCareStage(care, answers); if (!to) forward(); else { setCare(to); setSaid(null); setNudge(null); setBack(false); show(to === 'pause' ? 'heart' : 'rest'); } } };
      break;
    case 'about': title = 'A little about you'; lead = 'Your age sets the warm-up and the rests.'; about = { label: 'Why we ask your age', id: 'age' }; body = <AboutPanel {...panel} onNoBody={why('noBody')} />; break;
    case 'plan':
      title = plan.name; lead = plan.hold ?? (small ? `${plan.minutes} minutes, ${M.weekView(answers).filter((d) => d.kind === 'strength').map((d) => d.short).join(', ')}.` : `${plan.minutes} minutes, with ${plan.warmup} to warm up. ${M.daysPhrase(answers.days)}.`);
      body = <PlanPanel plan={plan} picked={picked} onPick={(i) => { setPicked(i); show(plan.moves[i].move, { reps: 4 }); }} onHow={() => { setSheet({ kind: 'howto' }); show(move.move, { reps: 6 }); }} onSwap={() => setSheet({ kind: 'swap' })} onReasons={() => setSheet({ kind: 'reasons' })} />;
      action = { label: 'Try the first with me', go: () => forward() }; break;
    case 'try':
      title = trying === 'before' ? `Shall we? ${firstMove.name}, three times` : trying === 'going' && !counts ? 'Three of these, at your own pace' : trying === 'going' ? (rep ? `${COUNT_WORD[rep]}${rep < TRY_REPS ? '. And again' : '!'}` : 'Move with me') : 'Your first three, done';
      lead = trying === 'done' ? 'That’s how all of it feels: small, steady, together.' : MOVES[firstMove.move].cues[Math.min(rep, MOVES[firstMove.move].cues.length - 1)] ?? 'In through your nose, slowly out.';
      action = trying === 'before' ? { label: 'Do three with me', go: () => { setRep(0); setTrying('going'); show(firstMove.move, { reps: TRY_REPS }); } } : trying === 'going' && !counts ? { label: rep + 1 < TRY_REPS ? `That’s ${COUNT_WORD[rep + 1].toLowerCase()}` : 'That’s three', go: () => { const n = rep + 1; setRep(n); if (n >= TRY_REPS) { setTrying('done'); show('cheer'); } } } : trying === 'going' ? { label: 'Stop here', go: () => { setTrying('before'); setRep(0); show(firstMove.move, { reps: undefined }); } } : { label: 'What’s next?', go: () => forward() };
      if (trying === 'before' || (trying === 'going' && !counts)) second = <Quiet label="Not now" onPress={() => forward()} testID="on2-skip" />; else if (trying === 'done') second = <Quiet label="Three more" icon="rotate-ccw" onPress={() => { setRep(0); setTrying('going'); show(firstMove.move, { reps: TRY_REPS }); }} testID="on2-again" />;
      break;
    case 'ready':
      if (started) { title = 'Off we go'; lead = `${plan.name} opens here, with ${plan.warmup} minutes of warming up first. This preview stops before the workout.`; action = { label: 'Back to my plan', go: () => { setStarted(false); show('rest'); } }; break; }
      title = 'Your plan is ready'; lead = 'When shall we start?'; body = <ReadyPanel {...panel} plan={plan} next={next} />;
      action = answers.start.when === 'next' ? { label: next ? `See you ${DAY_NAMES[next]}` : 'See you soon', go: () => setSheet({ kind: 'account' }) } : { label: 'See today’s workout', go: () => setSheet({ kind: 'confirm' }) };
      second = <Quiet label="Save it with an account" icon="lock-keyhole" onPress={() => setSheet({ kind: 'account' })} testID="on2-save" />;
      break;
  }
  if (M.SKIPPABLE.includes(step) && step !== 'try' && care !== 'pause' && !second) second = <Quiet label={small ? 'Skip' : 'Skip this one'} onPress={() => { const a = M.skipStep(step, answers); setAnswers(a); forward(a); }} testID="on2-skip" />;
  const press = () => { if (gate.ready) action.go(); else { setNudge(gate.reason ?? null); show('offer'); } };
  /** On a small phone a short second way sits beside the first. */
  const beside = small && second !== null && step !== 'welcome' && step !== 'ready' && step !== 'try' && !(step === 'care' && care !== 'ask');
  const line = nudge ?? (said ? says[said] : null) ?? lead;

  const spoken = <T role="lead" tone={nudge ? 'care' : said ? 'ink' : 'soft'} live testID="on2-line">{line}</T>;
  const way = M.progress(step), going = step === 'try' && trying === 'going', lying = MOVES[doing.act].kind === 'exercise';
  const bottom = (sheet ? cover : foot) + (small ? space.s14 : space.s24), top = sheet ? space.s32 * 2 : head + space.s8 + (step === 'try' && trying !== 'before' ? size.stone + space.s14 : 0);
  const onBeat = useCallback((b: Beat) => { beat.setValue(b.move === 'rest' ? 0 : b.depth); turn.setValue(b.t); }, [beat, turn]);
  const spots = step === 'care' && care !== 'check' ? answers.care.areas.filter((k): k is SpotId => k !== 'other') : step === 'care' ? answers.care.areas.filter((k): k is SpotId => k !== 'other') : [];
  const soon = useMemo<MoveId[]>(() => step === 'look' || step === 'goal' ? M.GOALS.map((g) => g.move) : step === 'experience' ? M.EXPERIENCES.map((e) => e.move) : step === 'week' || step === 'kit' ? ['march', M.JUST_ME.move, ...M.KIT.map((k) => k.move)] : ['welcome', 'care'].includes(step) ? ['offer', 'think', 'rest'] : plan.moves.map((m) => m.move), [step, plan]);

  return (
    <KitProvider easy={easy} still={still} beat={beat} small={small}>
      <View style={s.page} testID="screen-onboarding-on2" onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setBox((b) => (b.width === width && b.height === height ? b : { width, height })); }}>
        <Stage act={doing.act} cue={doing.cue} reps={doing.reps} pace={doing.pace} playing={!(step === 'try' && trying === 'before')} still={still} top={top} bottom={bottom} light={easy ? 'plain' : LIGHT[step]} outfit={answers.outfit} glow={step === 'try' && trying === 'done'} easy={easy} spin={spin}
          yaw={step === 'care' && care === 'ask' ? (back ? 180 : 12) : doing.yaw} muscles={muscles && (step === 'plan' || step === 'try') && lying} spots={spots} onSpot={step === 'care' && care === 'ask' && !sheet ? (id) => { tell(M.toggleArea(answers, id), 'care'); } : undefined} spotLabels={SPOT_LABELS}
          onBeat={onBeat} onRep={(n) => { listen.current?.(); if (going) { setRep(n); if (n >= TRY_REPS) { setTrying('done'); show('cheer'); } } }} onTurn={() => setTurned(true)} onStill={() => setLive(false)} soon={soon} label={`Your guide. ${MOVES[doing.act].name}.`} />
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
            {sheet ? null : (
              <View style={s.aside} pointerEvents="box-none">
                {about ? <Why about={about.label} onPress={why(about.id)} testID="on2-why" /> : null}
                {step === 'care' && care === 'ask' && live ? <Round icon="rotate-ccw" label={back ? 'Turn me to the front' : 'Turn me to see my back'} on={back} onPress={() => setBack((b) => !b)} testID="on2-turn" /> : null}
                {step !== 'plan' || !live ? null : large ? <Round icon="eye" label="Show the working muscles" on={muscles} onPress={() => setMuscles((m) => !m)} testID="on2-muscles" /> : <Pill many label="Muscles" say="Show the working muscles" on={muscles} onPress={() => setMuscles((m) => !m)} testID="on2-muscles" />}
                {(step === 'plan' || step === 'try') && muscles && live && !going ? <Why about="What lights up" onPress={why('muscles')} testID="on2-why-muscles" /> : null}
              </View>
            )}
            {step === 'try' && trying !== 'before' && !sheet ? <Stones rep={trying === 'done' ? TRY_REPS : rep} total={TRY_REPS} turn={turn} still={!counts} /> : null}
            {live && !turned && !sheet && !large && (step === 'welcome' || (step === 'plan' && !small)) ? <TurnHint still={still} /> : null}
            {step === 'care' && care === 'ask' && live && !sheet && !large && !answers.care.areas.length ? <View style={s.hint} pointerEvents="none"><T role="small">Tap where it’s sore</T></View> : null}
          </View>
          {sheet ? null : (
            <View style={[s.foot, small && s.footSmall, { maxHeight: Math.max(size.minStage, box.height - head - (small || large ? size.minStageSmall : size.minStage)) }]} pointerEvents="box-none" onLayout={(e) => setFoot(e.nativeEvent.layout.height + insets.bottom)}>
              {body || large ? <ScrollView style={[s.scroll, more && SOFT_EDGE]} onContentSizeChange={(_, h) => setTall(h)} onLayout={(e) => setShown(e.nativeEvent.layout.height)} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>{large ? spoken : null}{body}{large ? second : null}</ScrollView> : null}
              <View style={beside ? s.beside : s.under}>
                <View style={beside ? s.grow : null}><Action key={`${step}${care}${trying}`} label={action.label} waiting={!gate.ready} onPress={press} testID="on2-next" icon={going ? (counts ? 'pause' : 'check') : 'chevron-right'} /></View>
                {large ? null : second}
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
      case 'confirm': return <Confirm {...shared} plan={plan} onYes={() => { close(); setStarted(true); show(firstMove.move, { reps: undefined }); }} />;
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
