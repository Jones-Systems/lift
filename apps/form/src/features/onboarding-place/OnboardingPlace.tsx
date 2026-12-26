// Onboarding, "A place that changes around you". One scene fills the screen from first light to evening and every
// question is a moment in it. This file holds the answers, moves the camera and decides what stands on the ground.
// Fictional and local: nothing is saved, sent or started.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, ScrollView, useWindowDimensions, View, Pressable, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import Reanimated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { weekdayOf } from '../onboarding/flow';
import { Icon } from '../shared/icons';
import { useReduceMotion } from '../shared/motionProvider';
import { PlaceFigure } from './figure/PlaceFigure';
import { FIGURE_CANVAS as CANVAS } from './figure/figureTokens';
import { PERSON_FEET, PERSON_HEIGHT, PERSON_OUTDOORS, s, size } from './layout.tokens';
import {
  areaWords, buildFirstWorkout, DAY_NAMES, FIRST_ANSWERS, loadText, nextDay, onHold, ready, SAMPLE_ANSWERS, STEPS, STEP_IDS, type Answers, type GearId, type MoveId, type Place, type Prop, type FirstWorkout, type Slot, type StepId, usesWeight, withPlace,
} from './model';
import { AboutYou, Evening, GearShelf, Gentle, GentleCheck, Hopes, Keep, LightChoice, PlaceChoice, PlanStage, Trail, Week, daysLine } from './moments';
import { groundOf, paletteAt, wallOf, type Palette } from './paletteTokens';
import { Gear } from './scene/Gear';
import { Landscape } from './scene/Landscape';
import { Rooms } from './scene/Rooms';
import { Stage, useStage, type Shot } from './scene/stage';
import { DoorSheet, InfoSheet, PlanSheet, ReasonsSheet } from './sheets';
import { layout as L, motion as M } from './tokens';
import { Fade, InfoButton, MoodContext, PrimaryButton, QuietButton, useBigText, useMood, Words } from './ui';
import { GEAR_REPLY, HOPE_REPLY, PLACE_REPLY, TRAIL_REPLY, type InfoId } from './words';

/** Sub-moments inside a step. */
type Sub = 'signin' | 'check' | 'rest' | 'done' | 'begin' | null;
type Sheet = { kind: 'info'; id: InfoId } | { kind: 'plan'; slot: Slot | null } | { kind: 'reasons' } | { kind: 'door' } | null;

const LINKS: Readonly<Record<string, { step: StepId; sub: Sub; place?: Place }>> = {
  'place-home': { step: 'place', sub: null, place: 'home' }, 'place-outside': { step: 'place', sub: null, place: 'outside' }, 'place-gym': { step: 'place', sub: null, place: 'gym' },
  'welcome-signin': { step: 'welcome', sub: 'signin' },
  'gentle-check': { step: 'gentle', sub: 'check' }, 'gentle-rest': { step: 'gentle', sub: 'rest' },
  'evening-done': { step: 'evening', sub: 'done' }, 'evening-begin': { step: 'evening', sub: 'begin' },
};

function localUnit(): Answers['unit'] {
  try { return Intl.DateTimeFormat().resolvedOptions().locale.endsWith('US') ? 'lb' : 'kg'; } catch { return 'kg'; }
}

