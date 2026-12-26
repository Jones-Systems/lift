// Onboarding V4: twelve short beats, warm and plain-spoken for people 30–75, with the account asked for last.
// Every answer changes something visible: the week ribbon redraws as days are tapped, the movement stage shows
// the paper athlete, the first workout adapts to equipment, time and the areas to go easy on (Kept / Trimmed /
// Why), and a three-rep practice set ends in one calm celebration. Fictional and local: nothing is saved or sent.
//
// The flow is one walk through a paper landscape towards the morning: the picture fills the top of every step, the
// words sit on its sky, and the answers are dealt onto a sheet over its near hills. An answer colours in from your tap
// and the plan below it changes line by line. Everything is laid out and pressable from its first frame (see
// shared/arrive.tsx), and question marks open a short explanation wherever a word or a question might need one.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Arrive, Bounce, Swap, Turn, Unfold, useArriveScroll, Wash, Wiggle } from '../shared/arrive';
import { ControlButton, ControlSkinProvider, CText, IconButton, Overline, useControls } from '../shared/controls/skin';
import { hairline, iconPoints, openMatSkin, selectionStroke, space } from '../shared/controls/tokens';
import { CheckMark } from '../../variants/a/art';
import { DAY_KEYS, DAY_NAMES, type DayKey } from '../shared/controls/model';
import { clipForMovement } from '../shared/figure/exercises';
import { PaperRigStill } from '../shared/figure/PaperRigSvg';
import { Icon, type IconName } from '../shared/icons';
import { PaperFigure, type FigureMovement } from '../shared/illustration';
import { motionDuration, motionEasing } from '../shared/motion';
import { Highlight } from '../shared/motionFeedback';
import {
  adaptFirstWorkout, BEAT_IDS, BEATS, beatReady, EASE_AREAS, EQUIPMENT, GOALS, INITIAL_ANSWERS, REMINDERS,
  SESSION_CHOICES, STARTS, toggle, toggleEquipment, weekAdvice, weeklyMinutes, weekRibbon,
  type Answers, type BeatId, type EaseArea, type Equipment, type PlannedMove,
} from './model';
import { HourDial, MoveArt, PaperArt } from './art';
import { BodyMap } from './BodyMap';
import { Help, type HelpTopic } from './Help';
import { DayBar, DayBlock, Mark, PlanWeek, ProgressLine, WakingFigure } from './parts';
import { Landscape, type SunPlace } from './Landscape';
import { onboardingColor as C, onboardingLayout as L } from './tokens';

const SHORT: Record<DayKey, string> = { mon: 'M', tue: 'T', wed: 'W', thu: 'T', fri: 'F', sat: 'S', sun: 'S' };
const DAY3: Record<DayKey, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };

/** Answers a reviewer sees when the gallery opens a later beat directly. */
const DEMO_ANSWERS: Answers = {
  ...INITIAL_ANSWERS, goal: 'everyday', start: 'returning', ease: ['knees'], equipment: ['dumbbells', 'bench'], reminder: 'morning',
};

const OPTIONAL: readonly BeatId[] = ['body', 'practice', 'rhythm'];

/** Steps where someone stands in the landscape, so the picture gets the room. */
const PICTURED: readonly BeatId[] = ['welcome', 'body', 'stage', 'practice'];

/** Which way the walk is going: 1 forward, -1 back, 0 where it started. */
const WalkContext = createContext(0);

/** Told how tall the picture and its words are, so the landscape can stand its ground on the sheet's top edge. */
const GroundContext = createContext<(height: number) => void>(() => {});

function sunFor(beat: BeatId, index: number, reps: number): SunPlace {
  const { question, practice } = L.sunAt;
  switch (beat) {
    case 'welcome': return L.sunAt.welcome;
    case 'body': return L.sunAt.body;
    case 'stage': return L.sunAt.stage;
    case 'account': return { ...L.sunAt.account, rays: true };
    case 'practice': return { x: practice.x, scale: practice.scale, up: practice.low + (practice.high - practice.low) * (reps / 3), rays: reps >= 3 };
    default: return { x: question.x, scale: question.scale, up: question.low + (question.high - question.low) * (index / (BEATS.length - 1)) };
  }
}

export type OnboardingV4Props = {
  initialBeat?: string;
  /** Told the name of the step on screen, first and after every change. */
  onScreen?: (name: string) => void;
};

export function OnboardingV4(props: OnboardingV4Props) {
  return (
    <ControlSkinProvider skin={openMatSkin}>
      <Flow {...props} />
    </ControlSkinProvider>
  );
}

