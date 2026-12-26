// Today: the week high up as a row of paper marks, today's workout as a warm tray with a hand of exercise cards,
// and the person's group. Nothing starts from here; the action opens the workout, which lists itself first.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../../shared/icons';
import { PaperFigure } from '../../../shared/illustration';
import { useReduceMotion } from '../../../shared/motionProvider';
import { GradientFill, OverFill, T, useFlowEnv, useGlyph } from '../../kit';
import { Target, type PageProps } from '../contract';
import { currentSet, MOVES, setTotals, targets, type AppState, type PlanDay } from '../model';
import { lettering, t } from '../tokens';
import { Deal, Turn } from '../turn';
import { today } from './today.tokens';
import { Group } from './todayGroup';
import { Hand, useHand } from './todayHand';
import { dayWords, DayMark, decor, SeatAction } from './todayParts';

const HELLO = { ready: 'Ready when you are', active: 'You’re doing well', finished: 'Lovely work today' } as const;

export function TodayPage({ app, go }: PageProps) {
  const { width: column, gutter, compact, large } = useFlowEnv();
  const width = column - gutter * 2;
  const day = app.week.find((item) => item.today);
  return (
    <View style={[s.page, compact && s.pageCompact]}>
      <View style={s.head}>
        <View style={s.first}>
          <T role="sectionTitle" tone="action" testID="today-name">{lettering.name}</T>
          <T role="meta" tone="secondary">{day ? `${day.long}, October ${day.date}` : 'Today'}</T>
        </View>
        <Turn face={app.workout.status}><T role={compact || large ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{HELLO[app.workout.status]}</T></Turn>
      </View>
      <Week week={app.week} finished={app.workout.status === 'finished'} onOpen={() => go('plan')} />
      <TodaysWorkout app={app} width={width} onOpen={() => go('workout')} />
    </View>
  );
}

/* ---------------- the week ---------------- */

function Week({ week, finished, onOpen }: { week: readonly PlanDay[]; finished: boolean; onOpen: () => void }) {
  const { large, gutter } = useFlowEnv();
  const w = today.week;
  const scale = large ? w.largeScale : 1;
  const row = (
    <Pressable testID="today-week" accessibilityRole="button" accessibilityLabel={`Your week. ${week.map(dayWords).join('. ')}`} accessibilityHint="Opens your plan" onPress={onOpen} style={s.week}>
      {week.map((day, index) => (
        <Deal key={day.id} index={index} style={large ? s.dayLarge : s.day}>
          <T role="meta" tone={day.today ? 'ink' : 'secondary'} style={day.today ? lettering.bold : null}>{day.label}</T>
          <View style={[s.markBox, { height: w.today * scale, transform: [{ translateY: Math.sin(index * 1.25) * w.rise }] }]}>
            <Turn face={`${day.item?.id ?? 'free'}|${day.done || (day.today && finished)}`}><DayMark day={day} done={day.done || (day.today && finished)} scale={scale} /></Turn>
          </View>
        </Deal>
      ))}
    </Pressable>
  );
  if (!large) return row;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[s.weekScroll, { marginHorizontal: -gutter }]} contentContainerStyle={[s.weekContent, { paddingHorizontal: gutter }]}>{row}</ScrollView>;
}

/* ---------------- today's workout ---------------- */

function TodaysWorkout({ app, width, onOpen }: { app: AppState; width: number; onOpen: () => void }) {
  const { compact, large } = useFlowEnv();
  const { workout } = app;
  const hand = useHand(workout.blocks, width);
  const active = workout.status === 'active';
  const finished = workout.status === 'finished';
  const now = active ? currentSet(app) : null;
  const { done, total } = setTotals(app);
  const lead = now?.block ?? workout.blocks[0];
  const movement = lead ? MOVES[now ? now.set.move : lead.move].movement : 'squat';
  const title = now ? MOVES[now.set.move].name : workout.title;
  const detail = now ? `Set ${now.setIndex + 1} of ${now.block.sets.length}` : finished ? `${done} ${done === 1 ? 'set' : 'sets'} saved` : null;
  const glyph = useGlyph('standard');
  const tray = today.tray;
  const figure = compact && large ? tray.figureTight : compact || large ? tray.figureCompact : finished ? tray.figureDone : tray.figure;
  return (
    <>
      <View>
        <Pressable testID="today-workout" accessibilityRole="button" accessibilityLabel={`${title}${detail ? `, ${detail}` : ''}${finished ? '' : `, ${workout.minutes} minutes`}`}
          accessibilityHint="Shows everything in it before you start" onPress={onOpen}
          style={({ pressed }) => [s.tray, compact && s.trayCompact, { paddingBottom: tray.overlap + (active ? tray.gapActive : tray.gap) }, pressed && s.trayPressed]}>
          <GradientFill stops={tray.fill} radius={compact ? tray.radiusCompact : tray.radius} />
          <View style={[s.figure, finished && s.figureDone, compact && s.figureCompact, large && s.figureLarge]} {...decor}>
            <PaperFigure movement={movement} state={finished ? 'celebrate' : 'demo'} size={figure} />
          </View>
          <View style={[s.trayText, compact && s.trayTextCompact, large && s.trayTextLarge]}>
            <Turn face={`${title}|${detail}`}>
              <T role="sectionTitle" accessibilityRole="header">{title}</T>
              {detail ? <T role="bodyStrong">{detail}</T> : null}
            </Turn>
          </View>
          {finished ? null : (
            <View style={s.trayRow}>
              <Target id={targets.minutes} radius={today.minutes.radius} style={s.minutesHost}>
                <Turn face={workout.minutes}>
                  <View style={s.minutes}><OverFill><Icon name="clock-3" size={glyph} color={t.color.action} /></OverFill><T role="bodyStrong" numberOfLines={1}>{`${workout.minutes} min`}</T></View>
                </Turn>
              </Target>
            </View>
          )}
          {active ? <Steps app={app} done={done} total={total} /> : null}
        </Pressable>
        <View style={s.hand}><Hand blocks={workout.blocks} hand={hand} current={now?.block.id ?? null} finished={finished} /></View>
      </View>
      <Follow height={hand.height}><Group width={width} you={finished} /></Follow>
    </>
  );
}

