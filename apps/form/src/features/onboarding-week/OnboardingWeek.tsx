// Onboarding, "Your week takes shape". The person's own week is the picture behind every screen: it starts as plain
// silk, and each answer colours it, lifts it, fills it or softens it until the plan is simply there. Fictional and
// local: nothing is saved or sent.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { useReduceMotion } from '../shared/motionProvider';
import { NOTES, SCREEN_NAMES, type NoteId } from './copy';
import {
  DAYS, EMPTY, firstSession, MAX_GOALS, nextStep, planFor, QUESTIONS, questionNumber, readiness, sampleFor, setDay, moveDay, STEPS, SUGGESTED, trainingDays, warmUpFor, weekdayOf,
  type Answers, type Minutes, type StepId,
} from './model';
import { Button, Heading, HelpDot, LookProvider, QuietButton, RoundButton, T, useLook, type Look } from './parts';
import { DoneStep, FirstStep, FirstWorkoutSheet, MoveSheet, NoteSheet, NudgeStep, PlanStep, RestingPlan, SaveStep, SignInSheet, UrgentSheet } from './planSteps';
import { dayX, Hands, OnHem, SilkPicture, usePlay, useSilk, useWeekHands, type Scene } from './Silk';
import { CheckStep, DayKeys, GentleStep, GoalSilks, LookStep, PauseStep, PlaceStep, StartStep, WeekStep, YouStep, type StepProps } from './steps';
import { MarkKey, WeekStage } from './WeekStage';
import { bandsFor, clear, motion as M, placeSky, clearScale, geo, S, scaleCap, shortHeight, shortTitle, silks, eveningSky, space, standard, type, welcomeSilk } from './weektokens';

const TITLES: Partial<Record<StepId, { title: string; note?: NoteId }>> = {
  goals: { title: 'What matters most?', note: 'goals' },
  week: { title: 'Which days suit?', note: 'week' },
  start: { title: 'How much have you done before?', note: 'start' },
  place: { title: 'Where will you be?', note: 'place' },
  gentle: { title: 'Anything to go easy on?', note: 'gentle' },
  'gentle-check': { title: 'Is any of it new, severe or getting worse?', note: 'gentle' },
  'gentle-pause': { title: 'Let’s get that checked first.' },
  you: { title: 'Your age, if you like', note: 'you' },
  look: { title: 'How should it look?', note: 'look' },
  plan: { title: 'The week you built', note: 'plan' },
  first: { title: 'Try one movement' },
  nudge: { title: 'Would you like a reminder?' },
  save: { title: 'Keep your week' },
};

/** The most of the screen the week may take on each step, and the room each question needs under it. */
const SHARE: Record<StepId, number> = {
  welcome: 0.74, goals: 0.24, week: 0.55, start: 0.36, place: 0.3, gentle: 0.34, 'gentle-check': 0.36, 'gentle-pause': 0.32, you: 0.38, look: 0.42,
  plan: 0.4, first: 0.34, nudge: 0.46, save: 0.42, done: 0.52,
};
const NEEDS: Record<StepId, number> = {
  welcome: 148, goals: 452, week: 236, start: 350, place: 428, gentle: 300, 'gentle-check': 350, 'gentle-pause': 380, you: 300, look: 270,
  plan: 330, first: 360, nudge: 250, save: 320, done: 200,
};

type Sheet = { kind: 'note'; note: NoteId } | { kind: 'sign-in' } | { kind: 'urgent' } | { kind: 'move'; day: number; slot: string } | { kind: 'first' } | null;

function tellFrame(step: StepId) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen: SCREEN_NAMES[step] }, '*');
}

export function OnboardingWeek({ initialStep, today = weekdayOf(new Date()) }: { initialStep?: string; today?: number }) {
  const first: StepId = (STEPS as readonly string[]).includes(initialStep ?? '') ? initialStep as StepId : 'welcome';
  const [answers, setAnswers] = useState<Answers>(() => sampleFor(first));
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const window_ = useWindowDimensions();
  const still = useReduceMotion();
  const preview = usePreviewTextScale() ?? 1;
  const easier = answers.look === 'clear';
  const scale = preview * (easier ? clearScale : 1);
  const size = box ?? { width: Math.min(402, window_.width), height: Math.min(874, window_.height) };
  const look = useMemo<Look>(() => ({
    p: easier ? clear : standard, easier, scale, large: scale * Math.max(1, Platform.OS === 'web' ? 1 : window_.fontScale) >= 1.45, still, width: size.width, short: size.height < shortHeight,
  }), [easier, scale, still, size.width, size.height, window_.fontScale]);
  return (
    <LookProvider value={look}>
      <View testID="onboarding-week" style={[S.root, { backgroundColor: look.p.page }]} onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) setBox((b) => (b && b.width === width && b.height === height ? b : { width, height }));
      }}>
        <Flow first={first} answers={answers} setAnswers={setAnswers} height={size.height} today={today} />
      </View>
    </LookProvider>
  );
}