function Flow({ initialBeat, onScreen }: OnboardingV4Props) {
  const { skin, large } = useControls();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const [ground, setGround] = useState<number | null>(null);
  // Large text on a short window: the footer joins the scroll so the beat keeps the screen.
  const footerInScroll = large && height < L.footer.stickyMinHeight;
  const start = Math.max(0, BEAT_IDS.indexOf(initialBeat as BeatId));
  const [index, setIndex] = useState(start);
  const [side, setSide] = useState(0);
  const [answers, setAnswers] = useState<Answers>(start > 1 ? DEMO_ANSWERS : INITIAL_ANSWERS);
  const [reps, setReps] = useState(0);
  const scroll = useRef<ScrollView | null>(null);
  const beat = BEAT_IDS[index];
  const ready = beatReady(beat, answers);
  const update = (patch: Partial<Answers>) => setAnswers((current) => ({ ...current, ...patch }));
  const go = (next: number) => {
    const target = Math.min(BEAT_IDS.length - 1, Math.max(0, next));
    setSide(Math.sign(target - index));
    setIndex(target);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const arrivals = useArriveScroll();
  const screenName = BEATS[index].label;
  useEffect(() => { onScreen?.(screenName); }, [screenName, onScreen]);

  const continueLabel = beat === 'welcome' ? 'Let’s begin' : beat === 'practice' && reps < 3 ? (large ? 'Skip practice' : 'Continue without practising') : 'Continue';
  const footer = beat === 'account' ? null : (
    <View style={footerInScroll
      ? [s.footerInline, { borderTopColor: skin.color.line, backgroundColor: skin.color.canvas, paddingBottom: insets.bottom + space.s16 }]
      : [s.footer, { borderTopColor: skin.color.line, backgroundColor: skin.color.canvas, paddingBottom: insets.bottom + space.s16 }]}>
      <View style={s.footerInner}>
      {!ready.ready && ready.reason ? (
        <View style={s.reason} accessibilityLiveRegion="polite">
          <Icon name="info" size="inline" color={skin.color.secondary} />
          <CText role="meta" tone="secondary" style={s.fill}>{ready.reason}</CText>
        </View>
      ) : null}
      <ControlButton label={continueLabel} icon="arrow-right" trailingIcon disabled={!ready.ready} disabledReason={ready.reason}
        onPress={() => go(index + 1)} testID="onboarding-continue" />
      {OPTIONAL.includes(beat) && beat !== 'practice' ? (
        <ControlButton kind="quiet" compact label="Skip for now" onPress={() => go(index + 1)} testID="onboarding-skip" />
      ) : null}
      {beat === 'welcome' ? (
        <ControlButton kind="quiet" compact label="I already have an account" onPress={() => go(BEAT_IDS.length - 1)} testID="onboarding-sign-in" />
      ) : null}
      </View>
    </View>
  );
  return (
    <View testID="onboarding-v4" style={[s.root, { backgroundColor: C.land.sky }]}>
      <Header index={index} onBack={() => go(index - 1)} />
      <ScrollView ref={scroll} testID="onboarding-scroll" style={s.fill} contentContainerStyle={s.scroll}
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} {...arrivals.scrollProps}>
        <Landscape width={width} ground={ground} step={index} steps={BEATS.length} sun={sunFor(beat, index, reps)}
          open={PICTURED.includes(beat) && !(beat === 'body' && large)} compact={large || height < L.view.shortBelow} />
        <arrivals.Provider>
          <WalkContext.Provider value={side}>
            <GroundContext.Provider value={setGround}>
              <View key={beat} style={s.beat} testID={`onboarding-beat-${beat}`}>
                <BeatContent beat={beat} answers={answers} update={update} reps={reps} setReps={setReps} onSignIn={() => go(BEAT_IDS.length - 1)}
                  onStartOver={() => { setAnswers(INITIAL_ANSWERS); setReps(0); go(0); }} />
              </View>
            </GroundContext.Provider>
          </WalkContext.Provider>
        </arrivals.Provider>
        {footerInScroll ? footer : null}
      </ScrollView>
      {footerInScroll ? null : footer}
    </View>
  );
}

