// Onboarding V4: twelve short beats, warm and plain-spoken for people 30–75, with the account asked for last.
// Every answer changes something visible: the week ribbon redraws as days are tapped, the movement stage shows
// the paper athlete, the first workout adapts to equipment, time and the areas to go easy on (Kept / Trimmed /
// Why), and a three-rep practice set ends in one calm celebration. Fictional and local: nothing is saved or sent.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ControlButton, ControlSkinProvider, CText, IconButton, Overline, useControls } from '../shared/controls/skin';
import { controlMotion, hairline, openMatSkin, selectionStroke, space } from '../shared/controls/tokens';
import { DAY_KEYS, DAY_NAMES, type DayKey } from '../shared/controls/model';
import { Icon, type IconName } from '../shared/icons';
import { PaperFigure, type FigureMovement } from '../shared/illustration';
import { LightBackdrop } from '../shared/light';
import { motionDistance, motionEasing } from '../shared/motion';
import {
  adaptFirstWorkout, BEAT_IDS, BEATS, beatReady, EASE_AREAS, EQUIPMENT, GOALS, INITIAL_ANSWERS, RECOMMENDED_DAYS, REMINDERS,
  SESSION_CHOICES, STARTS, toggle, toggleEquipment, weekAdvice, weeklyMinutes, weekRibbon,
  type Answers, type BeatId, type PlannedMove,
} from './model';
import { onboardingColor as C, onboardingLayout as L } from './tokens';

const SHORT: Record<DayKey, string> = { mon: 'M', tue: 'T', wed: 'W', thu: 'T', fri: 'F', sat: 'S', sun: 'S' };
const DAY3: Record<DayKey, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };

/** Answers a reviewer sees when the gallery opens a later beat directly. */
const DEMO_ANSWERS: Answers = {
  ...INITIAL_ANSWERS, goal: 'everyday', start: 'returning', ease: ['knees'], equipment: ['dumbbells', 'bench'], reminder: 'morning',
};

const OPTIONAL: readonly BeatId[] = ['body', 'practice', 'rhythm'];

export function OnboardingV4({ initialBeat }: { initialBeat?: string }) {
  return (
    <ControlSkinProvider skin={openMatSkin}>
      <Flow initialBeat={initialBeat} />
    </ControlSkinProvider>
  );
}

function Flow({ initialBeat }: { initialBeat?: string }) {
  const { skin, reduceMotion, large } = useControls();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Large text on a short window: the footer joins the scroll so the beat keeps the screen.
  const footerInScroll = large && height < L.footer.stickyMinHeight;
  const start = Math.max(0, BEAT_IDS.indexOf(initialBeat as BeatId));
  const [index, setIndex] = useState(start);
  const [answers, setAnswers] = useState<Answers>(start > 1 ? DEMO_ANSWERS : INITIAL_ANSWERS);
  const [reps, setReps] = useState(0);
  const scroll = useRef<ScrollView | null>(null);
  const beat = BEAT_IDS[index];
  const ready = beatReady(beat, answers);
  const update = (patch: Partial<Answers>) => setAnswers((current) => ({ ...current, ...patch }));
  const go = (next: number) => {
    setIndex(Math.min(BEAT_IDS.length - 1, Math.max(0, next)));
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const enter = useSharedValue(1);
  useEffect(() => {
    enter.value = 0;
    enter.value = withTiming(1, { duration: reduceMotion ? controlMotion.reduced : controlMotion.sheet, easing: motionEasing.out });
  }, [index, enter, reduceMotion]);
  const enterStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: reduceMotion ? 0 : (1 - enter.value) * motionDistance.entrance * 2 }],
  }));

  const continueLabel = beat === 'welcome' ? 'Let’s begin' : beat === 'practice' && reps < 3 ? (large ? 'Skip practice' : 'Continue without practising') : 'Continue';
  const background = beat === 'welcome' ? C.paper : skin.color.canvas;
  const footer = beat === 'account' ? null : (
    <View style={footerInScroll
      ? [s.footerInline, { borderTopColor: skin.color.line }]
      : [s.footer, { paddingBottom: insets.bottom + space.s16, borderTopColor: skin.color.line, backgroundColor: background }]}>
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
  );
  return (
    <View testID="onboarding-v4" style={[s.root, { backgroundColor: background }]}>
      {beat === 'welcome' ? <LightBackdrop /> : null}
      <Header index={index} onBack={() => go(index - 1)} />
      <ScrollView ref={scroll} testID="onboarding-scroll" style={s.fill} contentContainerStyle={[s.scroll, footerInScroll && { paddingBottom: insets.bottom + space.s16 }]}
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Reanimated.View key={beat} style={[s.beat, enterStyle]} testID={`onboarding-beat-${beat}`}>
          <BeatContent beat={beat} answers={answers} update={update} reps={reps} setReps={setReps} onSignIn={() => go(BEAT_IDS.length - 1)}
            onStartOver={() => { setAnswers(INITIAL_ANSWERS); setReps(0); go(0); }} />
        </Reanimated.View>
        {footerInScroll ? footer : null}
      </ScrollView>
      {footerInScroll ? null : footer}
    </View>
  );
}