/** The whole workout as small steps, one group per exercise. */
function Steps({ app, done, total }: { app: AppState; done: number; total: number }) {
  const now = currentSet(app)?.set.id;
  return (
    <View style={s.stepsRow} accessible accessibilityLabel={`${done} of ${total} sets done`}>
      <T role="meta">{`${done} of ${total} sets`}</T>
      <View style={s.steps}>
        {app.workout.blocks.map((block) => (
          <View key={block.id} style={s.stepGroup}>
            {block.sets.map((item) => <View key={item.id} style={[s.step, item.done ? s.stepDone : item.id === now ? s.stepNow : null]} />)}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Whatever sits under the hand glides to its new place instead of jumping when the hand gets shorter or taller. */
function Follow({ height, children }: { height: number; children: ReactNode }) {
  const reduce = useReduceMotion();
  const last = useRef(height);
  const y = useSharedValue(0);
  useLayoutEffect(() => {
    const by = last.current - height;
    last.current = height;
    if (!by || reduce) return;
    y.value += by;
    y.value = withSpring(0, today.motion.soft);
  }, [height, reduce, y]);
  const glide = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={glide}>{children}</Animated.View>;
}

/* ---------------- the seat ---------------- */

export function TodaySeat({ app, go }: PageProps) {
  const { status } = app.workout;
  const open = () => go('workout');
  if (status === 'active') return <SeatAction testID="today-seat" label="Back to workout" icon="arrow-right" onPress={open} />;
  if (status === 'finished') return <SeatAction testID="today-seat" label="See how it went" icon="star" onPress={open} />;
  return <SeatAction testID="today-seat" label="Get started" hint="Shows today’s workout first. You start it there." icon="dumbbell" onPress={open} />;
}

const s = StyleSheet.create({
  page: { gap: today.gap },
  pageCompact: { gap: today.gapCompact },
  head: { gap: today.headGap },
  first: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: today.gapCompact },
  week: { flexDirection: 'row' },
  weekScroll: { flexGrow: 0 },
  weekContent: { paddingVertical: today.week.paddingY },
  day: { flex: 1, alignItems: 'center', gap: today.week.gap },
  dayLarge: { width: today.week.column, alignItems: 'center', gap: today.week.gap },
  markBox: { alignItems: 'center', justifyContent: 'center' },

  tray: { minHeight: today.tray.minHeight, borderRadius: today.tray.radius, borderCurve: 'continuous', padding: today.tray.padding, gap: today.tray.textGap, boxShadow: today.tray.shadow },
  trayCompact: { minHeight: today.tray.minHeightCompact, gap: today.tray.gap, borderRadius: today.tray.radiusCompact, padding: today.tray.paddingCompact },
  trayPressed: { transform: [{ scale: 0.985 }] },
  trayText: { width: `${today.tray.textShare * 100}%` },
  trayTextCompact: { width: `${today.tray.textShareCompact * 100}%` },
  trayTextLarge: { width: `${today.tray.textShareLarge * 100}%` },
  trayRow: { flexDirection: 'row' },
  figure: { position: 'absolute', right: today.tray.figureRight, top: -today.tray.figureRise },
  figureDone: { top: -today.tray.figureDoneRise },
  figureCompact: { top: -today.tray.figureRiseCompact },
  figureLarge: { top: today.tray.gap },
  minutesHost: { alignSelf: 'flex-start' },
  minutes: {
    minHeight: today.minutes.height, borderRadius: today.minutes.radius, paddingHorizontal: today.minutes.paddingX, flexDirection: 'row', alignItems: 'center',
    gap: today.minutes.gap, backgroundColor: today.minutes.fill, boxShadow: today.tray.shadow,
  },
  stepsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space.s12, rowGap: today.steps.gap },
  steps: { flexDirection: 'row', gap: today.steps.blockGap },
  stepGroup: { flexDirection: 'row', gap: today.steps.gap },
  step: { width: today.steps.size, height: today.steps.size, borderRadius: today.steps.radius, borderWidth: today.steps.stroke, borderColor: today.steps.edge, backgroundColor: today.steps.wait },
  stepDone: { backgroundColor: today.steps.done, borderColor: today.steps.done },
  stepNow: { borderColor: today.steps.now, backgroundColor: today.week.now },
  hand: { marginTop: -today.tray.overlap },
});