/** Tells the page that frames a private preview which moment is showing. */
function announce(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

export function OnboardingPlace({ initialStep }: { initialStep?: string }) {
  const link: { step: StepId; sub: Sub; place?: Place } = LINKS[initialStep ?? ''] ?? { step: STEP_IDS.includes(initialStep as StepId) ? (initialStep as StepId) : 'welcome', sub: null };
  const [index, setIndex] = useState(() => STEP_IDS.indexOf(link.step));
  const [sub, setSub] = useState<Sub>(link.sub);
  const [a, setA] = useState<Answers>(() => (link.place ? withPlace(sampleFor(link.step, link.sub), link.place) : sampleFor(link.step, link.sub)));
  const [reply, setReply] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [at, setAt] = useState(0);
  const [said, setSaid] = useState<string | null>(null);
  const { width, height } = useWindowDimensions();
  const [frame, setFrame] = useState({ width, height });
  const insets = useSafeAreaInsets();
  const calm = useReduceMotion();
  const big = useBigText();
  const short = frame.height < size.shortBelow || frame.width < size.narrowBelow;
  const scroll = useRef<ScrollView | null>(null);

  const step = STEPS[index];
  const look = a.look ?? 'soft';
  const place = index >= STEP_IDS.indexOf('place') ? a.place : null;
  const rain = step.id === 'gentle' && sub === 'rest';
  const p = paletteAt(step.hour, look);
  const mood = useMemo(() => ({ p, place, calm, big, short }), [p, place, calm, big, short]);
  const plan = useMemo(() => buildFirstWorkout(a), [a]);
  // What the answers do to the place itself.
  const hush: 'drops' | 'sun' | null = step.id === 'gentle' && sub === 'check' ? (onHold(a) ? 'drops' : a.worsening === 'no' ? 'sun' : null) : null;
  const clock = useMemo(() => ({ warmup: plan.warmupMinutes, rest: plan.restSeconds }), [plan.warmupMinutes, plan.restSeconds]);
  const mat = step.id !== 'evening' ? false : sub === 'begin' || a.start === 'today' ? 'out' : a.start === 'later' ? 'shelf' : 'rolled';
  const weighted = plan.moves.find((m) => m.sets[0].kg !== null && m.prop !== 'barbell');
  const tag = step.id === 'you' && weighted ? loadText(weighted.sets[0].kg, a.unit, weighted.prop) : null;
  const [gusts, setGusts] = useState(0);
  useEffect(() => { if (a.areasNone) setGusts((n) => n + 1); }, [a.areasNone]);
  const screen = sub ? `${step.id}-${sub}` : step.id;
  const shown = step.id === 'place' && a.place ? `place-${a.place}` : screen;

  useEffect(() => { announce(shown); }, [shown]);

  const update = useCallback((patch: Partial<Answers>, words?: string) => {
    setA((current) => ({ ...current, ...patch }));
    setReply(words ?? null);
  }, []);
  const show = (next: number, nextSub: Sub = null) => {
    setIndex(Math.min(STEPS.length - 1, Math.max(0, next)));
    setSub(nextSub); setReply(null); setSaid(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const onward = () => {
    if (step.id === 'gentle') {
      if (!sub && a.areas.length) { show(index, 'check'); return; }
      if (sub === 'check' && onHold(a)) { show(index, 'rest'); return; }
    }
    if (step.id === 'you') setAt(0);
    if (step.id === 'evening') { show(index, 'done'); return; }
    show(index + 1);
  };
  const back = () => {
    if (sub === 'rest') show(index, 'check');
    else if (sub) show(index);
    // Coming back to "Go gently" lands on the last part that was answered.
    else if (STEP_IDS[index - 1] === 'gentle' && a.areas.length) show(index - 1, onHold(a) ? 'rest' : 'check');
    else show(index - 1);
  };

  // With very large words the welcome scrolls as one page, so nothing is hidden behind its buttons.
  const tuck = big && step.id === 'welcome';
  // Bare words outside get plain ground behind them, clear of the grass and flowers.
  const backed = big || (place === 'outside' && (step.id === 'plan' || step.id === 'you' || sub === 'rest'));
  const open = ready(step.id, a, sub === 'check');
  const view = moment();

  /* ---------------- what each moment says ---------------- */

  function moment(): { title: string; lead: string; info?: InfoId; infoLabel?: string; controls: ReactNode; footer: ReactNode } {
    const go = (label = 'Carry on', extra?: ReactNode, beside = false) => beside && short && !big ? (
      <View style={s.beside}>{extra}<View style={s.fill}><PrimaryButton testID="place-continue" label={open.ok ? label : open.hint} disabled={!open.ok} onPress={onward} /></View></View>
    ) : (
      <>
        <PrimaryButton testID="place-continue" label={open.ok ? label : open.hint} disabled={!open.ok} onPress={onward} />
        {extra}
      </>
    );
    const part = { a, update };
    switch (step.id) {
      case 'welcome':
        if (sub === 'signin') return {
          title: 'Welcome back.', lead: 'Sign in, and your place and your plan come with you.',
          controls: <Keep verb="Sign in" said={said} onChoose={(what) => setSaid(what === 'apple' ? 'Apple’s sign-in would open here. This is a preview, so nothing happens yet.' : 'Email sign-in would open here. This is a preview, so nothing happens yet.')} />,
          footer: <PrimaryButton testID="place-start-new" icon={null} label="I’m new here" onPress={() => show(index)} />,
        };
        return {
        title: 'A place to get strong, at your pace.', lead: 'Answer a few easy questions and watch it become yours.',
        controls: <View style={s.wrap}><InfoButton testID="place-why-movement" ink="ground" about="Why movement matters" label="Why movement matters" onPress={() => setSheet({ kind: 'info', id: 'movement' })} /></View>,
        footer: go('Step inside', <QuietButton testID="place-sign-in" label="I already have an account" onPress={() => show(index, 'signin')} />),
      };
      case 'light': return { title: 'How’s the light?', lead: 'Pick what’s easy on your eyes. The sun up top changes it any time.', info: 'light', infoLabel: 'About the two looks', controls: <LightChoice {...part} />, footer: go() };
      case 'hopes': return { title: 'What matters to you?', lead: 'Pick up to three, and watch the view.', info: 'hopes', controls: <Hopes {...part} replies={HOPE_REPLY} />, footer: go() };
      case 'trail': return { title: 'How far along are you?', lead: 'With strength training. Any place on the trail is a good one.', info: 'trail', controls: <Trail {...part} replies={TRAIL_REPLY} />, footer: go() };
      case 'week': return { title: 'Light the days that suit you.', lead: a.days.length >= 2 ? daysLine(a.days) : 'Light at least two.', info: 'week', infoLabel: 'How many days?', controls: <Week {...part} />, footer: go() };
      case 'place': return { title: 'Where will you move?', lead: a.place ? PLACE_REPLY[a.place] : 'Pick one and we’ll build it around you.', controls: <PlaceChoice {...part} replies={PLACE_REPLY} />, footer: go() };
      case 'gear': return { title: a.place === 'gym' ? 'What do you like to use?' : 'What’s already there?', lead: a.place === 'gym' ? 'Tap your favorites, and they’ll find their spot.' : 'Tap what you have, and it’ll find its spot.', info: 'gear', infoLabel: 'What this changes', controls: <GearShelf {...part} replies={GEAR_REPLY} />, footer: go() };
      case 'gentle':
        if (sub === 'check') return { title: 'Is it new, severe or getting worse?', lead: `For ${areaWords(a.areas)}. If it is, we’ll suggest getting it checked first.`, info: 'gentle', controls: <GentleCheck {...part} />, footer: go() };
        if (sub === 'rest') return {
          title: 'Let’s get that checked first.', lead: 'New, severe or worsening pain should be checked by a clinician before you train it.',
          controls: (
            <View style={s.stack}>
              <Words role="strong" style={s.textCenter}>{a.areas.includes('other') ? 'Until then, your plan keeps to the gentlest movements.' : `Until then, your plan rests ${areaWords(a.areas)} and keeps everything else gentle.`}</Words>
              <QuietButton testID="place-urgent" icon="info" label="When to get urgent care" onPress={() => setSheet({ kind: 'info', id: 'urgent' })} />
            </View>
          ), footer: go('Carry on gently'),
        };
        return {
          title: 'Any sore spots?', lead: 'Old injuries and surgeries count too. This isn’t a diagnosis.', info: 'gentle', controls: <Gentle {...part} />,
          footer: go('Carry on', <QuietButton testID="place-skip" label={short && !big ? 'Skip' : 'Skip this'} onPress={() => { setA((c) => ({ ...c, areas: [], areasNone: false, areasSkipped: true, worsening: null, swaps: {} })); show(index + 1); }} />, true),
        };
      case 'you': return {
        title: 'A little about you.', lead: usesWeight(a) ? 'Both optional. Each one says what it changes.' : 'Optional. We don’t need your weight, because nothing in your plan uses it.', info: 'you',
        controls: <AboutYou {...part} />,
        footer: go(a.age === null && a.weightKg === null ? 'I’d rather not say' : 'Carry on'),
      };
      case 'plan': return {
        title: plan.moves.length ? 'Here’s your first plan.' : 'Let’s wait a little.', lead: plan.reasons[0],
        controls: <PlanStage plan={plan} a={a} at={Math.min(at, plan.moves.length - 1)} onAt={setAt} onOpen={() => setSheet({ kind: 'plan', slot: null })} onReasons={() => setSheet({ kind: 'reasons' })} />,
        footer: go(plan.moves.length ? 'Looks good' : 'Carry on'),
      };
      case 'keep': return {
        title: 'Keep this place?', lead: 'Saving makes an account, so it’s all here next time. Until then your answers stay on this phone.', info: 'keep', infoLabel: 'What saving does',
        controls: <Keep said={said} onChoose={(what) => setSaid(what === 'apple' ? 'Apple’s sign-in would open here. This is a preview, so nothing was made.' : 'Email sign-up would open here. This is a preview, so nothing was made.')} />,
        footer: go(said ? 'Carry on' : 'Not now'),
      };
      default: {
        const first = DAY_NAMES[nextDay(a.days, weekdayOf(new Date()))];
        const some = plan.moves.length > 0;
        if (sub === 'begin') return {
          title: 'Ready when you are.', lead: 'Your workout would open here with the warm-up on screen and no clock running. This preview stops at the door.',
          controls: some ? <Words role="strong" style={s.textCenter}>{`First up: ${plan.warmupMinutes} easy minutes to warm up, then ${plan.moves[0].name.toLowerCase()}.`}</Words> : null,
          footer: <PrimaryButton testID="place-back-evening" icon={null} label="Back to choosing a time" onPress={() => show(index)} />,
        };
        if (sub === 'done') return {
          title: a.start === 'tomorrow' ? `See you ${first}.` : a.start === 'today' ? 'See you in a bit.' : 'It’s here when you are.',
          lead: a.start === 'tomorrow' ? 'Your mat is by the wall, and your lanterns are lit.' : a.start === 'today' ? 'The mat is out, and your lanterns are lit.' : 'Your lanterns are lit. Come by whenever it suits you.',
          controls: <Words role="strong" style={s.textCenter}>{`${a.days.length} days a week. ${some ? `About ${plan.minutes} minutes to begin, with ${plan.moves.length} movements.` : 'Your first workout waits until that’s been checked.'}`}</Words>,
          footer: <><PrimaryButton testID="place-finish" label="Go to Today" onPress={() => setReply('Today would open here, with this plan on it.')} /><QuietButton testID="place-again" label="Walk through it again" onPress={() => { setA({ ...FIRST_ANSWERS, unit: a.unit }); show(0); }} /></>,
        };
        return {
          title: 'When’s good for you?', lead: 'Your first workout waits for you. It never starts by itself.', controls: <Evening {...part} day={first} onPeek={some ? () => setSheet({ kind: 'door' }) : null} />,
          footer: <PrimaryButton testID="place-continue" label={a.start && a.start !== 'later' ? 'That suits me' : 'Decide later'} onPress={() => { if (!a.start) setA((c) => ({ ...c, start: 'later' })); onward(); }} />,
        };
      }
    }
  }

  /* ---------------- camera ---------------- */

  const [band, setBand] = useState<{ key: string; top: number; bottom: number } | null>(null);
  const measured = useRef({ title: 0, controls: 0 });
  const headerHeight = insets.top + size.header;
  const measure = (part: 'title' | 'controls') => (e: LayoutChangeEvent) => {
    const { y, height: h } = e.nativeEvent.layout;
    measured.current[part] = part === 'title' ? y + h : y;
    const { title, controls } = measured.current;
    if (controls > 0) setBand((b) => (b && b.top === title && b.bottom === controls && b.key === screen ? b : { key: screen, top: title, bottom: controls }));
  };
  const topLine = headerHeight + (band?.top ?? frame.height * 0.16);
  const bottomLine = headerHeight + (band?.bottom ?? frame.height * 0.6);
  const shot = shotFor(step.id, !!place, frame, topLine, bottomLine);

  return (
    <MoodContext.Provider value={mood}>
      <View testID="onboarding-place" style={[s.root, CLIP, { backgroundColor: groundOf(p, place) }]}
        onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (w && h && (w !== frame.width || h !== frame.height)) setFrame({ width: w, height: h }); }}>
        <Stage palette={p} width={frame.width} height={frame.height} shot={shot} calm={calm}>
          <View style={[s.scene, CLIP]} pointerEvents="none">
          <Landscape goals={index >= 2 ? a.goals : NONE} trail={index >= 3 ? a.experience : null} moment={index} rain={rain} minutes={index >= 4 ? a.minutes : null} hush={hush} settle={step.id === 'evening'} />
          <Rooms place={place} days={a.days} lit={sub === 'done' || sub === 'begin'} breeze={gusts} drops={hush === 'drops' || rain} clock={index >= 8 ? clock : null} />
          <Gear place={place} gear={index < 6 ? NONE : step.id === 'plan' ? a.gear.filter((g) => !inUse(plan.moves[Math.min(at, plan.moves.length - 1)]).includes(g)) : a.gear} areas={index >= 7 ? a.areas : NONE} mat={mat} tag={tag} bell={index >= 11 && a.nudge} />
          <EarlyBird here={step.id === 'welcome'} room={bottomLine - topLine} feet={bottomLine - shot.horizon - size.feetAbove} />
          <Person step={step.id} sub={sub} a={a} plan={plan} at={at} zoom={shot.roomZoom} />
          </View>
          {place && !big ? <Veil height={headerHeight + (band?.top ?? 0) + size.veil} color={wallOf(p, place)} solid={headerHeight + (band?.top ?? 0)} /> : null}
          <View style={big ? { paddingTop: insets.top, backgroundColor: wallOf(p, place) } : { paddingTop: insets.top }}>
          <Header index={index} onBack={index > 0 || sub ? back : null} look={look} onLook={() => setA((c) => ({ ...c, look: look === 'clear' ? 'soft' : 'clear' }))} />
          </View>
          <ScrollView ref={scroll} style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" testID="place-scroll">
            <View onLayout={measure('title')} style={big ? { backgroundColor: wallOf(p, place) } : undefined}>
              <Arrive key={`t-${screen}`} part="title" index={index}>
                <View style={[s.title, s.column]}>
                  {step.id === 'welcome' ? <Words role="heading" ink="sky" testID="place-wordmark">form</Words> : null}
                <View style={s.titleRow}>
                  <Words role={step.id === 'welcome' ? 'hero' : 'title'} ink="sky" accessibilityRole="header" style={s.fill}>{view.title}</Words>
                  {view.info ? <View style={s.infoBeside}><InfoButton testID="place-info" about={view.infoLabel ?? 'Why we ask'} onPress={() => setSheet({ kind: 'info', id: view.info as InfoId })} /></View> : null}
                </View>
                <View style={big || !SPEAKS.has(step.id) || sub ? undefined : p.look === 'clear' ? s.leadRoomClear : s.leadRoom}><Words ink="sky" accessibilityLiveRegion="polite" testID="place-reply">{reply ?? view.lead}</Words></View>
                </View>
              </Arrive>
              {big ? <Fade color={wallOf(p, place)} below /> : null}
            </View>
            <View style={{ flexGrow: 1, minHeight: short ? (DENSE.has(step.id) ? size.minGapDense : size.minGapShort) : size.minGap }} pointerEvents="none" />
            <View onLayout={measure('controls')} style={backed ? { backgroundColor: groundOf(p, place) } : undefined}>
              {backed ? <Fade color={groundOf(p, place)} /> : null}
              <Arrive key={`c-${screen}`} part="controls" index={index}>
                <View style={[s.controls, s.column]}>{view.controls}{tuck ? <View>{view.footer}</View> : null}</View>
              </Arrive>
            </View>
          </ScrollView>
          {tuck ? null : <View style={[s.footer, s.column, { paddingBottom: Math.max(insets.bottom, size.footerPad) }]}>
            <Fade color={groundOf(p, place)} />
            {view.footer}
          </View>}
        </Stage>
        {sheet?.kind === 'info' ? <InfoSheet id={sheet.id} onClose={() => setSheet(null)} /> : null}
        {sheet?.kind === 'reasons' ? <ReasonsSheet plan={plan} onClose={() => setSheet(null)} /> : null}
        {sheet?.kind === 'plan' ? <PlanSheet plan={plan} a={a} first={sheet.slot} onClose={() => setSheet(null)} onSwap={(slot: Slot, id: MoveId) => setA((c) => ({ ...c, swaps: { ...c.swaps, [slot]: id } }))} /> : null}
        {sheet?.kind === 'door' ? <DoorSheet plan={plan} a={a} onClose={() => setSheet(null)} onStart={() => { setSheet(null); show(index, 'begin'); }} /> : null}
      </View>
    </MoodContext.Provider>
  );
}

const NONE: readonly never[] = [];

/** Moments that answer back in the line under the title; it keeps room for two lines so nothing below it moves. */
const SPEAKS: ReadonlySet<StepId> = new Set<StepId>(['hopes', 'trail', 'week', 'place', 'gear', 'gentle', 'plan', 'evening']);

/** On the web `hidden` can still be scrolled when a button takes focus; `clip` cannot. */
const CLIP = Platform.OS === 'web' ? ({ overflow: 'clip' } as unknown as ViewStyle) : null;

/** Moments with the most to choose from give the picture a little less room on small phones. */
const DENSE: ReadonlySet<StepId> = new Set<StepId>(['gear', 'you', 'hopes', 'trail']);

/** What the person has picked up or is using, so the room does not show it twice. */
function inUse(move: FirstWorkout['moves'][number] | undefined): GearId[] {
  const held: Partial<Record<Prop, GearId>> = { dumbbells: 'dumbbells', kettlebell: 'kettlebell', barbell: 'barbell', band: 'bands', cable: 'machines' };
  const using = move ? held[move.prop] : undefined;
  return [...(using ? [using] : []), ...(move?.support === 'chair' || move?.support === 'bench' ? [move.support] : [])];
}

/** Answers a reviewer sees when a link opens a later moment; the first moments start blank. */
function sampleFor(step: StepId, sub: Sub): Answers {
  const at = STEP_IDS.indexOf(step);
  const base: Answers = { ...FIRST_ANSWERS, unit: localUnit() };
  if (at <= 2) return base;
  const seen = { ...SAMPLE_ANSWERS, unit: base.unit };
  if (sub === 'rest') return { ...seen, worsening: 'unsure' };
  if (sub === 'check') return { ...seen, worsening: null };
  return {
    ...seen, ...(at <= 3 ? { experience: null } : null), ...(at <= 5 ? { place: null } : null), ...(at <= 6 ? { gear: [] } : null),
    ...(at <= 7 ? { areas: [], worsening: null } : null), ...(at <= 8 ? { age: null, weightKg: null } : null),
  };
}

/**
 * Where the camera stands. `top` is the last line of the title and `bottom` the first line of the controls, both in
 * screen points, so the busy part of the picture always lands between the words, on any phone.
 */
function shotFor(step: StepId, built: boolean, frame: { width: number; height: number }, top: number, bottom: number): Shot {
  const unit = Math.min(frame.width / L.world, L.maxUnit);
  const gap = Math.max(size.minGapDense, Math.min(bottom, frame.height) - top);
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  if (built) {
    const near = step === 'place' ? 1.18 : step === 'gentle' || step === 'plan' ? 1.08 : step === 'evening' || step === 'keep' ? 1.12 : 1;
    const z = clamp(gap / (415 * unit), 0.5, near);
    const floor = top + gap - 92 * z * unit;
    return { x: step === 'you' ? 214 : step === 'keep' ? 178 : 195, zoom: z, roomZoom: z, floor, horizon: floor - 168 * z * unit };
  }
  const close = step === 'trail' ? 1.35 : step === 'light' || step === 'place' ? 1.3 : step === 'week' ? 1.2 : step === 'hopes' ? 1.06 : 1;
  const zoom = clamp(gap / (225 * unit), 0.66, close);
  const horizon = top + gap * (step === 'welcome' ? 0.66 : 0.72);
  return { x: step === 'trail' ? 235 : step === 'light' ? 178 : 195, zoom, roomZoom: 0.9, horizon, floor: horizon + 168 * unit };
}

/** The way through the day: a low arc from left to right with a small sun on it. */
function Header({ index, onBack, look, onLook }: { index: number; onBack: (() => void) | null; look: 'soft' | 'clear'; onLook: () => void }) {
  const { p, calm } = useMood();
  const [w, setW] = useState(0);
  const last = STEPS.length - 1;
  const along = useSharedValue(index / last);
  useEffect(() => {
    along.value = calm ? index / last : withTiming(index / last, { duration: M.travel, reduceMotion: ReduceMotion.Never });
  }, [index, last, calm, along]);
  const rise = size.arc;
  const span = Math.max(0, w - size.sun);
  const sun = useAnimatedStyle(() => ({ transform: [{ translateX: along.value * span }, { translateY: rise * (2 * along.value - 1) ** 2 }] }));
  return (
    <View style={s.header}>
      {onBack ? <Pressable testID="place-back" accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={({ pressed }) => [s.round, pressed && s.pressed]}><Icon name="arrow-left" color={p.ink} /></Pressable> : <View style={s.round} />}
      <View style={s.day} accessible accessibilityRole="progressbar" accessibilityLabel={`${STEPS[index].name}, ${index + 1} of ${STEPS.length}`} accessibilityValue={{ min: 1, max: STEPS.length, now: index + 1 }}>
        <View style={s.dayLine} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {w ? STEPS.map((step, i) => {
            const u = i / last;
            return <View key={step.id} style={[s.dayDot, { left: u * span + (size.sun - size.dot) / 2, top: rise * (2 * u - 1) ** 2 + (size.sun - size.dot) / 2, backgroundColor: p.ink, opacity: i <= index ? 1 : p.look === 'clear' ? 0.6 : 0.32 }]} />;
          }) : null}
          {w ? <Reanimated.View style={[s.daySun, { backgroundColor: p.marigold, borderColor: p.ink }, sun]} /> : null}
        </View>
        <Words role="smallStrong" ink="sky" numberOfLines={1}>{`${index + 1} of ${STEPS.length}`}</Words>
      </View>
      <Pressable testID="place-look" accessibilityRole="switch" accessibilityState={{ checked: look === 'clear' }} accessibilityLabel="Bright and clear look" accessibilityHint="Bigger words and stronger contrast"
        onPress={onLook} style={({ pressed }) => [s.round, look === 'clear' && { backgroundColor: p.ink }, pressed && s.pressed]}><Icon name="sun" color={look === 'clear' ? (p.lamp > 0.5 ? p.skyTop : p.wallLight) : p.ink} /></Pressable>
    </View>
  );
}

/** Words lean in from the way you are walking and settle; they are readable and tappable from the first frame. */
function Arrive({ part, index, children }: { part: 'title' | 'controls'; index: number; children: ReactNode }) {
  const { calm } = useMood();
  const from = useRef(direction.last <= index ? 1 : -1).current;
  const at = useSharedValue(calm || !direction.seen ? 0 : 1);
  useEffect(() => {
    direction.last = index; direction.seen = true;
    at.value = withSpring(0, { stiffness: part === 'title' ? 150 : 190, damping: part === 'title' ? 20 : 17, mass: 0.9, reduceMotion: ReduceMotion.Never });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({
    transform: part === 'title' ? [{ translateX: at.value * from * 46 }] : [{ translateX: at.value * from * 18 }, { translateY: at.value * 30 }],
  }));
  return <Reanimated.View style={style}>{children}</Reanimated.View>;
}
const direction = { last: 0, seen: false };

/** The wall catches the light behind the words, so nothing on it runs through them. */
function Veil({ height, solid, color }: { height: number; solid: number; color: string }) {
  const id = `veil${color.slice(1)}`;
  return (
    <View style={[s.veil, { height }]} pointerEvents="none">
      <Svg width="100%" height="100%"><Defs><LinearGradient id={id} x1={0} y1={0} x2={0} y2={1}><Stop offset={0} stopColor={color} stopOpacity={0.94} /><Stop offset={Math.max(0, solid - 14) / height} stopColor={color} stopOpacity={0.9} /><Stop offset={1} stopColor={color} stopOpacity={0} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg>
    </View>
  );
}

/** The person walks in once the place is theirs, stays to the end, and moves with the camera. */
function Person({ step, sub, a, plan, at, zoom }: { step: StepId; sub: Sub; a: Answers; plan: FirstWorkout; at: number; zoom: number }) {
  const { cam, width, unit, calm } = useStage();
  const there = STEP_IDS.indexOf(step) >= STEP_IDS.indexOf('gentle') || (step === 'gear' && a.gearNone);
  const move = step === 'plan' ? plan.moves[Math.min(at, plan.moves.length - 1)] : null;
  const tall = PERSON_HEIGHT * unit * zoom;
  const box = { width: tall * CANVAS.width, height: tall * CANVAS.height };
  const away = useSharedValue(there ? 0 : 1);
  const [walking, setWalking] = useState(false);
  const was = useRef(there);
  useEffect(() => {
    if (was.current === there) return;
    was.current = there;
    if (!there || calm) { away.value = there ? 0 : 1; setWalking(false); return; }
    away.value = 1;
    setWalking(true);
    away.value = withTiming(0, { duration: M.walkIn, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }, (done) => { if (done) runOnJS(setWalking)(false); });
  }, [there, calm, away]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: width / 2 - (cam.x.value - 195) * unit * cam.roomZoom.value - box.width / 2 - away.value * (width / 2 + box.width / 2) },
      { translateY: cam.floor.value + PERSON_FEET * unit * cam.roomZoom.value - tall * CANVAS.floor },
    ],
  }));
  if (!there) return null;
  const rest = step === 'you' || step === 'keep' ? 'sit' : sub === 'done' ? 'stretch' : 'stand';
  return (
    <Reanimated.View pointerEvents="none" style={[s.onFloor, box, style]}>
      <PlaceFigure clip={walking ? 'carry' : move?.clip ?? rest} prop={move?.prop ?? 'none'} support={move?.support ?? 'none'} place={a.place} size={tall} playing glow={step === 'gentle' ? a.areas : undefined}
        label={move ? `${move.name}, shown from the side` : undefined} />
    </Reanimated.View>
  );
}