function Header({ index, onBack }: { index: number; onBack: () => void }) {
  const { large } = useControls();
  const insets = useSafeAreaInsets();
  const beat = BEATS[index];
  return (
    <View style={[s.header, { paddingTop: insets.top + space.s8, backgroundColor: C.land.sky }]}>
      <View style={s.headerInner}>
        <View style={s.headerRow}>
          {index > 0 ? <IconButton icon="arrow-left" label="Back" onPress={onBack} testID="onboarding-back" /> : <View style={s.headerSpacer} />}
          <View style={s.headerText} accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${index + 1} of ${BEATS.length}, ${beat.label}`}
            accessibilityValue={{ min: 1, max: BEATS.length, now: index + 1 }}>
            {index === 0 ? <CText role="title" testID="onboarding-wordmark">form</CText> : (
              <>
                <CText role="caption" style={s.skyText}>{`Step ${index + 1} of ${BEATS.length}`}</CText>
                {/* At large text the step's own eyebrow names it; the header keeps only the count. */}
                {large ? null : <Swap value={beat.label} order={index}>{(label) => <CText role="label" align="center">{label}</CText>}</Swap>}
              </>
            )}
          </View>
          <View style={s.headerSpacer} />
        </View>
        <ProgressLine part={(index + 1) / BEATS.length} />
      </View>
    </View>
  );
}

type StepProps = {
  /** Shown at large text only, where the header drops the step's name. */
  eyebrow?: string;
  title: string;
  lead?: string;
  help?: HelpTopic;
  /** Changes when the words change within a step, so the new ones arrive. */
  titleKey?: string;
  /** Stands in the landscape. `size` is the square a paper figure should fill. */
  picture?: (size: number) => ReactNode;
  /** The first screen's headline is larger and its picture taller. */
  opening?: boolean;
  children: ReactNode;
};

/** Every step has the same two parts: words and picture sharing the sky, then a sheet of answers over the near hills. */
function Step({ eyebrow, title, lead, help, titleKey, picture, opening = false, children }: StepProps) {
  const { skin, large } = useControls();
  const { height } = useWindowDimensions();
  const side = useContext(WalkContext);
  const report = useContext(GroundContext);
  const compact = large || height < L.view.shortBelow;
  const view = picture ? (compact ? L.view.figureCompact : opening ? L.view.welcome : L.view.figure) : compact ? L.view.compact : L.view.question;
  return (
    <>
      <View style={s.sky} onLayout={(event) => report(event.nativeEvent.layout.height - L.sheet.overlap)}>
        <Arrive key={titleKey} from={side === 0 ? 'rise' : 'step'} side={side} style={s.title}>
          {eyebrow && large ? <Overline style={s.skyText}>{eyebrow}</Overline> : null}
          <View style={s.titleRow}>
            <CText role={opening && !large ? 'stat' : 'display'} accessibilityRole="header" style={s.fill}>{title}</CText>
            {help ? <Help topic={help} /> : null}
          </View>
          {lead ? <CText role="body" style={s.skyText}>{lead}</CText> : null}
        </Arrive>
        <View style={[s.view, { height: view }]}>
          {picture ? <Arrive from={side === 0 ? 'rise' : 'step'} side={side} index={1} style={s.figure}>{picture(view)}</Arrive> : null}
        </View>
      </View>
      <View style={[s.sheet, { backgroundColor: skin.color.canvas }]}>
        <View style={s.sheetInner}>{children}</View>
      </View>
    </>
  );
}

type BeatProps = {
  beat: BeatId; answers: Answers; update: (patch: Partial<Answers>) => void; reps: number; setReps: (n: number) => void;
  onSignIn: () => void; onStartOver: () => void;
};

function BeatContent(props: BeatProps) {
  const { beat, answers, update } = props;
  const { large } = useControls();
  switch (beat) {
    case 'welcome': return <Welcome />;
    case 'goal':
      return (
        <Step eyebrow="What matters" help="goal" title="What would make the biggest difference?" lead="Pick one. We’ll shape every session around it.">
          <ChoiceList options={GOALS} value={answers.goal} onChange={(goal) => update({ goal })} testID="onboarding-goal"
            art={(id) => <PaperArt set="goal" name={id} size={L.art.choice} />} />
        </Step>
      );
    case 'start':
      return (
        <Step eyebrow="Starting point" help="start" title="Where are you starting from?" lead="Every plan starts lighter than you think. That’s on purpose.">
          <ChoiceList options={STARTS} value={answers.start} onChange={(start) => update({ start })} testID="onboarding-start"
            art={(id) => <PaperArt set="start" name={id} size={L.art.choice} />} artFrom="grow" />
        </Step>
      );
    case 'body':
      return (
        <Step eyebrow="Go easy on" help="body" title="Anything we should be gentle with?" lead="We adjust the movement, never skip you. Choose any that apply."
          picture={large ? undefined : (size) => <BodyMap areas={answers.ease} size={size} />}>
          <ChipGrid options={EASE_CHOICES} selected={answers.easeNone ? ['none'] : answers.ease} testID="onboarding-ease"
            onToggle={(id) => update(id === 'none' ? { easeNone: !answers.easeNone, ease: [] } : { ease: toggle(answers.ease, id), easeNone: false })} />
          <WorkoutPeek answers={answers} />
        </Step>
      );
    case 'equipment':
      return (
        <Step eyebrow="Equipment" help="equipment" title="What do you have to hand?" lead="Your first workout below updates as you choose.">
          <EquipmentPicker selected={answers.equipment} onToggle={(id) => update({ equipment: toggleEquipment(answers.equipment, id) })} />
          <WorkoutPeek answers={answers} />
        </Step>
      );
    case 'time':
      return (
        <Step eyebrow="Time" help="time" title="How long can a session be?" lead="Short sessions done often beat long ones skipped.">
          <ChoiceList options={SESSION_CHOICES.map((c) => ({ id: String(c.minutes), title: c.title, detail: c.detail }))} value={String(answers.minutes)}
            onChange={(id) => update({ minutes: Number(id) as Answers['minutes'] })} testID="onboarding-time"
            art={(id, index) => <HourDial minutes={Number(id)} index={index} size={L.art.choice} />} />
          <WorkoutPeek answers={answers} />
        </Step>
      );
    case 'week': return <WeekBuilder answers={answers} update={update} />;
    case 'stage': return <MovementStage />;
    case 'first': return <FirstWorkout answers={answers} />;
    case 'practice': return <Practice reps={props.reps} setReps={props.setReps} />;
    case 'rhythm':
      return (
        <Step eyebrow="Reminders" help="rhythm" title="Would a nudge help?" lead="One quiet reminder on training days. Rest days stay quiet.">
          <ChoiceList options={REMINDERS} value={answers.reminder} onChange={(reminder) => update({ reminder })} testID="onboarding-reminder"
            art={(id) => <PaperArt set="reminder" name={id} size={L.art.choice} />} nudges={['morning', 'evening']} />
          <NudgePreview answers={answers} />
        </Step>
      );
    case 'account': return <AccountHandoff answers={answers} onStartOver={props.onStartOver} />;
    default: return null;
  }
}

/* ---------------- beats ---------------- */

const EASE_CHOICES: readonly { id: EaseArea | 'none'; label: string }[] = [...EASE_AREAS, { id: 'none', label: 'Nothing right now' }];

function Welcome() {
  return (
    <Step opening title="Strength for the years ahead." picture={(size) => <WakingFigure size={size} />}>
      <CText role="body">Twelve short steps, about three minutes. We’ll build a plan around your body, your time and what you have at home.</CText>
      <View style={s.promises}>
        <Promise index={1} icon="clock" title="Short sessions" text="From 20 minutes, two or three days a week." />
        <Promise index={2} icon="shield-check" title="Kind to your joints" text="Tell us what to go easy on and every movement adapts." />
        <Promise index={3} icon="lock-keyhole" title="Private until you say so" text="No account until you choose to save." />
      </View>
    </Step>
  );
}

function Promise({ icon, title, text, index }: { icon: IconName; title: string; text: string; index: number }) {
  const { skin } = useControls();
  return (
    <View style={s.promise}>
      <Arrive from="pop" index={index} style={[s.promiseIcon, { backgroundColor: skin.color.selection, borderRadius: skin.radius.small }]}><Icon name={icon} size="inline" color={skin.color.action} /></Arrive>
      <Arrive index={index} style={s.fill}>
        <CText role="bodyStrong">{title}</CText>
        <CText role="meta" tone="secondary">{text}</CText>
      </Arrive>
    </View>
  );
}

function ChoiceList<T extends string>({ options, value, onChange, testID, art, artFrom = 'pop', nudges = [] }: {
  options: readonly { id: T; title: string; detail: string; means?: string }[]; value: T | null; onChange: (id: T) => void; testID: string;
  /** A small paper drawing beside each choice. Large text gives its width to the words instead. */
  art?: (id: T, index: number) => ReactNode;
  artFrom?: 'pop' | 'grow';
  /** Choices whose card wiggles once when picked, the way a reminder would. */
  nudges?: readonly T[];
}) {
  const { skin, large } = useControls();
  return (
    <View accessibilityRole="radiogroup" style={s.list}>
      {options.map((option, index) => {
        const on = option.id === value;
        return (
          <Arrive key={option.id} from="card" index={index + 1}>
            <Wiggle on={on && nudges.includes(option.id)}>
              <Pressable testID={`${testID}-${option.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
                accessibilityLabel={`${option.title}. ${option.detail}${on && option.means ? ` ${option.means}` : ''}`} onPress={() => onChange(option.id)}
                style={({ pressed }) => [s.choice, on ? s.choiceOn : s.choiceOff, {
                  borderRadius: skin.radius.field,
                  backgroundColor: pressed && !on ? skin.color.sunken : skin.color.surface,
                  borderColor: on ? skin.color.action : skin.color.line,
                }]}>
                <Wash on={on} color={skin.color.selection} inset={space.s16 + L.choice.indicator / 2} radius={skin.radius.field - selectionStroke} />
                {art && !large ? (
                  <Arrive from={artFrom} index={index + 1} delay={motionDuration.press}><Bounce trigger={on}>{art(option.id, index)}</Bounce></Arrive>
                ) : null}
                <View style={s.fill}>
                  <CText role="bodyStrong">{option.title}</CText>
                  <CText role="meta" tone="secondary">{option.detail}</CText>
                  {option.means ? <Unfold open={on}><CText role="label" tone="action" style={s.means}>{option.means}</CText></Unfold> : null}
                </View>
                <Mark on={on} size={L.choice.indicator} />
              </Pressable>
            </Wiggle>
          </Arrive>
        );
      })}
    </View>
  );
}