function Flow({ first, answers, setAnswers, height, today }: { first: StepId; answers: Answers; setAnswers: (next: (a: Answers) => Answers) => void; height: number; today: number }) {
  const look = useLook();
  const { p, large, still, width, easier, short } = look;
  const insets = useSafeAreaInsets();
  const [trail, setTrail] = useState<StepId[]>(() => (first === 'welcome' ? ['welcome'] : ['welcome', first]));
  const [touched, setTouched] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [usual, setUsual] = useState<Minutes>(30);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [reps, setReps] = useState(0);
  const [account, setAccount] = useState<string | null>(null);
  /** The answers as they were when one was opened from the finished week; Back puts them back. */
  const [before, setBefore] = useState<Answers | null>(null);
  const editing = before !== null;
  const [held, setHeld] = useState<{ day: number; minutes: number | null } | null>(null);
  /** The day being read out while the finished week introduces itself. */
  const [reading, setReading] = useState<number | null>(null);
  const movedAt = useRef(0);
  const [left, setLeft] = useState(false);
  const [played, setPlayed] = useState(false);
  const step = trail[trail.length - 1];
  const fading = trail.length === 2;
  const scroller = useRef<ScrollView | null>(null);

  useEffect(() => { tellFrame(step); }, [step]);
  const update = useCallback((patch: Partial<Answers>) => setAnswers((a) => ({ ...a, ...patch })), [setAnswers]);
  const plan = useMemo(() => planFor(answers), [answers]);
  const days = trainingDays(answers.sessions);
  const firstDay = firstSession(answers.sessions, today);
  /** Days that are kept but have nothing in them yet, because every movement would load an area waiting to be checked. */
  const kept = days.filter((day) => !plan[day]);
  const resting = days.length > 0 && kept.length === days.length;
  const showing = step === 'plan' && !resting ? (selected !== null && answers.sessions[selected] ? selected : days.includes(firstDay) ? firstDay : days[0] ?? 0) : null;
  const session = showing === null ? null : plan[showing];

  /* the scene: how much of the screen the week takes at each step */
  const top = insets.top + geo.header;
  const wide = step === 'week' || step === 'plan' || step === 'done';
  const share = SHARE[step];
  const base = Math.round(large ? Math.max(top + 104, height * (step === 'welcome' ? 0.62 : 0.26)) : Math.max(top + (step === 'goals' || (step === 'week' && !days.length) ? 84 : short ? (step === 'gentle-check' ? 108 : 134) : 116), Math.min(height * share, height - NEEDS[step] - geo.labels - geo.footer - insets.bottom)));
  const rest = step === 'welcome' ? Math.min(geo.rest.welcome, height * 0.18) : wide ? geo.rest.hero : geo.rest.compact;
  const titleInSky = !large && (step === 'week' || (wide && !short));
  const landed = STEPS.indexOf(step) >= STEPS.indexOf('plan');
  const skyRoom = (titleInSky ? (short ? 38 : 48) : 4) + (landed ? 52 : 26);
  const most = Math.max(40, Math.min(Math.min(width, geo.maxWidth) * geo.hill, base - rest - top - skyRoom));
  const heightFor = useCallback((minutes: number) => (minutes === 0 ? 0 : minutes === 20 ? most * 0.6 : minutes === 30 ? most * 0.76 : most), [most]);
  const heights = useMemo(() => (step === 'welcome' ? [0, 0, 0, 0, 0, 0, 0] : answers.sessions.map((minutes, day) => (plan[day] ? heightFor(minutes) * (day === reading ? M.readLift : 1) : 0))), [answers.sessions, heightFor, plan, reading, step]);
  const number = questionNumber(step);
  // While there are questions the sun crosses the sky, one step for each. Then it comes down on the first session.
  const skyTop = top + (titleInSky ? (short ? 44 : 52) : 0);
  const skySun = short ? geo.sun.short : geo.sun.sky;
  // The warm-up is named beside the first session, where there is room for it.
  const roomy = step === 'you' && !large && heights[firstDay] > 0 && base - rest - heights[firstDay] - geo.callout >= top - space.s;
  const sky_ = clearSky(0.1 + (((number ?? 1) - 1) / 6) * 0.8, { width, r: skySun, top: skyTop, ground: base - rest, heights, quiet: step !== 'goals', label: roomy ? dayX(firstDay, width) : null });
  // The first sun fills the sky the headline leaves free, whatever the lettering or text size.
  const headline = type.hero.lineHeight * Math.min(look.scale, scaleCap.hero ?? 1) * (short ? shortTitle : 1) * 3;
  const welcomeSun = Math.max(30, Math.min(geo.sun.welcome, height * 0.095, (base - rest - top - headline - space.m) / 1.3));
  const scene: Scene = { base, rest, heights, sunX: step === 'welcome' ? width * 0.7 : number ? sky_.x : dayX(firstDay, width),
    sunR: step === 'welcome' ? welcomeSun : number ? skySun : geo.sun.small, sunY: sky_.y, ride: number ? 0 : 1, swell: step === 'welcome' ? 11 : 0, loose: step === 'welcome' ? geo.loose.welcome : geo.loose.week };
  const silk = useSilk(scene, width, still);
  const kick = useCallback((day: number) => silk.kick(dayX(day, width)), [silk, width]);

  const up = () => scroller.current?.scrollTo({ y: 0, animated: false });
  const go = useCallback((next: StepId) => { movedAt.current = Date.now(); setTrail((t) => [...t, next]); setTouched(null); scroller.current?.scrollTo({ y: 0, animated: false }); }, []);
  const toPlan = () => { movedAt.current = Date.now(); setBefore(null); setTouched(null); setTrail((t) => t.slice(0, t.lastIndexOf('plan') + 1)); up(); };
  const back = () => {
    // Leaving a change half way keeps the week as it was.
    if (before && trail[trail.length - 2] === 'plan') { setAnswers(() => before); toPlan(); return; }
    setTrail((t) => (t.length > 1 ? t.slice(0, -1) : t)); setTouched(null); up();
  };
  const next = nextStep(step, answers);
  const more = next === 'gentle-check' || next === 'gentle-pause';
  const slip = () => Date.now() - movedAt.current < M.settle;
  const forward = () => {
    if (slip()) return;
    // Coming from the finished week to change one answer goes straight back to it.
    if (editing && !more) toPlan(); else go(next);
  };
  const skip = () => {
    if (slip()) return;
    if (step === 'gentle' || step === 'gentle-check') update(step === 'gentle' ? { areas: [], areasNone: false, check: null } : { check: 'skipped' });
    if (step === 'you') update({ age: null, warmUp: null });
    if (editing) { toPlan(); return; }
    go(step === 'gentle' || step === 'gentle-check' ? 'you' : step === 'you' ? 'look' : step === 'first' ? 'nudge' : step === 'nudge' ? 'save' : 'done');
  };
  const change = (to: StepId) => { setBefore(answers); go(to); };

  const arrived = step === 'plan' && trail[trail.length - 2] === 'look';
  useEffect(() => {
    if (still || (step !== 'done' && step !== 'plan')) return undefined;
    const waits = arrived && !editing
      // The finished week is read out once, session by session, before it rests on the first one.
      ? [...days.map((day, i) => setTimeout(() => setReading(day), 420 + i * M.readOut)), setTimeout(() => setReading(null), 420 + days.length * M.readOut)]
      : [setTimeout(silk.wave, 260)];
    return () => { waits.forEach(clearTimeout); setReading(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  /* hands on the week */
  const drop = useCallback((from: number, to: number, minutes: number) => {
    setHeld(null);
    setAnswers((a) => {
      const next = from !== to ? moveDay(a.sessions, from, to) : setDay(a.sessions, from, minutes as Minutes | 0);
      return step === 'plan' && !next.some(Boolean) ? a : { ...a, sessions: next };
    });
    if (step === 'week') setTouched(to); else setSelected(to);
    kick(to);
  }, [kick, setAnswers, step]);
  const hold = useCallback((day: number, minutes: number | null) => { setHeld({ day, minutes }); if (step === 'week') setTouched(day); }, [step]);
  const hands = useWeekHands({ state: silk, enabled: step === 'week' || step === 'plan', heightFor, onDrop: drop, onHold: hold });
  const play = usePlay(silk, step === 'welcome', useCallback(() => setPlayed(true), []));
  const onDay = step === 'week' ? (day: number) => {
    if (hands.busy.current) return;
    // A tap only ever adds a session or picks one up. Taking one away has its own button.
    if (!answers.sessions[day]) update({ sessions: setDay(answers.sessions, day, usual) });
    setTouched(day);
    kick(day);
  } : step === 'plan' ? (day: number) => { if (answers.sessions[day] && !hands.busy.current) { setSelected(day); kick(day); } } : undefined;
  const dayLabel = (day: number) => `${DAYS[day]}${day === today ? ', today' : ''}: ${answers.sessions[day] ? `${answers.sessions[day]} minute session${plan[day] ? '' : ', kept for later'}` : answers.walks[day] ? 'easy walk' : 'rest'}`;

  const ready = readiness(step, answers);
  const bands = easier ? step === 'welcome' && !answers.goals.length ? welcomeSilk : bandsFor(answers.goals, true) : step === 'welcome' && !answers.goals.length ? welcomeSilk : bandsFor(answers.goals, false);
  const sky = easier ? [p.skyTop, p.skyMid, p.skyLow] : answers.nudge === 'evening' && STEPS.indexOf(step) >= STEPS.indexOf('nudge') ? eveningSky : answers.place ? placeSky[answers.place] : [p.skyTop, p.skyMid, p.skyLow];
  const asked = STEPS.indexOf(step);
  const detail = answers.kit.length ? 'kit' as const : answers.start ? 'sets' as const : 'plain' as const;
  const colours = easier ? [p.ink, p.sun] : answers.goals.length ? [bands[0], bands[1]] : [silks.comeback.main, silks.everyday.main];
  const when = firstDay === today ? 'today, whenever you like' : (firstDay - today + 7) % 7 === 1 ? `tomorrow, ${DAYS[firstDay]}` : DAYS[firstDay];
  const lowerTop = base + geo.labels + (large ? space.s : 0);
  const title = step === 'done' ? { title: resting ? 'Your days are saved' : firstDay === today ? 'Your week is ready' : `Your week starts ${DAYS[firstDay]}` }
    : step === 'plan' && resting ? { title: 'Your days are saved', note: 'plan' as const } : TITLES[step];
  const note = title && 'note' in title ? title.note : undefined;
  const heading = title ? <Heading title={title.title} about={note ? NOTES[note].ask : undefined} onHelp={note ? () => setSheet({ kind: 'note', note }) : undefined} /> : null;
  const props: StepProps = { answers, update, onNote: (id) => setSheet({ kind: 'note', note: id }), touched, onTouch: setTouched, held, onUrgent: () => setSheet({ kind: 'urgent' }), usual, onUsual: setUsual, kick };
  const skippable = ['gentle', 'gentle-check', 'you', 'first', 'nudge'].includes(step) && !(step === 'first' && reps >= 3) && !(editing && step === 'gentle');
  const moving = sheet?.kind === 'move' ? plan[sheet.day]?.moves.find((m) => m.slot === sheet.slot) : undefined;
  const floor = step === 'goals' && !easier ? (answers.goals.includes('comeback') ? silks.comeback.light : silks.comeback.pale) : p.page;
  const goalsHeight = height - lowerTop - 78 - insets.bottom - geo.footer;

  return (
    <View style={S.fill}>
      <SilkPicture state={silk} height={height} bands={bands} palette={p} sky={sky} still={still} easier={easier} fade={fading} lined={step === 'welcome'} />

      <View style={[S.header, { top: insets.top }]}>
        {trail.length > 1 ? <RoundButton quiet icon="arrow-left" label="Back" onPress={back} testID="week-back" /> : <View style={S.wordmark}><T role="head" allowFontScaling={false}>form</T></View>}
        <View style={S.step} accessible accessibilityRole={number ? 'progressbar' : 'text'} accessibilityLabel={number ? `Question ${number} of ${QUESTIONS.length}` : SCREEN_NAMES[step]}
          accessibilityValue={number ? { min: 1, max: QUESTIONS.length, now: number } : undefined}>
          {step === 'welcome' ? null : <T role="noteStrong" numberOfLines={1}>{number ? `${number} of ${QUESTIONS.length}` : step === 'plan' ? 'Your week' : step === 'done' ? 'Ready' : 'Optional'}</T>}
        </View>
        {step === 'welcome' ? <QuietButton label="Sign in" hint="If you have an account already" testID="week-sign-in" onPress={() => setSheet({ kind: 'sign-in' })} /> : null}
        <Pressable testID="week-aa" accessibilityRole="switch" accessibilityState={{ checked: easier }} accessibilityLabel="Easier to see" onPress={() => update({ look: easier ? 'standard' : 'clear' })}
          style={[S.aa, easier && { backgroundColor: p.action }]}><T role="strong" tone={easier ? 'onAction' : 'ink'} allowFontScaling={false}>Aa</T></Pressable>
      </View>

      {step === 'welcome' ? (
        <Hands gesture={play} style={[S.play, { top, height: base - top + geo.labels }]}><View style={S.fill} /></Hands>
      ) : null}
      {step === 'welcome' ? (
        <View style={[S.sky, { top: top + (large ? space.m : Math.max(2, height * 0.02)) }]} pointerEvents="none">
          <T role="hero" accessibilityRole="header">{large ? 'Your week takes shape here.' : 'Your week\ntakes shape\nhere.'}</T>
        </View>
      ) : null}
      {titleInSky ? <View style={[S.sky, { top: top + space.xs }]}>{heading}</View> : null}

      <WeekStage silk={silk} answers={answers} plan={step === 'welcome' ? NO_PLAN : plan} heights={heights} height={height} base={base} detail={detail} showRest={asked >= 2 && days.length > 0} kept={kept} adding={step === 'week' && days.length === 0} showNumbers={step !== 'welcome'}
        focus={reading ?? (landed && step !== 'plan' && step !== 'nudge' ? firstDay : showing)} held={held}
        reminder={landed && STEPS.indexOf(step) >= STEPS.indexOf('nudge') && (answers.nudge === 'morning' || answers.nudge === 'evening')}
        callout={roomy ? { day: firstDay, text: `${warmUpFor(answers)} min warm-up`, y: base - rest - heights[firstDay] - geo.callout } : null}
        selected={step === 'week' ? touched : showing ?? (step === 'done' ? firstDay : null)} onDay={onDay} dayRole="button" ghost={step === 'week' && !days.length ? { days: SUGGESTED, tall: heightFor(usual), foot: rest } : kept.length && step !== 'welcome' ? { days: kept, tall: heightFor(30), foot: rest } : null} hands={onDay ? hands.pan : undefined} today={today} dayLabel={dayLabel} />

      <View style={[S.lower, { top: lowerTop }]} pointerEvents="box-none">
        <OnHem state={silk} base={base} style={S.fill}>
        {step === 'goals' ? (
          <ScrollView ref={scroller} style={S.fill} contentContainerStyle={S.goalScroll} showsVerticalScrollIndicator={false} testID="week-scroll">
            <View style={S.goalHead}>{heading}<View accessibilityLiveRegion="polite"><T role="note" tone="soft">{answers.goals.length >= MAX_GOALS ? 'Three is plenty. Tap one to take it off.' : 'Up to three. The first one leads.'}</T></View></View>
            <GoalSilks {...props} height={goalsHeight} />
          </ScrollView>
        ) : (
          <ScrollView ref={scroller} key={step} style={S.fill} contentContainerStyle={S.scroll} showsVerticalScrollIndicator={false} testID="week-scroll" keyboardShouldPersistTaps="handled">
            {step === 'welcome' ? (
              <>
                <T role="body">{played ? 'Seven short questions, and every answer shapes your week.' : 'This is your week. Seven short questions shape it into a strength plan.'}</T>
                <Pressable testID="week-help" accessibilityRole="button" accessibilityLabel="Why movement matters" onPress={() => setSheet({ kind: 'note', note: 'movement' })} style={S.helpLine}>
                  <HelpDot /><T role="strong" tone="action">Why movement matters</T>
                </Pressable>
              </>
            ) : titleInSky ? null : heading}
            {step === 'week' ? <WeekStep {...props} /> : null}
            {step === 'start' ? <StartStep {...props} /> : null}
            {step === 'place' ? <PlaceStep {...props} /> : null}
            {step === 'gentle' ? <GentleStep {...props} /> : null}
            {step === 'gentle-check' ? <CheckStep {...props} /> : null}
            {step === 'gentle-pause' ? <PauseStep {...props} /> : null}
            {step === 'you' ? <YouStep {...props} /> : null}
            {step === 'look' ? <LookStep {...props} /> : null}
            {step === 'plan' && session ? <PlanStep answers={answers} session={session} keys={<DayKeys answers={answers} day={session.day} update={update} kick={kick} onDay={setSelected} />} onMove={(day, slot) => setSheet({ kind: 'move', day, slot })} onReason={change} /> : null}
            {step === 'plan' && !session ? <RestingPlan answers={answers} onReason={change} /> : null}
            {step === 'first' ? <FirstStep answers={answers} day={firstDay} reps={reps} onRep={() => { setReps(reps + 1); if (reps === 2) silk.wave(); else kick(firstDay); }} /> : null}
            {step === 'nudge' ? <NudgeStep answers={answers} onPick={(nudge) => update({ nudge })} /> : null}
            {step === 'save' ? <SaveStep choice={account} onChoose={setAccount} /> : null}
            {step === 'done' ? <DoneStep left={left} resting={resting} answers={answers} day={firstDay} when={when} onOpen={() => setSheet({ kind: 'first' })} onRestart={() => { setAnswers(() => EMPTY); setTrail(['welcome']); setReps(0); setAccount(null); setPlayed(false); setSelected(null); }} /> : null}
          </ScrollView>
        )}
        </OnHem>
        <View style={[S.footer, large && S.footerStack, { paddingBottom: insets.bottom + space.l }, { backgroundColor: floor }]}>
          <Fade colour={floor} />
          {skippable ? <QuietButton label={step === 'you' ? 'Rather not say' : step === 'first' ? 'Not now' : 'Skip'} testID="week-skip" onPress={skip} /> : null}
          {step === 'save' ? <QuietButton label="Not now, keep it on this phone" testID="week-later" onPress={() => go('done')} />
            : step === 'done' ? <Button label="Go to Today" icon="arrow-right" testID="week-today" onPress={() => { setLeft(true); silk.wave(); }} />
              : <Button testID="week-next" waiting={!ready.ready} onPress={forward} icon="arrow-right"
                label={!ready.ready ? ready.ask! : step === 'welcome' ? 'Plan my week' : editing && !more ? 'Save this change' : step === 'plan' ? (resting ? 'Keep my days' : 'Use this week') : step === 'look' ? 'See my week' : 'Continue'} />}
        </View>
      </View>

      {sheet?.kind === 'note' ? <NoteSheet note={NOTES[sheet.note]} onClose={() => setSheet(null)} colours={colours}>{sheet.note === 'plan' ? <MarkKey answers={answers} plan={plan} full /> : null}</NoteSheet> : null}
      {sheet?.kind === 'sign-in' ? <SignInSheet onClose={() => setSheet(null)} colours={colours} /> : null}
      {sheet?.kind === 'urgent' ? <UrgentSheet onClose={() => setSheet(null)} colours={colours} /> : null}
      {sheet?.kind === 'move' && moving ? <MoveSheet planned={moving} answers={answers} colours={colours} onClose={() => setSheet(null)} onSwap={(id) => update({ swaps: { ...answers.swaps, [moving.slot]: id } })} /> : null}
      {sheet?.kind === 'first' && plan[firstDay] ? <FirstWorkoutSheet session={plan[firstDay]!} answers={answers} when={when} colours={colours} onClose={() => setSheet(null)} /> : null}
    </View>
  );
}
/** Where the sun can hang for this question without touching a number, a hill or a moon. */
function clearSky(across: number, { width, r, top, ground, heights, quiet, label }: { width: number; r: number; top: number; ground: number; heights: readonly number[]; quiet: boolean; label: number | null }): { x: number; y: number } {
  const high = top + r + space.s;
  const low = quiet ? Math.max(high, ground - geo.moonRoom - r) : ground - r * 0.5;
  const y = low - (low - high) * Math.sin(Math.PI * across);
  const free = (x: number, at: number) => (label === null || Math.abs(label - x) > r + geo.calloutHalf) && heights.every((h, day) => !h || Math.abs(dayX(day, width) - x) > r + geo.numberHalf || at + r < ground - h - geo.numberRoom);
  const near = Array.from({ length: 61 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * space.s).map((by) => width * across + by).filter((x) => x > r + space.m && x < width - r - space.m);
  const beside = near.find((x) => free(x, y));
  if (beside !== undefined) return { x: beside, y };
  return { x: near.find((x) => free(x, high)) ?? width * across, y: high };
}

/** Words slip away softly under the buttons instead of being cut. */
function Fade({ colour }: { colour: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={S.fade} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" preserveAspectRatio="none"><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={colour} stopOpacity="0" /><Stop offset="1" stopColor={colour} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg>
    </View>
  );
}
const NO_PLAN = [null, null, null, null, null, null, null] as const;