/** At first light someone is already out on the grass, greeting the sun. Step inside and they stroll off towards it. */
function EarlyBird({ here, room, feet }: { here: boolean; room: number; feet: number }) {
  const { cam, width, unit, calm } = useStage();
  const [size] = useState(() => ({ tall: 0 }));
  const [gone, setGone] = useState(!here);
  if (here) size.tall = Math.min(PERSON_OUTDOORS.height * unit, room * PERSON_OUTDOORS.share);
  const tall = size.tall;
  const box = { width: tall * CANVAS.width, height: tall * CANVAS.height };
  const walk = useSharedValue(here ? 0 : 1);
  const below = useSharedValue(feet);
  useEffect(() => {
    if (here) { setGone(false); walk.value = 0; below.value = feet; return; }
    if (calm) { setGone(true); return; }
    walk.value = withTiming(1, { duration: M.stroll, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => { if (done) runOnJS(setGone)(true); });
  }, [here, feet, calm, walk, below]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: width / 2 + PERSON_OUTDOORS.x * unit - box.width / 2 - walk.value * (width / 2 + PERSON_OUTDOORS.x * unit + box.width / 2) },
      { translateY: cam.horizon.value + below.value - tall * CANVAS.floor }, { scaleX: -1 },
    ],
  }));
  if (gone) return null;
  return <Reanimated.View pointerEvents="none" style={[s.onFloor, box, style]}><PlaceFigure clip={here ? 'stretch' : 'carry'} size={tall} playing /></Reanimated.View>;
}