function ChipGrid<T extends string>({ options, selected, onToggle, testID }: {
  options: readonly { id: T; label: string }[]; selected: readonly T[]; onToggle: (id: T) => void; testID: string;
}) {
  const { skin, reduceMotion } = useControls();
  return (
    <View style={s.chips}>
      {options.map((option, index) => {
        const on = selected.includes(option.id);
        return (
          <Arrive key={option.id} from="pop" index={index + 1}>
            <Bounce trigger={on}>
              <Pressable testID={`${testID}-${option.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                accessibilityLabel={option.label} onPress={() => onToggle(option.id)}
                style={({ pressed }) => [s.chip, {
                  borderRadius: skin.radius.chip,
                  backgroundColor: on ? skin.color.action : pressed ? skin.color.sunken : skin.color.surface,
                  borderColor: on ? skin.color.action : skin.color.controlBorder,
                }]}>
                {on ? <CheckMark size={iconPoints.inline} color={skin.color.onAction} draw={!reduceMotion} reduceMotion={reduceMotion} /> : null}
                <CText role="bodyStrong" tone={on ? 'onAction' : 'ink'}>{option.label}</CText>
              </Pressable>
            </Bounce>
          </Arrive>
        );
      })}
    </View>
  );
}

/** What you have to hand, as things you can pick up: three to a row, or plain chips at large text. */
function EquipmentPicker({ selected, onToggle }: { selected: Answers['equipment']; onToggle: (id: Equipment) => void }) {
  const { skin, large } = useControls();
  if (large) return <ChipGrid options={EQUIPMENT} selected={selected} testID="onboarding-equipment" onToggle={onToggle} />;
  return (
    <View style={s.tiles}>
      {EQUIPMENT.map((item, index) => {
        const on = selected.includes(item.id);
        return (
          <Arrive key={item.id} from="card" index={index + 1} style={s.tileCell}>
            <Pressable testID={`onboarding-equipment-${item.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
              accessibilityLabel={item.label} onPress={() => onToggle(item.id)}
              style={({ pressed }) => [s.tile, on ? s.tileOn : s.tileOff, {
                borderRadius: skin.radius.field,
                backgroundColor: pressed && !on ? skin.color.sunken : skin.color.surface,
                borderColor: on ? skin.color.action : skin.color.line,
              }]}>
              <Wash on={on} color={skin.color.selection} inset={space.s16} radius={skin.radius.field - selectionStroke} />
              <Bounce trigger={on}><PaperArt set="equipment" name={item.id} size={L.art.tile} /></Bounce>
              <CText role="label" align="center">{item.label}</CText>
              {on ? <View style={s.tileMark}><Mark on size={L.choice.indicator} /></View> : null}
            </Pressable>
          </Arrive>
        );
      })}
    </View>
  );
}

/** Live preview of the first workout, shown under the questions that change it. Only the lines an answer changed move. */
function WorkoutPeek({ answers }: { answers: Answers }) {
  const { skin } = useControls();
  const plan = useMemo(() => adaptFirstWorkout(answers), [answers]);
  const kept = plan.moves.filter((m) => m.status === 'kept');
  const trimmed = plan.moves.filter((m) => m.status === 'trimmed');
  const names = kept.map((m) => m.name).join(' · ');
  const headline = `First workout · ${kept.length} movements · ${plan.minutes} min`;
  return (
    <Arrive from="card" index={3}>
      <View testID="onboarding-peek" accessibilityLiveRegion="polite"
        style={[s.peek, { backgroundColor: skin.color.surface, borderColor: skin.color.line, borderRadius: skin.radius.card }]}>
        <View style={s.peekHead}>
          <Bounce trigger={`${headline}${names}`}><Icon name="sparkles" size="inline" color={skin.color.action} /></Bounce>
          <Swap value={headline} order={plan.minutes} style={s.fill}>{(text) => <CText role="label" tone="action">{text}</CText>}</Swap>
        </View>
        <View style={s.peekNames} accessible accessibilityLabel={names}>
          {kept.map((m, i) => (
            <Highlight key={m.id} trigger={m.name} style={{ borderRadius: skin.radius.small }}>
              <Swap value={`${m.name}${i < kept.length - 1 ? ' ·' : ''}`}>{(text) => <CText role="meta">{text}</CText>}</Swap>
            </Highlight>
          ))}
        </View>
        {trimmed.length ? (
          <Arrive key={trimmed.length}><CText role="caption" tone="secondary">{`Trimmed for time: ${trimmed.map((m) => m.name).join(', ')}`}</CText></Arrive>
        ) : null}
      </View>
    </Arrive>
  );
}

const DAY_KINDS = [
  { kind: 'strength', title: 'Strength', detail: 'whole body' },
  { kind: 'walk', title: 'Easy walk', detail: 'slow enough to chat' },
  { kind: 'rest', title: 'Rest', detail: 'when you actually get stronger' },
] as const;

/** The very message that will arrive, so nobody has to guess what a nudge is. */
function NudgePreview({ answers }: { answers: Answers }) {
  const { skin } = useControls();
  const plan = useMemo(() => adaptFirstWorkout(answers), [answers]);
  const day = DAY_KEYS.find((d) => answers.days.includes(d));
  if (!answers.reminder || !day) return null;
  const quiet = answers.reminder === 'none';
  const when = quiet ? `${DAY_NAMES[day]} · on Today, whenever you open it` : `${DAY_NAMES[day]} · ${answers.reminder === 'morning' ? '7:30 AM' : '5:30 PM'}`;
  const first = plan.moves.find((m) => m.status === 'kept');
  return (
    <View style={s.nudge} accessibilityLiveRegion="polite" testID="onboarding-nudge">
      <CText role="label" tone="secondary">{quiet ? 'What you’ll find' : 'What it will say'}</CText>
      <Arrive key={answers.reminder} from="card" index={1} style={[s.nudgeCard, { backgroundColor: skin.color.atmosphere, borderRadius: skin.radius.card }]}>
        <View style={[s.promiseIcon, { backgroundColor: skin.color.action, borderRadius: skin.radius.small }]}><Icon name={quiet ? 'calendar-days' : 'bell'} size="inline" color={skin.color.onAction} /></View>
        <View style={s.fill}>
          <CText role="caption" style={s.skyText}>{when}</CText>
          <CText role="bodyStrong">{`Strength today, about ${answers.minutes} minutes.`}</CText>
          {first ? <CText role="meta">{`Starting with ${first.name.charAt(0).toLowerCase()}${first.name.slice(1)}. Ready when you are.`}</CText> : null}
        </View>
      </Arrive>
    </View>
  );
}

function WeekBuilder({ answers, update }: { answers: Answers; update: (patch: Partial<Answers>) => void }) {
  const { skin, large } = useControls();
  const ribbon = weekRibbon(answers.days);
  const advice = weekAdvice(answers.days);
  const [tapped, setTapped] = useState<DayKey | null>(null);
  const flip = (day: DayKey) => {
    setTapped(day);
    update({ days: DAY_KEYS.filter((d) => (d === day ? !answers.days.includes(day) : answers.days.includes(d))) });
  };
  const minutes = weeklyMinutes(answers);
  const count = `${answers.days.length} strength ${answers.days.length === 1 ? 'day' : 'days'}`;
  const rhythm = answers.days.length ? `${minutes} min a week · ${DAY_KEYS.filter((d) => answers.days.includes(d)).map((d) => DAY3[d]).join(' · ')}` : 'No days yet';
  return (
    <Step eyebrow="Your week" help="week" title="Tap the days that suit you." lead="Three days is the sweet spot to start. Rest days do half the work.">
      <Arrive from="card" index={1}>
      <View testID="onboarding-ribbon" style={[large ? s.ribbonList : s.ribbon, { backgroundColor: skin.color.surface, borderColor: skin.color.line, borderRadius: skin.radius.card }]}>
        {ribbon.map((cell, index) => {
          const on = cell.kind === 'strength';
          const icon: IconName = on ? 'dumbbell' : cell.kind === 'walk' ? 'footprints' : 'circle-dashed';
          const label = on ? 'Strength' : cell.kind === 'walk' ? 'Walk' : 'Rest';
          return (
            <Pressable key={cell.day} testID={`onboarding-day-${cell.day}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
              accessibilityLabel={`${DAY_NAMES[cell.day]}: ${label}`} accessibilityHint={on ? 'Makes it a rest day' : 'Makes it a strength day'}
              onPress={() => flip(cell.day)}
              style={({ pressed }) => [large ? s.ribbonRow : s.ribbonCell, { backgroundColor: pressed ? skin.color.sunken : skin.color.transparent, borderRadius: skin.radius.small }]}>
              {large ? (
                <>
                  <CText role="caption" tone={on ? 'ink' : 'secondary'}>{DAY_NAMES[cell.day]}</CText>
                  <DayBlock kind={cell.kind} index={index} tapped={tapped === cell.day} style={[s.block, { borderRadius: skin.radius.small }]}>
                    <Icon name={icon} size="inline" color={on ? skin.color.onAction : skin.color.secondary} />
                    <CText role="caption" tone={on ? 'onAction' : 'secondary'}>{label}</CText>
                  </DayBlock>
                </>
              ) : (
                <>
                  <DayBar kind={cell.kind} index={index} tapped={tapped === cell.day} />
                  <View style={[s.dayName, { borderTopColor: skin.color.controlBorder }]}><CText role={on ? 'label' : 'caption'} tone={on ? 'ink' : 'secondary'}>{SHORT[cell.day]}</CText></View>
                </>
              )}
            </Pressable>
          );
        })}
      </View>
      </Arrive>
      <View style={s.weekSummary} accessibilityLiveRegion="polite">
        <Arrive index={2}>
          <Swap value={count} order={answers.days.length}>{(text) => <CText role="title">{text}</CText>}</Swap>
          <Swap value={rhythm} order={minutes}>{(text) => <CText role="meta" tone="secondary">{text}</CText>}</Swap>
        </Arrive>
        {advice ? (
          <Arrive key={advice} style={[s.advice, { backgroundColor: skin.color.warningSurface, borderRadius: skin.radius.small }]}>
            <Icon name="info" size="inline" color={skin.color.warning} />
            <CText role="meta" tone="warning" style={s.fill}>{advice}</CText>
          </Arrive>
        ) : null}
      </View>
      <View style={s.legend}>
        {DAY_KINDS.map(({ kind, title, detail }, i) => (
          <Arrive key={kind} index={i + 3} style={s.legendItem}>
            <View style={[s.legendSwatch, {
              borderRadius: skin.radius.small / 2,
              backgroundColor: kind === 'strength' ? skin.color.action : kind === 'walk' ? skin.color.atmosphere : skin.color.sunken,
              borderColor: kind === 'strength' ? skin.color.action : skin.color.controlBorder,
            }]} />
            <CText role="meta" style={s.fill}><CText role="label">{title}</CText>{`  ${kind === 'strength' ? `${answers.minutes} minutes, ${detail}` : detail}`}</CText>
            {kind === 'walk' ? <Help topic="walk" quiet /> : null}
          </Arrive>
        ))}
      </View>
    </Step>
  );
}

const STAGE_MOVES: readonly { id: FigureMovement; label: string; cue: string; works: string; use: string }[] = [
  { id: 'squat', label: 'Squat', cue: 'Sit between your feet, then push the floor away.', works: 'Thighs and hips', use: 'Getting out of a low chair' },
  { id: 'hinge', label: 'Hinge', cue: 'Send your hips back; keep the weights close.', works: 'Backs of the legs, hips and back', use: 'Picking a bag up off the floor' },
  { id: 'push', label: 'Push', cue: 'Lower with control, press up smoothly.', works: 'Chest, shoulders and arms', use: 'Heavy doors, and getting up off the floor' },
];

function MovementStage() {
  const { skin, reduceMotion } = useControls();
  const [move, setMove] = useState<FigureMovement>('squat');
  const [paused, setPaused] = useState(false);
  const [side, setSide] = useState(0);
  const pick = (next: FigureMovement) => {
    const place = (id: FigureMovement) => STAGE_MOVES.findIndex((m) => m.id === id);
    setSide(Math.sign(place(next) - place(move)));
    setMove(next);
    setPaused(false);
  };
  const playing = !paused && !reduceMotion;
  const current = STAGE_MOVES.find((m) => m.id === move) ?? STAGE_MOVES[0];
  const from = side === 0 ? 'rise' : 'step';
  return (
    <Step eyebrow="Movements" help="stage" title="Meet the three patterns." lead="Almost everything you’ll do is a squat, a hinge or a push."
      picture={(size) => (
        <Pressable testID="onboarding-stage" accessibilityRole="button" accessibilityLabel={`${current.label} demonstration. ${paused ? 'Paused' : 'Playing'}.`}
          accessibilityHint={paused ? 'Plays the movement' : 'Pauses the movement'} onPress={() => setPaused((p) => !p)} style={s.stage}>
          <Arrive key={move} from={from} side={side}>
            <PaperFigure movement={move} state={reduceMotion ? 'still' : 'demo'} paused={paused} size={size} decorative />
          </Arrive>
          <View style={[s.stagePill, { backgroundColor: skin.color.surface, borderRadius: skin.radius.small }]}>
            <Arrive key={playing ? 'pause' : 'play'} from="pop"><Icon name={playing ? 'pause' : 'play'} size="status" color={skin.color.ink} /></Arrive>
            <CText role="caption">{reduceMotion ? 'Still pose' : paused ? 'Tap to play' : 'Tap to pause'}</CText>
          </View>
        </Pressable>
      )}>
      <View accessibilityRole="radiogroup" style={s.stageChips}>
        {STAGE_MOVES.map((m, index) => {
          const on = m.id === move;
          return (
            <Arrive key={m.id} from="pop" index={index + 1} style={s.stageChipCell}>
              <Bounce trigger={on}>
                <Pressable testID={`onboarding-stage-${m.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => pick(m.id)}
                  style={[s.stageChip, { borderRadius: skin.radius.chip, backgroundColor: on ? skin.color.action : skin.color.surface, borderColor: on ? skin.color.action : skin.color.controlBorder }]}>
                  <CText role="bodyStrong" tone={on ? 'onAction' : 'ink'}>{m.label}</CText>
                </Pressable>
              </Bounce>
            </Arrive>
          );
        })}
      </View>
      <View accessibilityLiveRegion="polite" style={s.lesson}>
        <View style={s.cue}>
          <Arrive key={`bar-${move}`} from="grow" delay={motionDuration.press} style={[s.cueBar, { backgroundColor: skin.color.action }]} />
          <Arrive key={move} from={from} side={side} index={side === 0 ? 3 : 1} style={s.cueText}>
            <CText role="label" tone="secondary">Think</CText>
            <CText role="title">{current.cue}</CText>
          </Arrive>
        </View>
        <Fact key={`use-${move}`} index={2} from={from} side={side} icon="house" label="Helps with" value={current.use} />
        <Fact key={`works-${move}`} index={3} from={from} side={side} icon="person-standing" label="Works" value={current.works} />
      </View>
    </Step>
  );
}

/** One plain fact with a small icon: what a movement is for, what it works. */
function Fact({ icon, label, value, index, from, side }: { icon: IconName; label: string; value: string; index: number; from: 'rise' | 'step'; side: number }) {
  const { skin } = useControls();
  return (
    <Arrive from={from} side={side} index={index} style={s.promise}>
      <View style={[s.promiseIcon, { backgroundColor: skin.color.selection, borderRadius: skin.radius.small }]}><Icon name={icon} size="inline" color={skin.color.action} /></View>
      <View style={s.fill}>
        <CText role="caption" tone="secondary">{label}</CText>
        <CText role="bodyStrong">{value}</CText>
      </View>
    </Arrive>
  );
}

function FirstWorkout({ answers }: { answers: Answers }) {
  const plan = adaptFirstWorkout(answers);
  return (
    <Step eyebrow="First workout" help="first" title="Here’s your first session." lead="Built from your answers. Tap Why to see how.">
      <View style={s.stats}>
        <Stat index={1} icon="clock" text={`${plan.minutes} min`} />
        <Stat index={2} icon="list-checks" text={`${plan.kept} movements`} />
        <Stat index={3} icon="repeat" text={`${plan.sets} sets`} after={<Help topic="sets" quiet />} />
      </View>
      <View style={s.list} testID="onboarding-first-list">
        {plan.moves.map((move, index) => <MoveRow key={move.id} move={move} index={index + 1} />)}
      </View>
    </Step>
  );
}

function Stat({ icon, text, index, after }: { icon: IconName; text: string; index: number; after?: ReactNode }) {
  const { skin } = useControls();
  return (
    <Arrive from="pop" index={index} style={s.stat}>
      <Icon name={icon} size="inline" color={skin.color.action} />
      <CText role="label">{text}</CText>
      {after}
    </Arrive>
  );
}

/** How far through its clip each movement is held for a thumbnail. Movements without a clip stand. */
const HELD: Partial<Record<FigureMovement, number>> = { squat: L.figure.squat, hinge: L.figure.hinge, push: L.figure.push };

/** The figure mid-movement, or what the movement uses where no figure has been drawn for it. */
function MoveThumb({ move, index }: { move: PlannedMove; index: number }) {
  const { skin } = useControls();
  const kept = move.status === 'kept';
  return (
    <View style={[s.thumb, { borderRadius: skin.radius.small, backgroundColor: kept ? C.stage : skin.color.canvas }]}>
      <Arrive index={index} delay={motionDuration.press}>
        {move.movement === 'row' ? <MoveArt name="weight" size={L.art.choice} />
          : move.movement === 'side' ? <MoveArt name="mat" size={L.art.choice} />
            : <PaperRigStill clip={clipForMovement(move.movement)} at={HELD[move.movement]} size={L.figure.drawing} mat={false} fit />}
      </Arrive>
    </View>
  );
}

function MoveRow({ move, index }: { move: PlannedMove; index: number }) {
  const { skin, advanced, large } = useControls();
  const [open, setOpen] = useState(advanced);
  const kept = move.status === 'kept';
  return (
    <Arrive from="card" index={index} style={[s.move, { borderRadius: skin.radius.field, backgroundColor: kept ? skin.color.surface : skin.color.sunken, borderColor: skin.color.line }]}>
      {large ? null : <MoveThumb move={move} index={index} />}
      <View style={s.fill}>
      <View style={s.moveHead}>
        <CText role="bodyStrong" tone={kept ? 'ink' : 'secondary'} style={s.fill}>{move.name}</CText>
        <Arrive from="stamp" index={index} delay={motionDuration.base} style={[s.tag, { borderRadius: skin.radius.small, backgroundColor: kept ? skin.color.successSurface : skin.color.warningSurface }]}>
          <Icon name={kept ? 'check' : 'minus'} size="status" color={kept ? skin.color.success : skin.color.warning} />
          <CText role="caption" tone={kept ? 'success' : 'warning'}>{kept ? 'Kept' : 'Trimmed'}</CText>
        </Arrive>
      </View>
      <CText role="meta" tone="secondary">{move.dose}</CText>
      <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Why: ${move.name}`} onPress={() => setOpen((o) => !o)}
        testID={`onboarding-why-${move.id}`} style={s.why}>
        <Turn open={open}><Icon name="chevron-down" size="inline" color={skin.color.action} /></Turn>
        <CText role="label" tone="action">Why</CText>
      </Pressable>
      <Unfold open={open}><CText role="meta" tone="ink" style={s.whyText}>{move.why}</CText></Unfold>
      </View>
      </View>
    </Arrive>
  );
}

const REP_CUES = ['Feet flat, hip-width apart.', 'Lean forward a little, then push the floor away.', 'Sit back slowly, counting to three.'] as const;

function Practice({ reps, setReps }: { reps: number; setReps: (n: number) => void }) {
  const { skin, reduceMotion } = useControls();
  const progress = useSharedValue(0);
  const done = reps >= 3;
  const rep = () => {
    if (done) return;
    setReps(reps + 1);
    if (!reduceMotion) {
      progress.value = 0;
      progress.value = withTiming(1, { duration: L.motion.practiceRep, easing: motionEasing.inOut });
    }
  };
  return (
    <Step titleKey={done ? 'done' : 'trying'} eyebrow="Practice" help="practice" title={done ? 'That’s the movement.' : 'Try three slow reps.'}
      lead={done ? 'Nice and steady. Your first workout starts exactly like this.' : 'Stand up from a chair, then sit back down. Each one lifts the sun.'}
      picture={(size) => (
        <PaperFigure movement="squat" state={done && !reduceMotion ? 'celebrate' : reduceMotion ? 'still' : 'demo'} progress={done ? undefined : progress} size={size * L.figure.reach} decorative />
      )}>
      {/* One thing to think about per rep. The marks fill as the reps are done. */}
      <View style={s.reps} accessible accessibilityLabel={`${reps} of 3 reps done.${done ? '' : ` ${REP_CUES[reps]}`}`} accessibilityLiveRegion="polite">
        {REP_CUES.map((cue, i) => (
          <Arrive key={cue} index={i + 1} style={s.rep}>
            <Mark on={i < reps} size={L.choice.indicator + space.s8} check={iconPoints.inline}>
              <CText role="caption" tone="secondary">{String(i + 1)}</CText>
            </Mark>
            <CText role={i === reps ? 'bodyStrong' : 'body'} tone={i === reps ? 'ink' : 'secondary'} style={s.fill}>{cue}</CText>
          </Arrive>
        ))}
      </View>
      <Arrive from="rise" index={2}>
        <Bounce trigger={reps}>
          <Pressable testID="onboarding-rep" accessibilityRole="button" accessibilityLabel={done ? 'All three reps done' : `I did rep ${reps + 1}`}
            accessibilityState={{ disabled: done }} disabled={done} onPress={rep}
            style={({ pressed }) => [s.repButton, {
              borderRadius: skin.radius.card,
              backgroundColor: done ? skin.color.successSurface : pressed ? skin.color.actionPressed : skin.color.action,
            }]}>
            {done
              ? <Arrive from="pop"><Icon name="circle-check" size="large" color={skin.color.success} /></Arrive>
              : <Swap value={reps + 1} order={reps}>{(n) => <CText role="title" tone="onAction" align="center">{`Rep ${n}`}</CText>}</Swap>}
            <CText role="caption" tone={done ? 'success' : 'onAction'} align="center">{done ? 'All three done' : 'Tap when you stand'}</CText>
          </Pressable>
        </Bounce>
      </Arrive>
      {done ? (
        <Arrive index={2}><ControlButton kind="quiet" compact label="Practise again" icon="rotate-ccw" onPress={() => setReps(0)} testID="onboarding-rep-again" /></Arrive>
      ) : null}
    </Step>
  );
}

function AccountHandoff({ answers, onStartOver }: { answers: Answers; onStartOver: () => void }) {
  const { skin, large } = useControls();
  const insets = useSafeAreaInsets();
  const plan = adaptFirstWorkout(answers);
  const [choice, setChoice] = useState<string | null>(null);
  const goal = GOALS.find((g) => g.id === answers.goal)?.title ?? 'Everyday strength';
  const days = DAY_KEYS.filter((d) => answers.days.includes(d)).map((d) => DAY3[d]).join(' · ') || 'Days to choose';
  return (
    <Step eyebrow="Last step" help="account" title="Your plan is ready." lead="Save it and it follows you to any phone. Until then, your answers stay on this one.">
      <Arrive from="card" index={1}>
      <View testID="onboarding-plan-card" style={[s.planCard, { backgroundColor: skin.color.surface, borderColor: skin.color.line, borderRadius: skin.radius.card }]}>
        <View style={s.planRows}>
        <PlanRow index={2} icon="target" label="Goal" value={goal} />
        <PlanRow index={3} icon="calendar-days" label="Week" value={`${days} · ${answers.minutes}\u00a0min`} after={large ? null : <PlanWeek week={weekRibbon(answers.days)} />} />
        <PlanRow index={4} icon="dumbbell" label="First workout" value={`${plan.kept} movements, adapted to you`} />
        <PlanRow index={5} icon="bell" label="Reminder" value={REMINDERS.find((r) => r.id === answers.reminder)?.title ?? 'None'} last />
        </View>
      </View>
      </Arrive>
      {choice ? (
        <View accessibilityLiveRegion="polite">
          <Arrive key={choice} style={[s.advice, { backgroundColor: skin.color.successSurface, borderRadius: skin.radius.small }]}>
            <Icon name="info" size="inline" color={skin.color.success} />
            <CText role="meta" tone="success" style={s.fill}>{`${choice} Preview only: nothing is created here.`}</CText>
          </Arrive>
        </View>
      ) : null}
      <View style={s.accountActions}>
        <ControlButton label="Continue with Apple" icon="lock-keyhole" onPress={() => setChoice('Sign in with Apple would open here.')} testID="onboarding-apple" />
        <ControlButton kind="secondary" label="Continue with email" icon="mail" onPress={() => setChoice('Email sign-up would open here.')} testID="onboarding-email" />
        <ControlButton kind="quiet" label="Not now, show me the first workout" onPress={() => setChoice('You can save any time from Settings.')} testID="onboarding-later" />
      </View>
      <ControlButton kind="quiet" compact label="Start over" icon="rotate-ccw" onPress={onStartOver} testID="onboarding-start-over" />
      <View style={{ height: insets.bottom }} />
    </Step>
  );
}

/** One answer, set into the saved plan in the order it was given. */
function PlanRow({ icon, label, value, index, after, last }: { icon: IconName; label: string; value: string; index: number; after?: ReactNode; last?: boolean }) {
  const { skin } = useControls();
  return (
    <View style={[s.planRow, { borderBottomColor: skin.color.line, borderBottomWidth: last ? 0 : hairline }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Arrive from="pop" index={index}><Icon name={icon} size="inline" color={skin.color.action} /></Arrive>
      <Arrive from="step" index={index} style={s.fill}>
        <CText role="caption" tone="secondary">{label}</CText>
        <CText role="bodyStrong">{value}</CText>
      </Arrive>
      {after}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  beat: { flexGrow: 1 },
  header: { paddingBottom: space.s8 },
  headerInner: { gap: space.s4, paddingHorizontal: L.gutter, width: '100%', maxWidth: L.maxWidth, alignSelf: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', minHeight: L.header.minHeight - space.s12 },
  headerSpacer: { width: L.choice.minHeight - space.s20 },
  headerText: { flex: 1, alignItems: 'center' },
  skyText: { color: C.land.skyText },
  sky: { width: '100%', maxWidth: L.maxWidth, alignSelf: 'center', paddingHorizontal: L.gutter, paddingTop: space.s12 },
  title: { gap: space.s8 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12 },
  view: { justifyContent: 'flex-end' },
  // The figure's feet land on the near hill, just above the sheet that covers its foot.
  figure: { alignItems: 'center', marginBottom: L.sheet.overlap + space.s4 },
  sheet: { flexGrow: 1, marginTop: -L.sheet.overlap, borderTopLeftRadius: L.sheet.radius, borderTopRightRadius: L.sheet.radius },
  sheetInner: { width: '100%', maxWidth: L.maxWidth, alignSelf: 'center', paddingHorizontal: L.gutter, paddingTop: space.s20, paddingBottom: space.s24, gap: space.s16 },
  footer: { paddingTop: L.footer.paddingTop, borderTopWidth: hairline },
  footerInner: { gap: L.footer.gap, paddingHorizontal: L.gutter, width: '100%', maxWidth: L.maxWidth, alignSelf: 'center' },
  reason: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  footerInline: { paddingTop: L.footer.paddingTop + space.s4, borderTopWidth: hairline },
  promises: { gap: space.s12 },
  promise: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  promiseIcon: { width: L.choice.indicator + space.s12, height: L.choice.indicator + space.s12, alignItems: 'center', justifyContent: 'center' },
  list: { gap: space.s12 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: L.choice.minHeight, overflow: 'hidden' },
  // The heavier border of a chosen card takes its extra point from the padding, so the words never shift.
  choiceOn: { borderWidth: selectionStroke, paddingHorizontal: space.s16, paddingVertical: space.s12 },
  choiceOff: { borderWidth: hairline, paddingHorizontal: space.s16 + selectionStroke - hairline, paddingVertical: space.s12 + selectionStroke - hairline },
  means: { paddingTop: space.s4 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', margin: -space.s4 },
  tileCell: { width: `${100 / L.tile.columns}%`, padding: space.s4 },
  tile: { flexGrow: 1, minHeight: L.tile.minHeight, alignItems: 'center', gap: space.s8, overflow: 'hidden' },
  tileOn: { borderWidth: selectionStroke, padding: space.s8 },
  tileOff: { borderWidth: hairline, padding: space.s8 + selectionStroke - hairline },
  tileMark: { position: 'absolute', top: space.s8, right: space.s8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: L.chip.minHeight, paddingHorizontal: space.s16, paddingVertical: space.s8, borderWidth: hairline },
  peek: { padding: space.s16, gap: space.s8, borderWidth: hairline },
  peekNames: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s4 },
  peekHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  ribbon: { flexDirection: 'row', gap: L.ribbon.gap, paddingHorizontal: space.s12, paddingTop: space.s16, paddingBottom: space.s4, borderWidth: hairline },
  ribbonList: { gap: space.s4, padding: space.s8, borderWidth: hairline },
  ribbonCell: { flex: 1 },
  // Each day's stretch of ground; the gaps between them are the gaps between the bars.
  dayName: { alignItems: 'center', borderTopWidth: hairline, paddingVertical: space.s8 },
  ribbonRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s12, minHeight: L.chip.minHeight + space.s8, paddingHorizontal: space.s8 },
  block: { flexDirection: 'row', paddingHorizontal: space.s12, paddingVertical: space.s8 },
  legend: { gap: space.s12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  legendSwatch: { width: L.ribbon.swatch, height: L.ribbon.swatch, borderWidth: hairline },
  weekSummary: { gap: space.s4 },
  nudge: { gap: space.s8 },
  nudgeCard: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12, padding: space.s16 },
  advice: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s8, padding: space.s12, marginTop: space.s8 },
  stage: { alignItems: 'center', justifyContent: 'flex-end', width: '100%' },
  lesson: { gap: space.s16 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s16, rowGap: space.s8 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  stagePill: { position: 'absolute', bottom: space.s32, right: 0, flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s8, paddingVertical: space.s4 },
  stageChips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  stageChipCell: { flexGrow: 1 },
  stageChip: { minHeight: L.chip.minHeight, paddingHorizontal: space.s16, alignItems: 'center', justifyContent: 'center', borderWidth: hairline },
  cue: { flexDirection: 'row', gap: space.s12 },
  cueBar: { width: selectionStroke * 2 },
  cueText: { flex: 1, gap: space.s2 },
  // The Why row is a 44 pt target with a short label; it supplies most of the card's bottom inset.
  move: { flexDirection: 'row', gap: space.s12, paddingHorizontal: space.s12, paddingTop: space.s12, paddingBottom: space.s4, borderWidth: hairline },
  thumb: { width: L.figure.thumb, height: L.figure.thumb, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  moveHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12, flexWrap: 'wrap' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s8, paddingVertical: space.s2 },
  why: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: L.chip.minHeight - space.s4, alignSelf: 'flex-start' },
  whyText: { paddingBottom: space.s12 },
  reps: { gap: space.s12 },
  rep: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  repButton: { minHeight: L.repButton.size, alignItems: 'center', justifyContent: 'center', gap: space.s4, padding: space.s16 },
  planCard: { borderWidth: hairline, overflow: 'hidden' },
  planRows: { paddingHorizontal: space.s16 },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s12 },
  accountActions: { gap: space.s12 },
});
