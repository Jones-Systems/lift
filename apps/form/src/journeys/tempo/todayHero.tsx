import React, { useEffect, type ReactNode } from 'react';
import { Image, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { dayText } from '../dates';
import type { Movement } from '../athlete/contract';
import type { Journey } from '../model';
import { portraits } from '../portraits';
import type { Move, Routine, Session } from '../port';
import { count } from '../progress/records';
import { entryText, targetText } from '../shared/Workout';
import { nextDraft } from '../training/progress';
import { Figure } from './Figure';
import { Icon, type SymbolName } from './Icon';
import { Pop, Squeeze } from './motion';
import { useStage } from './stage';
import { color, pull, s, spring } from './tokens';
import { heroShape, todayKit as t, tone } from './today.tokens';
import { Snap } from './todayBand';
import { Action, pending, T, useLayout } from './ui';

const sweep = {
  back: 'M0 30C70 0 170 14 262 22S360 40 400 20V312C330 346 250 306 150 328S40 338 0 320Z',
  under: 'M0 50C80 28 170 14 250 24S350 74 400 40V318C340 338 262 320 170 334S46 344 0 332Z',
  field: 'M0 44C80 14 170 26 240 40S340 92 400 66V300C330 334 236 302 150 320S50 332 0 314Z',
  edge: 'M0 314C50 332 64 338 150 320S330 334 400 300V307C330 342 236 309 150 327S50 339 0 321Z',
  shine: 'M0 53C80 24 170 36 240 50S340 102 400 76',
};
/** One of the three big bands behind the workout. Each is let go from its own side. */
function Sweep({ from, turn, order, children }: { from: number; turn: number; order: number; children: ReactNode }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => { at.value = quiet ? 1 : withDelay(order * pull.stagger, withSpring(1, spring.stretch)); }, [at, order, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [
    { translateX: (1 - at.value) * heroShape.slide * from }, { rotate: `${turn * (0.2 + 0.8 * at.value)}deg` }, { scaleY: 0.94 + 0.06 * at.value }] }));
  return <Animated.View style={[t.field, moving]}>
    <Svg width="100%" height="100%" viewBox="0 0 400 340" preserveAspectRatio="none">{children}</Svg>
  </Animated.View>;
}
const Field = React.memo(function Field({ live }: { live: boolean }) {
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={t.cover}>
    <Sweep from={1} turn={heroShape.backTurn} order={0}><Path d={sweep.back} fill={live ? color.plan : color.ice} /></Sweep>
    <Sweep from={-1} turn={heroShape.frontTurn} order={1}><Path d={sweep.under} fill={live ? color.done : color.blue} /></Sweep>
    <Sweep from={heroShape.nudge} turn={0} order={2}>
      <Path d={sweep.field} fill={live ? color.action : color.done} />
      <Path d={sweep.edge} fill={live ? tone.greenEdge : tone.sunEdge} />
      <Path d={sweep.shine} stroke={live ? tone.greenSoft : tone.sunBright} strokeWidth={5} strokeLinecap="round" fill="none" />
    </Sweep>
  </View>;
});

const { most, least, line, letter, tight } = heroShape.name;
/** A big size that leaves every word room in its column. The estimate is generous, so any headline face fits; long names wrap. */
function nameFace(name: string, column: number, scale: number) {
  const words = name.split(/\s+/);
  const cap = (words.length > 2 ? most * 0.7 : most) * Math.min(scale, 1.1);
  const fontSize = Math.round(Math.max(least, Math.min(cap, column / (Math.max(...words.map(word => word.length)) * letter))));
  return { fontSize, lineHeight: Math.round(fontSize * line), letterSpacing: fontSize * tight };
}

export function Quiet({ label, icon, ink = color.ink, onPress, reason, testID }: {
  label: string; icon?: SymbolName; ink?: string; onPress(): void; reason?: string; testID?: string;
}) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!reason }} accessibilityHint={reason}
    testID={testID} onPress={() => { if (!reason) onPress(); }} style={t.quiet}>
    {icon && <Icon name={icon} size={18} tint={ink} />}<T kind="label" style={{ color: ink }}>{label}</T>
  </Squeeze>;
}

/** The open workout at a glance: one big mark per exercise, its sets as slanted steps after it. */
function Steps({ session, now }: { session: Session; now?: Move }) {
  const { moves } = session.routine;
  const small = moves.length > 5 ? t.stepSmall : null;
  const logged = (move: Move) => session.sets.filter(set => set.key === move.key).length;
  return <View style={t.steps} accessible accessibilityRole="image"
    accessibilityLabel={moves.map(move => `${move.name}, ${Math.min(logged(move), move.sets)} of ${count(move.sets, 'set')}`).join('. ')}>
    {moves.map((move, i) => {
      const done = logged(move), full = done >= move.sets, current = move.key === now?.key;
      return <React.Fragment key={move.key}>
        <Snap index={i}><Pop mark={full} style={[t.stepMark, small, current && t.stepNow, full && t.stepDone]}>
          {full ? <Icon name="check" size={20} /> : move.movement
            ? <Image accessible={false} source={portraits[move.movement]} resizeMode="contain" style={t.stepPicture} />
            : <T kind="small" style={s.accent}>{i + 1}</T>}
        </Pop></Snap>
        <View style={t.ticks}>{Array.from({ length: move.sets }, (_, n) =>
          <Pop key={n} mark={n < done} style={[t.tick, n < done ? t.tickDone : current && n === done && t.tickNow]} />)}</View>
      </React.Fragment>;
    })}
  </View>;
}