function Header({ index, onBack }: { index: number; onBack: () => void }) {
  const { skin, large } = useControls();
  const beat = BEATS[index];
  return (
    <View style={s.header}>
      <View style={s.headerRow}>
        {index > 0 ? <IconButton icon="arrow-left" label="Back" onPress={onBack} testID="onboarding-back" /> : <View style={s.headerSpacer} />}
        <View style={s.headerText} accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${index + 1} of ${BEATS.length}, ${beat.label}`}
          accessibilityValue={{ min: 1, max: BEATS.length, now: index + 1 }}>
          <CText role="caption" tone="secondary">{`Step ${index + 1} of ${BEATS.length}`}</CText>
          {/* At large text the beat's own eyebrow names the step; the header keeps only the count. */}
          {large ? null : <CText role="label" numberOfLines={1}>{beat.label}</CText>}
        </View>
        <View style={s.headerSpacer} />
      </View>
      <View style={s.progress} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {BEATS.map((b, i) => (
          <View key={b.id} style={[s.segment, { backgroundColor: i <= index ? skin.color.action : skin.color.line }]} />
        ))}
      </View>
    </View>
  );
}

function Title({ eyebrow, title, lead }: { eyebrow?: string; title: string; lead?: string }) {
  return (
    <View style={s.title}>
      {eyebrow ? <Overline>{eyebrow}</Overline> : null}
      <CText role="display" accessibilityRole="header">{title}</CText>
      {lead ? <CText role="body" tone="secondary">{lead}</CText> : null}
    </View>
  );
}

type BeatProps = {
  beat: BeatId; answers: Answers; update: (patch: Partial<Answers>) => void; reps: number; setReps: (n: number) => void;
  onSignIn: () => void; onStartOver: () => void;
};

function BeatContent(props: BeatProps) {
  const { beat, answers, update } = props;
  switch (beat) {
    case 'welcome': return <Welcome />;
    case 'goal':
      return (
        <>
          <Title eyebrow="What matters" title="What would make the biggest difference?" lead="Pick one. We’ll shape every session around it." />
          <ChoiceList options={GOALS} value={answers.goal} onChange={(goal) => update({ goal })} testID="onboarding-goal" />
        </>
      );
    case 'start':
      return (
        <>
          <Title eyebrow="Starting point" title="Where are you starting from?" lead="Every plan starts lighter than you think. That’s on purpose." />
          <ChoiceList options={STARTS} value={answers.start} onChange={(start) => update({ start })} testID="onboarding-start" />
        </>
      );
    case 'body':
      return (
        <>
          <Title eyebrow="Go easy on" title="Anything we should be gentle with?" lead="We adjust the movement, never skip you. Choose any that apply." />
          <ChipGrid options={EASE_AREAS} selected={answers.ease} testID="onboarding-ease"
            onToggle={(id) => update({ ease: toggle(answers.ease, id), easeNone: false })} />
          <ChipGrid options={[{ id: 'none', label: 'Nothing right now' }]} selected={answers.easeNone ? ['none'] : []} testID="onboarding-ease"
            onToggle={() => update({ easeNone: !answers.easeNone, ease: [] })} />
          <WorkoutPeek answers={answers} />
        </>
      );
    case 'equipment':
      return (
        <>
          <Title eyebrow="Equipment" title="What do you have to hand?" lead="Your first workout below updates as you choose." />
          <ChipGrid options={EQUIPMENT} selected={answers.equipment} testID="onboarding-equipment"
            onToggle={(id) => update({ equipment: toggleEquipment(answers.equipment, id) })} />
          <WorkoutPeek answers={answers} />
        </>
      );
    case 'time':
      return (
        <>
          <Title eyebrow="Time" title="How long can a session be?" lead="Short sessions done often beat long ones skipped." />
          <ChoiceList options={SESSION_CHOICES.map((c) => ({ id: String(c.minutes), title: c.title, detail: c.detail }))} value={String(answers.minutes)}
            onChange={(id) => update({ minutes: Number(id) as Answers['minutes'] })} testID="onboarding-time" />
          <WorkoutPeek answers={answers} />
        </>
      );
    case 'week': return <WeekBuilder answers={answers} update={update} />;
    case 'stage': return <MovementStage />;
    case 'first': return <FirstWorkout answers={answers} />;
    case 'practice': return <Practice reps={props.reps} setReps={props.setReps} />;
    case 'rhythm':
      return (
        <>
          <Title eyebrow="Reminders" title="Would a nudge help?" lead="One quiet reminder on training days. Rest days stay quiet." />
          <ChoiceList options={REMINDERS} value={answers.reminder} onChange={(reminder) => update({ reminder })} testID="onboarding-reminder" />
        </>
      );
    case 'account': return <AccountHandoff answers={answers} onStartOver={props.onStartOver} />;
    default: return null;
  }
}

/* ---------------- beats ---------------- */

function Welcome() {
  const { large } = useControls();
  return (
    <View style={s.welcome}>
      <View style={s.welcomeFigure}>
        <View style={[s.sun, { backgroundColor: C.sun }]} />
        <PaperFigure movement="stand" state="still" size={large ? L.figure.welcome * 0.7 : L.figure.welcome} decorative />
      </View>
      <Title title="Strength for the years ahead." lead="Twelve short steps, about three minutes. We’ll build a plan around your body, your time and what you have at home." />
      <View style={s.promises}>
        <Promise icon="clock" text="Sessions from 20 minutes" />
        <Promise icon="shield-check" text="Gentle on joints, adjusted to you" />
        <Promise icon="lock-keyhole" text="No account until you choose to save" />
      </View>
    </View>
  );
}

function Promise({ icon, text }: { icon: IconName; text: string }) {
  const { skin } = useControls();
  return (
    <View style={s.promise}>
      <View style={[s.promiseIcon, { backgroundColor: skin.color.selection, borderRadius: skin.radius.small }]}><Icon name={icon} size="inline" color={skin.color.action} /></View>
      <CText role="bodyStrong" style={s.fill}>{text}</CText>
    </View>
  );
}

function ChoiceList<T extends string>({ options, value, onChange, testID }: {
  options: readonly { id: T; title: string; detail: string }[]; value: T | null; onChange: (id: T) => void; testID: string;
}) {
  const { skin } = useControls();
  return (
    <View accessibilityRole="radiogroup" style={s.list}>
      {options.map((option) => {
        const on = option.id === value;
        return (
          <Pressable key={option.id} testID={`${testID}-${option.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
            accessibilityLabel={`${option.title}. ${option.detail}`} onPress={() => onChange(option.id)}
            style={({ pressed }) => [s.choice, {
              borderRadius: skin.radius.field,
              backgroundColor: on ? skin.color.selection : pressed ? skin.color.sunken : skin.color.surface,
              borderColor: on ? skin.color.action : skin.color.line,
              borderWidth: on ? selectionStroke : hairline,
            }]}>
            <View style={s.fill}>
              <CText role="bodyStrong">{option.title}</CText>
              <CText role="meta" tone="secondary">{option.detail}</CText>
            </View>
            <View style={[s.radio, { borderColor: on ? skin.color.action : skin.color.controlBorder, backgroundColor: on ? skin.color.action : skin.color.surface }]}>
              {on ? <Icon name="check" size="status" color={skin.color.onAction} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function ChipGrid<T extends string>({ options, selected, onToggle, testID }: {
  options: readonly { id: T; label: string }[]; selected: readonly T[]; onToggle: (id: T) => void; testID: string;
}) {
  const { skin } = useControls();
  return (
    <View style={s.chips}>
      {options.map((option) => {
        const on = selected.includes(option.id);
        return (
          <Pressable key={option.id} testID={`${testID}-${option.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
            accessibilityLabel={option.label} onPress={() => onToggle(option.id)}
            style={({ pressed }) => [s.chip, {
              borderRadius: skin.radius.chip,
              backgroundColor: on ? skin.color.action : pressed ? skin.color.sunken : skin.color.surface,
              borderColor: on ? skin.color.action : skin.color.controlBorder,
            }]}>
            {on ? <Icon name="check" size="inline" color={skin.color.onAction} /> : null}
            <CText role="bodyStrong" tone={on ? 'onAction' : 'ink'}>{option.label}</CText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Live preview of the first workout, shown under the questions that change it. */
function WorkoutPeek({ answers }: { answers: Answers }) {
  const { skin } = useControls();
  const plan = useMemo(() => adaptFirstWorkout(answers), [answers]);
  const kept = plan.moves.filter((m) => m.status === 'kept');
  return (
    <View testID="onboarding-peek" accessibilityLiveRegion="polite"
      style={[s.peek, { backgroundColor: skin.color.surface, borderColor: skin.color.line, borderRadius: skin.radius.card }]}>
      <View style={s.peekHead}>
        <Icon name="sparkles" size="inline" color={skin.color.action} />
        <CText role="label" tone="action" style={s.fill}>{`First workout · ${kept.length} movements · ${plan.minutes} min`}</CText>
      </View>
      <CText role="meta">{kept.map((m) => m.name).join(' · ')}</CText>
      {plan.moves.length > kept.length ? (
        <CText role="caption" tone="secondary">{`Trimmed for time: ${plan.moves.filter((m) => m.status === 'trimmed').map((m) => m.name).join(', ')}`}</CText>
      ) : null}
    </View>
  );
}

function WeekBuilder({ answers, update }: { answers: Answers; update: (patch: Partial<Answers>) => void }) {
  const { skin, large } = useControls();
  const ribbon = weekRibbon(answers.days);
  const advice = weekAdvice(answers.days);
  const flip = (day: DayKey) => update({ days: DAY_KEYS.filter((d) => (d === day ? !answers.days.includes(day) : answers.days.includes(d))) });
  return (
    <>
      <Title eyebrow="Your week" title="Tap the days that suit you." lead={`${RECOMMENDED_DAYS} days is the sweet spot to start. Rest days do half the work.`} />
      <View testID="onboarding-ribbon" style={[large ? s.ribbonList : s.ribbon, { backgroundColor: skin.color.surface, borderColor: skin.color.line, borderRadius: skin.radius.card }]}>
        {ribbon.map((cell) => {
          const on = cell.kind === 'strength';
          const icon: IconName = on ? 'dumbbell' : cell.kind === 'walk' ? 'footprints' : 'circle-dashed';
          const label = on ? 'Strength' : cell.kind === 'walk' ? 'Walk' : 'Rest';
          return (
            <Pressable key={cell.day} testID={`onboarding-day-${cell.day}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
              accessibilityLabel={`${DAY_NAMES[cell.day]}: ${label}`} accessibilityHint={on ? 'Makes it a rest day' : 'Makes it a strength day'}
              onPress={() => flip(cell.day)}
              style={({ pressed }) => [large ? s.ribbonRow : s.ribbonCell, { backgroundColor: pressed ? skin.color.sunken : skin.color.transparent, borderRadius: skin.radius.small }]}>
              <CText role="caption" tone={on ? 'ink' : 'secondary'}>{large ? DAY_NAMES[cell.day] : SHORT[cell.day]}</CText>
              <View style={[s.block, large && s.blockLarge, {
                borderRadius: skin.radius.small,
                backgroundColor: on ? skin.color.action : cell.kind === 'walk' ? skin.color.atmosphere : skin.color.sunken,
                borderColor: on ? skin.color.action : skin.color.line,
              }]}>
                <Icon name={icon} size="inline" color={on ? skin.color.onAction : skin.color.secondary} />
                {large ? <CText role="caption" tone={on ? 'onAction' : 'secondary'}>{label}</CText> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      {large ? null : (
        <View style={s.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {([['strength', 'Strength'], ['walk', 'Easy walk'], ['rest', 'Rest']] as const).map(([kind, text]) => (
            <View key={kind} style={s.legendItem}>
              <View style={[s.legendSwatch, {
                borderRadius: skin.radius.small,
                backgroundColor: kind === 'strength' ? skin.color.action : kind === 'walk' ? skin.color.atmosphere : skin.color.sunken,
                borderColor: kind === 'strength' ? skin.color.action : skin.color.line,
              }]} />
              <CText role="caption" tone="secondary">{text}</CText>
            </View>
          ))}
        </View>
      )}
      <View style={s.weekSummary} accessibilityLiveRegion="polite">
        <CText role="title">{`${answers.days.length} strength ${answers.days.length === 1 ? 'day' : 'days'}`}</CText>
        <CText role="meta" tone="secondary">
          {answers.days.length ? `${weeklyMinutes(answers)} min a week · ${DAY_KEYS.filter((d) => answers.days.includes(d)).map((d) => DAY3[d]).join(' · ')}` : 'No days yet'}
        </CText>
        {advice ? (
          <View style={[s.advice, { backgroundColor: skin.color.warningSurface, borderRadius: skin.radius.small }]}>
            <Icon name="info" size="inline" color={skin.color.warning} />
            <CText role="meta" tone="warning" style={s.fill}>{advice}</CText>
          </View>
        ) : null}
      </View>
    </>
  );
}

const STAGE_MOVES: readonly { id: FigureMovement; label: string; cue: string }[] = [
  { id: 'squat', label: 'Squat', cue: 'Sit between your feet, then push the floor away.' },
  { id: 'hinge', label: 'Hinge', cue: 'Send your hips back; keep the weights close.' },
  { id: 'push', label: 'Push', cue: 'Lower with control, press up smoothly.' },
];

function MovementStage() {
  const { skin, reduceMotion, large } = useControls();
  const [move, setMove] = useState<FigureMovement>('squat');
  const [paused, setPaused] = useState(false);
  const current = STAGE_MOVES.find((m) => m.id === move) ?? STAGE_MOVES[0];
  return (
    <>
      <Title eyebrow="Movements" title="Meet the three patterns." lead="Almost everything you’ll do is a squat, a hinge or a push. Tap the stage to pause." />
      <Pressable testID="onboarding-stage" accessibilityRole="button" accessibilityLabel={`${current.label} demonstration. ${paused ? 'Paused' : 'Playing'}.`}
        accessibilityHint={paused ? 'Plays the movement' : 'Pauses the movement'} onPress={() => setPaused((p) => !p)}
        style={[s.stage, { backgroundColor: C.stage, borderRadius: skin.radius.card }]}>
        <PaperFigure movement={move} state={reduceMotion ? 'still' : 'demo'} paused={paused} size={large ? L.figure.stage * 0.75 : L.figure.stage} decorative />
        <View style={[s.stagePill, { backgroundColor: skin.color.surface, borderRadius: skin.radius.small }]}>
          <Icon name={paused || reduceMotion ? 'play' : 'pause'} size="status" color={skin.color.ink} />
          <CText role="caption">{reduceMotion ? 'Still pose' : paused ? 'Paused' : 'Playing'}</CText>
        </View>
      </Pressable>
      <View accessibilityRole="radiogroup" style={s.stageChips}>
        {STAGE_MOVES.map((m) => {
          const on = m.id === move;
          return (
            <Pressable key={m.id} testID={`onboarding-stage-${m.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { setMove(m.id); setPaused(false); }}
              style={[s.stageChip, { borderRadius: skin.radius.chip, backgroundColor: on ? skin.color.action : skin.color.surface, borderColor: on ? skin.color.action : skin.color.controlBorder }]}>
              <CText role="bodyStrong" tone={on ? 'onAction' : 'ink'}>{m.label}</CText>
            </Pressable>
          );
        })}
      </View>
      <View style={[s.cue, { borderColor: skin.color.action }]}>
        <CText role="label" tone="secondary">Cue</CText>
        <CText role="bodyStrong">{current.cue}</CText>
      </View>
    </>
  );
}

function FirstWorkout({ answers }: { answers: Answers }) {
  const plan = adaptFirstWorkout(answers);
  return (
    <>
      <Title eyebrow="First workout" title="Here’s your first session." lead={`${plan.kept} movements · ${plan.minutes} minutes · ${plan.sets} sets each. Built from your answers.`} />
      <View style={s.list} testID="onboarding-first-list">
        {plan.moves.map((move) => <MoveRow key={move.id} move={move} />)}
      </View>
    </>
  );
}

function MoveRow({ move }: { move: PlannedMove }) {
  const { skin, advanced } = useControls();
  const [open, setOpen] = useState(advanced);
  const kept = move.status === 'kept';
  return (
    <View style={[s.move, { borderRadius: skin.radius.field, backgroundColor: kept ? skin.color.surface : skin.color.sunken, borderColor: skin.color.line }]}>
      <View style={s.moveHead}>
        <View style={s.fill}>
          <CText role="bodyStrong" tone={kept ? 'ink' : 'secondary'}>{move.name}</CText>
          <CText role="meta" tone="secondary">{move.dose}</CText>
        </View>
        <View style={[s.tag, { borderRadius: skin.radius.small, backgroundColor: kept ? skin.color.successSurface : skin.color.warningSurface }]}>
          <Icon name={kept ? 'check' : 'minus'} size="status" color={kept ? skin.color.success : skin.color.warning} />
          <CText role="caption" tone={kept ? 'success' : 'warning'}>{kept ? 'Kept' : 'Trimmed'}</CText>
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Why: ${move.name}`} onPress={() => setOpen((o) => !o)}
        testID={`onboarding-why-${move.id}`} style={s.why}>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="inline" color={skin.color.action} />
        <CText role="label" tone="action">Why</CText>
      </Pressable>
      {open ? <CText role="meta" tone="ink" style={s.whyText}>{move.why}</CText> : null}
    </View>
  );
}

function Practice({ reps, setReps }: { reps: number; setReps: (n: number) => void }) {
  const { skin, reduceMotion, large } = useControls();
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
    <>
      <Title eyebrow="Practice" title={done ? 'That’s the movement.' : 'Try three slow reps.'}
        lead={done ? 'Nice and steady. Your first workout starts exactly like this.' : 'Stand up from a chair, then sit back down. Tap after each one. Go at your own pace.'} />
      <View style={[s.practice, large && s.practiceLarge]}>
        <View style={[s.practiceFigure, { backgroundColor: C.stage, borderRadius: skin.radius.card }]}>
          <PaperFigure movement="squat" state={done && !reduceMotion ? 'celebrate' : reduceMotion ? 'still' : 'demo'} progress={done ? undefined : progress}
            size={large ? L.figure.practice * 0.8 : L.figure.practice} decorative />
        </View>
        <View style={s.practiceSide}>
          <View style={s.repDots} accessible accessibilityLabel={`${reps} of 3 reps done`} accessibilityLiveRegion="polite">
            {[0, 1, 2].map((i) => (
              <View key={i} style={[s.repDot, { backgroundColor: i < reps ? skin.color.action : skin.color.surface, borderColor: i < reps ? skin.color.action : skin.color.controlBorder }]}>
                {i < reps ? <Icon name="check" size="inline" color={skin.color.onAction} /> : <CText role="caption" tone="secondary">{String(i + 1)}</CText>}
              </View>
            ))}
          </View>
          <Pressable testID="onboarding-rep" accessibilityRole="button" accessibilityLabel={done ? 'All three reps done' : `I did rep ${reps + 1}`}
            accessibilityState={{ disabled: done }} disabled={done} onPress={rep}
            style={({ pressed }) => [s.repButton, {
              borderRadius: skin.radius.card,
              backgroundColor: done ? skin.color.successSurface : pressed ? skin.color.actionPressed : skin.color.action,
            }]}>
            {done ? <Icon name="circle-check" size="large" color={skin.color.success} /> : <CText role="title" tone="onAction">{`Rep ${reps + 1}`}</CText>}
            <CText role="caption" tone={done ? 'success' : 'onAction'} align="center">{done ? 'All three done' : 'Tap when you stand'}</CText>
          </Pressable>
        </View>
      </View>
      {done ? (
        <ControlButton kind="quiet" compact label="Practise again" icon="rotate-ccw" onPress={() => setReps(0)} testID="onboarding-rep-again" />
      ) : null}
    </>
  );
}

function AccountHandoff({ answers, onStartOver }: { answers: Answers; onStartOver: () => void }) {
  const { skin } = useControls();
  const insets = useSafeAreaInsets();
  const plan = adaptFirstWorkout(answers);
  const [choice, setChoice] = useState<string | null>(null);
  const goal = GOALS.find((g) => g.id === answers.goal)?.title ?? 'Everyday strength';
  const days = DAY_KEYS.filter((d) => answers.days.includes(d)).map((d) => DAY3[d]).join(' · ') || 'Days to choose';
  return (
    <View style={[s.account, { paddingBottom: insets.bottom }]}>
      <Title eyebrow="Last step" title="Save your plan." lead="Saving creates your account so your plan and history follow you. Until then, your answers stay on this phone." />
      <View testID="onboarding-plan-card" style={[s.planCard, { backgroundColor: skin.color.surface, borderColor: skin.color.line, borderRadius: skin.radius.card }]}>
        <PlanRow icon="target" label="Goal" value={goal} />
        <PlanRow icon="calendar-days" label="Week" value={`${days} · ${answers.minutes} min`} />
        <PlanRow icon="dumbbell" label="First workout" value={`${plan.kept} movements, adapted to you`} />
        <PlanRow icon="bell" label="Reminder" value={REMINDERS.find((r) => r.id === answers.reminder)?.title ?? 'None'} last />
      </View>
      {choice ? (
        <View style={[s.advice, { backgroundColor: skin.color.successSurface, borderRadius: skin.radius.small }]} accessibilityLiveRegion="polite">
          <Icon name="info" size="inline" color={skin.color.success} />
          <CText role="meta" tone="success" style={s.fill}>{`${choice} Preview only: nothing is created here.`}</CText>
        </View>
      ) : null}
      <View style={s.accountActions}>
        <ControlButton label="Continue with Apple" icon="lock-keyhole" onPress={() => setChoice('Sign in with Apple would open here.')} testID="onboarding-apple" />
        <ControlButton kind="secondary" label="Continue with email" icon="mail" onPress={() => setChoice('Email sign-up would open here.')} testID="onboarding-email" />
        <ControlButton kind="quiet" label="Not now, show me the first workout" onPress={() => setChoice('You can save any time from Settings.')} testID="onboarding-later" />
      </View>
      <ControlButton kind="quiet" compact label="Start over" icon="rotate-ccw" onPress={onStartOver} testID="onboarding-start-over" />
    </View>
  );
}

function PlanRow({ icon, label, value, last }: { icon: IconName; label: string; value: string; last?: boolean }) {
  const { skin } = useControls();
  return (
    <View style={[s.planRow, { borderBottomColor: skin.color.line, borderBottomWidth: last ? 0 : hairline }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Icon name={icon} size="inline" color={skin.color.action} />
      <View style={s.fill}>
        <CText role="caption" tone="secondary">{label}</CText>
        <CText role="bodyStrong">{value}</CText>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  // The header owns the 8 pt under the progress bar, so scrolled content clips clear of it; the beat adds its own
  // air above the eyebrow so the eyebrow reads with its title, not with the bar.
  scroll: { paddingHorizontal: L.gutter, paddingTop: space.s12, paddingBottom: space.s32, width: '100%', maxWidth: L.maxWidth, alignSelf: 'center' },
  beat: { gap: space.s20 },
  header: { paddingHorizontal: L.gutter, paddingTop: space.s8, paddingBottom: space.s8, gap: space.s8, width: '100%', maxWidth: L.maxWidth, alignSelf: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', minHeight: L.header.minHeight - space.s12 },
  headerSpacer: { width: L.choice.minHeight - space.s20 },
  headerText: { flex: 1, alignItems: 'center' },
  progress: { flexDirection: 'row', gap: L.progress.gap },
  segment: { flex: 1, height: L.progress.height, borderRadius: L.progress.radius },
  title: { gap: space.s8 },
  footer: { paddingHorizontal: L.gutter, paddingTop: L.footer.paddingTop, gap: L.footer.gap, borderTopWidth: hairline, width: '100%', maxWidth: L.maxWidth, alignSelf: 'center' },
  reason: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  footerInline: { marginTop: space.s24, paddingTop: L.footer.paddingTop + space.s4, gap: L.footer.gap, borderTopWidth: hairline },
  welcome: { gap: space.s20 },
  welcomeFigure: { alignItems: 'center', justifyContent: 'flex-end', paddingTop: space.s8 },
  sun: { position: 'absolute', width: L.figure.welcome, height: L.figure.welcome, borderRadius: L.figure.welcome / 2, top: space.s8 },
  promises: { gap: space.s12 },
  promise: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  promiseIcon: { width: L.choice.indicator + space.s12, height: L.choice.indicator + space.s12, alignItems: 'center', justifyContent: 'center' },
  list: { gap: space.s12 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: L.choice.minHeight, paddingHorizontal: space.s16, paddingVertical: space.s12 },
  radio: { width: L.choice.indicator, height: L.choice.indicator, borderRadius: L.choice.indicator / 2, borderWidth: selectionStroke, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: L.chip.minHeight, paddingHorizontal: space.s16, paddingVertical: space.s8, borderWidth: hairline },
  peek: { padding: space.s16, gap: space.s8, borderWidth: hairline },
  peekHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  ribbon: { flexDirection: 'row', gap: L.ribbon.gap, padding: space.s8, borderWidth: hairline },
  ribbonList: { gap: space.s4, padding: space.s8, borderWidth: hairline },
  ribbonCell: { flex: 1, minHeight: L.ribbon.cellMinHeight, alignItems: 'center', justifyContent: 'center', gap: space.s8, paddingVertical: space.s8 },
  ribbonRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s12, minHeight: L.chip.minHeight + space.s8, paddingHorizontal: space.s8 },
  block: { width: '100%', height: L.ribbon.block, alignItems: 'center', justifyContent: 'center', borderWidth: hairline },
  blockLarge: { width: 'auto', height: 'auto', flexDirection: 'row', gap: space.s8, paddingHorizontal: space.s12, paddingVertical: space.s8 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  legendSwatch: { width: L.ribbon.swatch, height: L.ribbon.swatch, borderWidth: hairline },
  weekSummary: { gap: space.s4 },
  advice: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s8, padding: space.s12, marginTop: space.s8 },
  stage: { minHeight: L.stage.minHeight, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: space.s16, overflow: 'hidden' },
  stagePill: { position: 'absolute', top: space.s12, right: space.s12, flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s8, paddingVertical: space.s4 },
  stageChips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  stageChip: { flexGrow: 1, minHeight: L.chip.minHeight, paddingHorizontal: space.s16, alignItems: 'center', justifyContent: 'center', borderWidth: hairline },
  cue: { borderLeftWidth: selectionStroke * 2, paddingLeft: space.s12, gap: space.s2 },
  // The Why row is a 44 pt target with a short label; it supplies most of the card's bottom inset.
  move: { paddingHorizontal: space.s16, paddingTop: space.s16, paddingBottom: space.s4, gap: space.s4, borderWidth: hairline },
  moveHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12, flexWrap: 'wrap' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s8, paddingVertical: space.s2 },
  why: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: L.chip.minHeight - space.s4, alignSelf: 'flex-start' },
  whyText: { paddingBottom: space.s12 },
  practice: { flexDirection: 'row', gap: space.s16, alignItems: 'center' },
  practiceLarge: { flexDirection: 'column', alignItems: 'stretch' },
  practiceFigure: { alignItems: 'center', justifyContent: 'center', padding: space.s12 },
  practiceSide: { flex: 1, gap: space.s16, alignItems: 'stretch' },
  repDots: { flexDirection: 'row', gap: space.s8, justifyContent: 'center' },
  repDot: { width: L.choice.indicator + space.s12, height: L.choice.indicator + space.s12, borderRadius: (L.choice.indicator + space.s12) / 2, borderWidth: selectionStroke, alignItems: 'center', justifyContent: 'center' },
  repButton: { minHeight: L.repButton.size, alignItems: 'center', justifyContent: 'center', gap: space.s4, padding: space.s16 },
  account: { gap: space.s20 },
  planCard: { paddingHorizontal: space.s16, borderWidth: hairline },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s12 },
  accountActions: { gap: space.s12 },
});