const level = new Set<Movement>(['supported-row', 'floor-press', 'dead-bug', 'glute-bridge', 'push-up', 'forearm-plank']);
/** The figure stands past the edge of its band. Its square stage may run under the words. */
function Art({ move, width }: { move?: Move; width: number }) {
  if (!move?.movement) return null;
  const { most, part, across } = heroShape.figure;
  const flat = level.has(move.movement);
  const side = Math.min(most, width * part) * (flat ? across : 1);
  return <Figure movement={move.movement} name={move.name} style={[t.heroFigure, flat && t.heroFlat, { width: side, height: side }]} />;
}

/** Everything about today's workout, on Tempo's big bands. */
export function Hero({ j, plan }: { j: Journey; plan: Routine }) {
  const stage = useStage();
  const { width, scale } = useLayout();
  const { data, week } = j;
  const { sample, prefs } = data;
  const session = data.paused ?? data.active;
  const day = week.days.find(item => item.today);
  const reason = pending(data) ?? (data.historyLoading ? 'Checking your workout history.'
    : !plan.moves.length ? 'Choose a plan with movements first.' : undefined);
  const column = (width - 44) * heroShape.column;
  const body = (children: ReactNode, live = false) => <View style={t.hero}><Field live={live} /><View style={[t.heroBody, { paddingTop: heroShape.headroom * scale }]}>{children}</View></View>;

  if (session) {
    const next = plan.moves.find(move => session.sets.filter(set => set.key === move.key).length < move.sets);
    const started = next && session.sets.some(set => set.key === next.key) ? nextDraft(session, next) : null;
    const detail = next && (started ? `Set ${started.number} of ${next.sets} · ${entryText(started.draft, prefs.unit)}` : targetText(next, prefs.unit)).replace(/ (\S+)$/, '\u00a0$1');
    const total = plan.moves.reduce((sum, move) => sum + move.sets, 0);
    const title = next?.name ?? 'All sets logged';
    return body(<>
      <View style={t.heroTop}>
        <Snap style={t.sun} />
        <Art move={next ?? plan.moves[plan.moves.length - 1]} width={width} />
        <View style={{ width: column }}>
          <T kind="label" testID="session" style={t.onGreenSoft}>{plan.name}</T>
          <T kind="giant" style={[t.onGreen, nameFace(title, column, scale)]}>{title}</T>
          <T kind="label" style={[t.onGreen, s.top8]}>{detail ?? 'Open it to finish. Lovely work.'}</T>
        </View>
      </View>
      <Steps session={session} now={next} />
      <Action icon="play" kind="lime" label="Resume workout" testID="primary" onPress={j.begin} reason={reason} style={t.heroAction} />
      <View style={t.heroLinks}>
        <View style={t.quiet}><T kind="label" style={t.onGreen}>{session.sets.length} of {count(total, 'set')} logged</T></View>
        {sample ? <Quiet label="Need a hand?" icon="coach" ink={tone.onGreen} onPress={() => stage.coach('not-working')} />
          : <Quiet label="See workout" onPress={() => j.select('plan')} />}
      </View>
    </>, true);
  }

  const off = !!data.schedule?.value && !!day && !day.planned && !day.done;
  const kicker = day?.done ? 'Done for today. Lovely work.' : off ? 'Rest day. Fancy moving anyway?'
    : day ? dayText(day.iso, { weekday: 'long' }) + '’s workout' : 'Your next workout';
  const undo = sample?.undoToday;
  const short = (sample || j.beginBlock) && plan.minutes > 5;
  const saved = day?.sessions[0];
  return body(<>
    <T kind="label" style={[t.onSun, { maxWidth: width - heroShape.head }]}>{kicker}</T>
    <View style={t.heroTop}>
      <Art move={plan.moves[0]} width={width} />
      <View style={{ width: column }}>
        <T kind="giant" testID="session" style={nameFace(plan.name, column, scale)}>{plan.name}</T>
        <T kind="label" style={[t.onSun, s.top8]}>{plan.minutes} min · {count(plan.moves.length, 'movement')}</T>
      </View>
    </View>
    {saved ? <Action icon="check" label="View workout" onPress={() => sample ? stage.history(saved.id) : j.go('detail', { session: saved })} style={t.heroAction} />
      : <Action icon="play" label="Start workout" testID="primary" onPress={stage.start} reason={reason} style={t.heroAction} />}
    {!!undo && <T kind="detail" accessibilityLiveRegion="polite" style={[s.centered, s.muted, s.top8]}>Plan updated for today.</T>}
    <View style={t.heroLinks}>
      {saved ? <Quiet icon="play" label="Start workout" testID="primary" reason={reason} onPress={stage.start} />
        : <Quiet label="See workout" onPress={() => j.select('plan')} />}
      {undo ? <Quiet icon="replay" label="Restore today’s plan" reason={pending(data)} onPress={undo} />
        : short && <Quiet icon="short" label={sample ? 'Shorten to 5 min' : 'Try a 5 min block'} reason={pending(data)} onPress={() => j.go('shorten')} />}
    </View>
  </>);
}
