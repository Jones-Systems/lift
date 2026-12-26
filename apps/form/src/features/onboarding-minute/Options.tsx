// What the tray shows for each word: one tap for a single answer, ticks for the two that take several.
// Every kind of answer has its own shape, so the tray never becomes one long list of the same row.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { clock, depths, entries, fit, halves, mug, rise } from './flowtokens';
import {
  AREAS, buildPlan, DAYS, EXPERIENCES, GOALS, KIT, MINUTES, needsCheck, PLACES, toggleArea, toggleKit,
  type Answers, type Days, type Draft, type Experience, type Field, type Goal, type Minutes, type Place, type Worsening,
} from './model';
import { useFlight } from './Sentence';
import { color, layout, motion, radius, space, stroke, target } from './tokens';
import { Bubble, HelpDot, Lively, Pop, T, Tap, useArrival, useLook, type Explain } from './ui';
import { WHY } from './words';

export type PadProps = {
  /** The follow-up about sore areas is shown somewhere else. */
  apart?: boolean;
  field: Field;
  draft: Draft;
  onTell: <F extends Field>(field: F, value: Answers[F]) => void;
  onWorsening: (value: Worsening) => void;
  onExplain: (topic: Explain) => void;
  /** Short windows: smaller pictures and no second lines, so every choice is on the screen at once. */
  short?: boolean;
};

const QUESTION: Record<Field, string> = {
  goal: 'What’s it for?', experience: 'Have you done strength work?', minutes: 'How long suits a busy day?',
  days: 'How many days a week?', place: 'Where will you be?', kit: 'What’s within reach?', ease: 'Anything to go easy on?',
};

export function OptionPad(props: PadProps) {
  const { field, draft, onTell, onExplain, short } = props;
  const check = !props.apart && field === 'ease' && (needsCheck(draft.answers) || draft.answers.worsening !== null);
  return (
    <View style={s.pad}>
      <View style={s.head}>
        <T role="question" accessibilityRole="header" style={s.headText}>{QUESTION[field]}</T>
        <HelpDot topic={WHY[field]} onOpen={onExplain} />
      </View>
      {field === 'goal' ? <Goals draft={draft} onTell={onTell} /> : null}
      {field === 'experience' ? <Experiences draft={draft} onTell={onTell} short={short} /> : null}
      {field === 'minutes' ? <MinutesDial draft={draft} onTell={onTell} /> : null}
      {field === 'days' ? <Mugs draft={draft} onTell={onTell} /> : null}
      {field === 'place' ? <Places draft={draft} onTell={onTell} short={short} /> : null}
      {field === 'kit' ? <KitPad draft={draft} onTell={onTell} /> : null}
      {field === 'ease' ? <EasePad draft={draft} onTell={onTell} /> : null}
      {check ? <CheckPad {...props} /> : null}
    </View>
  );
}
type Pad = Pick<PadProps, 'draft' | 'onTell' | 'short'>;

/** A rounded choice. `tick` marks the kind that takes several answers. */
function Chip({ label, detail, on, guess, tick, wide, onPress, testID, flies, art, order }: {
  label: string; detail?: string; on: boolean; guess?: boolean; tick?: boolean; wide?: boolean; onPress: () => void; testID: string;
  flies?: Field; art?: ReactNode; order: number;
}) {
  const look = useLook();
  const { fly } = useFlight();
  const ref = useRef<View | null>(null);
  const solid = on && !guess;
  const deep = wide ? depths.stack : depths.chips;
  return (
    <Bubble order={order} depth={deep[order % deep.length]} swell={wide ? rise.wide : rise.swell} style={wide ? s.wide : s.fits}>
      <View ref={ref} collapsable={false}>
        <Tap testID={testID} accessibilityRole={tick ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }}
          accessibilityLabel={`${label}${detail ? `. ${detail}` : ''}${on && guess ? '. Our guess' : ''}`}
          onPress={() => { onPress(); if (flies) fly(ref, flies); }}
          style={[s.chip, wide && s.chipWide, wide && !detail && s.chipSlim, { backgroundColor: look.easy ? look.cream : look.creamDeep, borderColor: look.easy ? look.edge : color.clear },
            on && guess && { borderColor: look.ink, borderStyle: 'dashed' }, solid && { backgroundColor: color.action, borderColor: color.action }]}>
          {art}
          <View style={wide ? s.flex : s.shrink}>
            <T role="option" tint={solid ? color.white : look.ink}>{label}</T>
            {detail ? <T role="small" tint={solid ? color.white : look.inkSoft}>{detail}</T> : null}
          </View>
          {tick && on ? <Lively way="tick"><Icon name="check" size="notice" color={solid ? color.white : look.ink} /></Lively> : null}
        </Tap>
      </View>
    </Bubble>
  );
}

/** One small thing from ordinary life for each reason. */
const GOAL_ART: Record<Goal, ReactNode> = {
  // A bag of shopping.
  everyday: (
    <>
      <Path d="M22 26 C20 8 44 8 42 26" fill="none" stroke={color.wood} strokeWidth={4.5} strokeLinecap="round" />
      <Path d="M25 23 C22 12 30 6 35 11 C33 17 31 20 31 25 Z" fill={color.leaf} />
      <Circle cx={40} cy={21} r={6.5} fill={color.tomato} />
      <Path d="M11 25 L53 25 L49 55 C49 57 47 58 45 58 L19 58 C17 58 15 57 15 55 Z" fill={color.blue} />
      <Path d="M11 25 L53 25 L52 32 L12 32 Z" fill={color.blueDeep} />
      <Path d="M20 38 L22 52" stroke={color.blueSoft} strokeWidth={3} strokeLinecap="round" opacity={0.55} />
    </>
  ),
  // A favourite armchair.
  joints: (
    <>
      <Path d="M15 32 C13 10 51 10 49 32 L49 46 L15 46 Z" fill={color.tomato} />
      <Path d="M20 30 C20 17 44 17 44 30 L44 38 L20 38 Z" fill={color.tomatoLight} />
      <Path d="M6 34 C6 26 17 26 17 34 L17 42 L47 42 L47 34 C47 26 58 26 58 34 L56 53 L8 53 Z" fill={color.tomatoDeep} />
      <Path d="M14 53 L12 60 M50 53 L52 60" stroke={color.wood} strokeWidth={4.5} strokeLinecap="round" />
    </>
  ),
  // A picnic basket, packed.
  family: (
    <>
      <Path d="M15 30 C15 4 49 4 49 30" fill="none" stroke={color.wood} strokeWidth={4.5} strokeLinecap="round" />
      <Path d="M8 32 L56 32 L51 55 C50.6 57 49 58 47 58 L17 58 C15 58 13.4 57 13 55 Z" fill={color.tomato} />
      <Path d="M11.5 41 L52.5 41 M13.5 50 L50.5 50" stroke={color.tomatoDeep} strokeWidth={3} />
      <Path d="M24 34 L25 57 M40 34 L39 57" stroke={color.tomatoDeep} strokeWidth={3} />
      <Path d="M6 27 L58 27 C60 27 60 35 58 35 L6 35 C4 35 4 27 6 27 Z" fill={color.tomatoDeep} />
      <Path d="M34 26 L56 26 L52 44 L44 38 L38 45 Z" fill={color.blue} />
      <Path d="M40 27 L42 40 M48 27 L48 41" stroke={color.blueSoft} strokeWidth={2.4} opacity={0.75} />
    </>
  ),
  // A dumbbell.
  muscle: (
    <>
      <Rect x={16} y={29} width={32} height={7} rx={3.5} fill={color.wood} />
      <Rect x={10} y={16} width={11} height={33} rx={5} fill={color.blue} />
      <Rect x={43} y={16} width={11} height={33} rx={5} fill={color.blue} />
      <Rect x={3} y={22} width={8} height={21} rx={4} fill={color.blueDeep} />
      <Rect x={53} y={22} width={8} height={21} rx={4} fill={color.blueDeep} />
      <Path d="M14 21 L14 32" stroke={color.blueSoft} strokeWidth={2.6} strokeLinecap="round" opacity={0.7} />
    </>
  ),
  // The sun coming back up.
  comeback: (
    <>
      <Path d="M32 6 L32 13 M12 15 L17 20 M52 15 L47 20 M4 35 L11 35 M60 35 L53 35" stroke={color.sky[1][2]} strokeWidth={4.5} strokeLinecap="round" />
      <Path d="M16 42 C16 20 48 20 48 42 Z" fill={color.tomato} />
      <Path d="M2 42 C16 36 26 46 38 42 C48 38 56 40 62 43 L62 56 L2 56 Z" fill={color.blue} />
      <Path d="M10 49 C16 46 20 51 26 49 M36 51 C42 48 48 52 54 49" stroke={color.blueSoft} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.7} />
    </>
  ),
};

const GOAL_WAY: Record<Goal, keyof typeof entries> = { everyday: 'bag', joints: 'chair', family: 'bag', muscle: 'bell', comeback: 'dawn' };

/** Two wide choices, then three tall ones. On the first screen a tap here is also the way in. */
export function Goals({ draft, onTell, after, short }: Pad & { after?: (goal: Goal) => void }) {
  const look = useLook();
  const { fly } = useFlight();
  const refs = useRef<Partial<Record<Goal, View | null>>>({});
  return (
    <View style={s.tiles} accessibilityRole="radiogroup">
      {GOALS.map((g, i) => {
        const wide = i < 2 || look.large;
        const art = short ? (wide && !look.large ? space.s32 : space.s32 + space.s4) : wide ? (look.size > 1.1 && !look.large ? space.s40 : space.s48) : layout.goalArt;
        const on = !!draft.told.goal && draft.answers.goal === g.id;
        return (
          <Bubble key={g.id} order={i} depth={depths.tiles[i]} style={wide ? [s.goalWide, look.large && s.goalFull] : s.goalTall}>
          <View ref={(node) => { refs.current[g.id] = node; }} collapsable={false} style={s.grow}>
            <Tap testID={`minute-goal-${g.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={g.label}
              onPress={() => { onTell('goal', g.id); fly({ current: refs.current[g.id] ?? null }, 'goal'); after?.(g.id); }}
              style={[s.goal, wide && s.goalRow, (short || look.size > 1.1) && wide && !look.large && s.goalNear, short && s.goalSlim, { backgroundColor: look.easy ? look.cream : look.creamDeep, borderColor: on ? color.action : look.easy ? look.edge : color.clear }, on && s.goalOn]}>
              <Lively way={GOAL_WAY[g.id]} order={i} picked={on} style={s.keep}><Svg width={art} height={art} viewBox="0 0 64 64">{GOAL_ART[g.id]}</Svg></Lively>
              <T role="option" center={!wide} style={s.shrink}>{g.label}</T>
            </Tap>
          </View>
          </Bubble>
        );
      })}
    </View>
  );
}

/** How high the flame under the kettle is turned: low, medium, full. */
const HEAT: Record<Experience, { flames: readonly (readonly [x: number, size: number])[]; wide: `${number}%` }> = {
  new: { flames: [[32, 0.72]], wide: '80%' },
  returning: { flames: [[21, 0.72], [42, 0.98]], wide: '90%' },
  regular: { flames: [[14, 0.78], [51, 0.78], [32, 1.3]], wide: '100%' },
};

/** The ring stays put; only the fire on it moves. */
function Flames({ of, order, picked, small }: { of: Experience; order: number; picked: boolean; small?: boolean }) {
  const size = small ? fit.flameShort : layout.flame;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" style={StyleSheet.absoluteFill}><Path d="M8 59 L56 59" stroke={picked ? color.blueSoft : color.blueDeep} strokeWidth={5} strokeLinecap="round" /></Svg>
      <Lively way="flame" order={order} picked={picked}>
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {HEAT[of].flames.map(([x, tall]) => (
            <G key={x} transform={`translate(${x} 56) scale(${tall})`}>
              <Path d="M0 0 C-15 0 -16 -14 -9 -22 C-8 -17 -5 -16 -4 -18 C-6 -27 -1 -34 4 -38 C4 -29 15 -23 14 -11 C13 -3 7 0 0 0 Z" fill={color.tomato} />
              <Path d="M1 0 C-8 0 -8 -9 -2 -14 C-1 -11 1 -11 2 -13 C2 -17 3 -19 4 -20 C5 -15 9 -12 8 -6 C7 -2 5 0 1 0 Z" fill={color.sky[1][2]} />
            </G>
          ))}
        </Svg>
      </Lively>
    </View>
  );
}

/** Each choice is a little wider, and burns a little higher, than the one above it. */
function Experiences({ draft, onTell, short }: Pad) {
  const look = useLook();
  return (
    <View style={s.stack} accessibilityRole="radiogroup">
      {EXPERIENCES.map((e, i) => {
        const on = draft.answers.experience === e.id, guess = !draft.told.experience;
        return (
          <View key={e.id} style={look.large ? undefined : { width: HEAT[e.id].wide }}>
            <Chip wide order={i} testID={`minute-experience-${e.id}`} label={e.label} detail={short ? undefined : e.detail} on={on} guess={guess} flies="experience"
              art={<Flames of={e.id} order={i} picked={on && !guess} small={short} />} onPress={() => onTell('experience', e.id)} />
          </View>
        );
      })}
    </View>
  );
}

/** What the choice above it means, in one line. */
function Under({ when, children }: { when: number; children: string }) {
  return <Bubble order={2} depth={depths.under} swell={rise.block}><Pop when={when}><T role="body" soft center>{children}</T></Pop></Bubble>;
}

/** Clock faces: the slice is the part of an hour it takes. */
function MinutesDial({ draft, onTell }: Pad) {
  const shape = buildPlan(draft.answers);
  const sets = Math.max(...shape.moves.map((m) => m.sets.length), 1);
  return (
    <View style={s.stackLoose}>
      <View style={s.spread} accessibilityRole="radiogroup">
        {MINUTES.map((m, i) => <Clock key={m.id} order={i} minutes={m.id} on={draft.answers.minutes === m.id} guess={!draft.told.minutes} onPress={() => onTell('minutes', m.id)} />)}
      </View>
      <Under when={draft.answers.minutes}>{`${shape.moves.length} moves, ${sets === 1 ? 'one easy set' : `${sets} sets`} each`}</Under>
    </View>
  );
}

const WEST = 'M36 7 A29 29 0 0 0 36 65 Z', EAST = 'M36 7 A29 29 0 0 1 36 65 Z';
const Dial = ({ children }: { children: ReactNode }) => <Svg width="100%" height="100%" viewBox={`0 0 ${clock.face} ${clock.face}`}>{children}</Svg>;

/**
 * The slice sweeps open behind its hand. It is two half discs turning inside two half windows, so a frame only turns
 * views: the first window shows up to half an hour, the second whatever goes past it.
 */
function Clock({ minutes, on, guess, onPress, order }: { minutes: Minutes; on: boolean; guess: boolean; onPress: () => void; order: number }) {
  const look = useLook();
  const { fly } = useFlight();
  const ref = useRef<View | null>(null);
  const at = useArrival(order, null, clock.lateMs, clock.ms);
  const end = minutes * 6;
  const sweep = useDerivedValue(() => {
    const t = Math.max(0, at.value);
    return t >= 1 ? end : end * (1 - (1 - t) * (1 - t) * (1 - t));
  });
  const hand = useAnimatedStyle(() => ({ transform: [{ rotate: `${sweep.value}deg` }] }));
  const first = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.min(sweep.value, 180)}deg` }] }));
  const second = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.max(sweep.value - 180, 0)}deg` }] }));
  const past = useAnimatedStyle(() => ({ opacity: sweep.value > 181 ? 1 : 0 }));
  const fill = on ? color.tomato : color.sky[1][1];
  return (
    <Bubble order={order} depth={depths.row[order]} style={look.large ? s.cellLarge : s.cell}>
      <View ref={ref} collapsable={false}>
        <Tap testID={`minute-minutes-${minutes}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${minutes} minutes${on && guess ? '. Our guess' : ''}`}
          onPress={() => { onPress(); fly(ref, 'minutes'); }} style={[s.clock, look.large && s.clockLarge]}>
          <Lively way="face" picked={on && !guess} style={[s.face, look.large && s.faceLarge]}>
            <Dial>
              <Circle cx={36} cy={36} r={34} fill={on && !guess ? color.action : look.creamDeep} stroke={look.easy || (on && guess) ? look.ink : color.clear} strokeWidth={2}
                strokeDasharray={on && guess ? [6, 5] : undefined} />
              <Circle cx={36} cy={36} r={29} fill={look.cream} />
            </Dial>
            <View style={halves.east}><Reanimated.View style={[halves.eastDisc, first]}><Dial><Path d={WEST} fill={fill} /></Dial></Reanimated.View></View>
            {end > 180 ? (
              <Reanimated.View style={[StyleSheet.absoluteFill, past]}>
                <View style={[halves.seam, { backgroundColor: fill }]} />
                <View style={halves.west}><Reanimated.View style={[halves.westDisc, second]}><Dial><Path d={EAST} fill={fill} /></Dial></Reanimated.View></View>
              </Reanimated.View>
            ) : null}
            <Reanimated.View style={[StyleSheet.absoluteFill, hand]}>
              <Dial><Path d={`M36 36 L36 ${36 - clock.hand}`} stroke={look.ink} strokeWidth={clock.handWide} strokeLinecap="round" /><Circle cx={36} cy={36} r={clock.dot / 2} fill={look.ink} /></Dial>
            </Reanimated.View>
          </Lively>
          <View style={[s.clockText, look.size >= fit.stackUnit && s.clockStack]}>
            <T role="question" tint={look.ink}>{String(minutes)}</T>
            <T role="small" soft>min</T>
          </View>
        </Tap>
      </View>
    </Bubble>
  );
}

/** One mug for each day: tap the third and three fill up, left to right. */
function Mugs({ draft, onTell }: Pad) {
  const look = useLook();
  const { fly } = useFlight();
  const refs = useRef<Partial<Record<Days, View | null>>>({});
  const count = draft.answers.days;
  const before = useRef(0);
  const was = before.current;
  useEffect(() => { before.current = count; }, [count]);
  const line: Record<Days, string> = {
    1: 'One good one. That’s a start.', 2: 'With two or three days off between.', 3: 'With a day off in between.', 4: 'Every other day, more or less.', 5: 'A full week, so some days will be back to back.',
  };
  return (
    <View style={s.stackLoose}>
      <View style={s.spread} accessibilityRole="radiogroup">
        {DAYS.map((d, i) => {
          const full = d.id <= count;
          return (
            <Bubble key={d.id} order={i} depth={depths.row[i]} style={s.cell}>
              <View ref={(node) => { refs.current[d.id] = node; }} collapsable={false}>
                <Tap testID={`minute-days-${d.id}`} accessibilityRole="radio" accessibilityState={{ checked: d.id === count }}
                  accessibilityLabel={`${d.word} a week${d.id === count && !draft.told.days ? '. Our guess' : ''}`} style={s.clock}
                  onPress={() => { onTell('days', d.id); fly({ current: refs.current[d.id] ?? null }, 'days'); }}>
                  <DayMug full={full} turn={full ? Math.max(0, i - was) : Math.max(0, was - 1 - i)} chosen={d.id === count && !!draft.told.days} />
                  <T role="option" tint={look.ink}>{d.label}</T>
                </Tap>
              </View>
            </Bubble>
          );
        })}
      </View>
      <Under when={count}>{line[count]}</Under>
    </View>
  );
}

const MUG_BODY = 'M8 14 L45 14 C45 34 43 46 38 50 C32 53 21 53 15 50 C10 46 8 34 8 14 Z';
const MUG_EAR = 'M42 20 C54 18 56 40 41 40';
/**
 * Tea rises in the mug from the bottom: a full mug behind a window that slides up while the picture stays put. `turn` is
 * its place in the line, so mugs fill one after another and empty the other way.
 */
function DayMug({ full, turn, chosen }: { full: boolean; turn: number; chosen: boolean }) {
  const look = useLook();
  const { still } = look;
  const tea = useSharedValue(still && full ? 1 : 0);
  const grown = useSharedValue(0);
  const place = useRef(turn);
  place.current = turn;
  const met = useRef(false);
  useEffect(() => {
    if (still) { tea.value = full ? 1 : 0; return undefined; }
    const wait = (met.current ? 0 : mug.lateMs) + place.current * mug.apartMs;
    met.current = true;
    tea.value = withDelay(wait, withTiming(full ? 1 : 0, { duration: full ? mug.fillMs : mug.drainMs, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    if (full) grown.value = withDelay(wait + mug.fillMs / 2, swellOnce(), ReduceMotion.Never);
    return () => cancelAnimation(tea);
  }, [full, still, tea, grown]);
  useEffect(() => { if (chosen && !still) grown.value = swellOnce(); }, [chosen, still, grown]);
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 1 + Math.max(0, grown.value) * rise.landed }] }));
  const window = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - Math.max(0, tea.value)) * mug.box }] }));
  const inside = useAnimatedStyle(() => ({ transform: [{ translateY: (Math.max(0, tea.value) - 1) * mug.box }] }));
  const box = `0 0 ${mug.box} ${mug.box}`;
  return (
    <Reanimated.View style={[s.mug, swell]}>
      <Svg width="100%" height="100%" viewBox={box}>
        <Path d={MUG_EAR} fill="none" stroke={look.edge} strokeWidth={5} strokeLinecap="round" />
        <Path d={MUG_BODY} fill={look.creamDeep} stroke={look.edge} strokeWidth={1.5} />
        <Ellipse cx={26.5} cy={14} rx={18.5} ry={5} fill={color.white} stroke={look.edge} strokeWidth={1.5} />
      </Svg>
      <Reanimated.View style={[StyleSheet.absoluteFill, s.crop, window]}>
        <Reanimated.View style={[StyleSheet.absoluteFill, inside]}>
          <Svg width="100%" height="100%" viewBox={box}>
            <Path d={MUG_EAR} fill="none" stroke={color.blueDeep} strokeWidth={5} strokeLinecap="round" />
            <Path d={MUG_BODY} fill={color.blue} stroke={color.blue} strokeWidth={1.5} />
            <Ellipse cx={26.5} cy={14} rx={19} ry={5.5} fill={color.white} />
            <Ellipse cx={26.5} cy={14.6} rx={15.4} ry={3.4} fill={color.tea} />
            <Path d="M14 24 C14 32 15 39 18 44" fill="none" stroke={color.blueSoft} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
          </Svg>
        </Reanimated.View>
      </Reanimated.View>
    </Reanimated.View>
  );
}
const swellOnce = () => withSequence(withTiming(1, { duration: mug.swellMs, reduceMotion: ReduceMotion.Never }), withSpring(0, { ...motion.bubble, reduceMotion: ReduceMotion.Never }));

const PLACE_ART: Record<Place, ReactNode> = {
  home: (
    <>
      <Rect x={43} y={8} width={7} height={16} rx={1.5} fill={color.wood} />
      <Path d="M10 28 L32 11 L54 28 L54 52 L10 52 Z" fill={color.tomato} />
      <Path d="M3 31 L32 7 L61 31 L56.5 35.5 L32 15.5 L7.5 35.5 Z" fill={color.tomatoDeep} />
      <Rect x={16} y={34} width={13} height={10} rx={1.5} fill={color.sky[0][0]} />
      <Path d="M22.5 34 L22.5 44" stroke={color.tomatoDeep} strokeWidth={2} />
      <Rect x={37} y={34} width={10} height={18} rx={1.5} fill={color.blueDeep} />
      <Circle cx={44} cy={44} r={1.3} fill={color.sky[1][1]} />
    </>
  ),
  gym: (
    <>
      <Rect x={12} y={29} width={40} height={6} rx={3} fill={color.wood} />
      <Rect x={14} y={16} width={9} height={32} rx={4.5} fill={color.blue} />
      <Rect x={41} y={16} width={9} height={32} rx={4.5} fill={color.blue} />
      <Rect x={6} y={22} width={7} height={20} rx={3.5} fill={color.blueDeep} />
      <Rect x={51} y={22} width={7} height={20} rx={3.5} fill={color.blueDeep} />
    </>
  ),
  out: (
    <>
      <Circle cx={45} cy={17} r={9} fill={color.sky[1][1]} />
      <Path d="M2 52 C10 30 24 30 34 52 Z" fill={color.hillNear} />
      <Rect x={27} y={34} width={5} height={18} rx={2.5} fill={color.wood} />
      <Path d="M29 8 C40 14 42 34 29 40 C17 34 18 14 29 8 Z" fill={color.leaf} />
      <Path d="M24 52 C34 40 52 42 62 52 Z" fill={color.hillFar} />
    </>
  ),
};

const PLACE_WAY: Record<Place, keyof typeof entries> = { home: 'house', gym: 'bell', out: 'tree' };

function Places({ draft, onTell, short }: Pad) {
  const look = useLook();
  const { fly } = useFlight();
  const refs = useRef<Partial<Record<Place, View | null>>>({});
  const art = short || look.large ? layout.placeShort : layout.placeArt;
  return (
    <View style={s.tiles} accessibilityRole="radiogroup">
      {PLACES.map((p, i) => {
        const on = draft.answers.place === p.id, guess = !draft.told.place;
        return (
          <Bubble key={p.id} order={i} depth={look.large ? depths.stack[i] : depths.row[i]} style={look.large ? s.goalFull : [s.tileWrap, short && s.tileWrapShort]}>
          <View ref={(node) => { refs.current[p.id] = node; }} collapsable={false} style={s.grow}>
            <Tap testID={`minute-place-${p.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${p.label}${on && guess ? '. Our guess' : ''}`}
              onPress={() => { onTell('place', p.id); fly({ current: refs.current[p.id] ?? null }, 'place'); }}
              style={[look.large ? [s.goal, s.goalRow] : [s.tile, short && s.tileShort], { backgroundColor: look.creamDeep, borderColor: look.easy ? look.edge : color.clear },
                on && { borderColor: guess ? look.ink : color.action, borderStyle: guess ? 'dashed' : 'solid', backgroundColor: guess ? look.creamDeep : color.amberSoft }]}>
              <Lively way={PLACE_WAY[p.id]} order={i} picked={on && !guess}><Svg width={art} height={art * 0.875} viewBox="0 0 64 56">{PLACE_ART[p.id]}</Svg></Lively>
              <T role="option" center={!look.large} style={s.shrink}>{p.label}</T>
            </Tap>
          </View>
          </Bubble>
        );
      })}
    </View>
  );
}

function KitPad({ draft, onTell }: Pad) {
  const { kit } = draft.answers;
  const guess = !draft.told.kit;
  return (
    <View style={s.stackLoose}>
      <View style={s.wrap}>
        {KIT.map((k, i) => (
          <Chip key={k.id} order={i} tick testID={`minute-kit-${k.id}`} label={k.label} on={kit.includes(k.id)} guess={guess}
            // A first tap on something we guessed means "yes, I have that", so it is kept. After that, taps switch it.
            onPress={() => onTell('kit', guess && kit.includes(k.id) ? kit : toggleKit(kit, k.id))} />
        ))}
        <Chip order={KIT.length} tick testID="minute-kit-none" label="No equipment" on={!kit.length} guess={guess} onPress={() => onTell('kit', [])} />
      </View>
    </View>
  );
}

function EasePad({ draft, onTell }: Pad) {
  const { ease } = draft.answers;
  return (
    <View style={s.wrap}>
      {AREAS.map((a, i) => (
        <Chip key={a.id} order={i} tick testID={`minute-ease-${a.id}`} label={a.label} on={!!ease?.includes(a.id)} onPress={() => onTell('ease', toggleArea(ease, a.id))} />
      ))}
      <Chip order={AREAS.length} tick testID="minute-ease-none" label="Nothing right now" on={!!ease && !ease.length} onPress={() => onTell('ease', [])} />
    </View>
  );
}

const CHECKS: readonly { id: Worsening; label: string }[] = [
  { id: 'no', label: 'No, it’s been like this a while' }, { id: 'yes', label: 'Yes' }, { id: 'unsure', label: 'Not sure' },
];
/** Follows any body area straight away, wherever it was picked. */
export function CheckPad({ draft, onWorsening, onExplain }: PadProps) {
  return (
    <View style={s.check} testID="minute-check" accessibilityLiveRegion="polite">
      <View style={s.head}>
        <T role="question" accessibilityRole="header" style={s.headText}>Is any of it new, severe or getting worse?</T>
        <HelpDot topic={WHY.check} onOpen={onExplain} />
      </View>
      <View style={s.wrap} accessibilityRole="radiogroup">
        {CHECKS.map((c, i) => (
          <Chip key={c.id} order={i} testID={`minute-check-${c.id}`} label={c.label} on={draft.answers.worsening === c.id} onPress={() => onWorsening(c.id)} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  grow: { flexGrow: 1 },
  crop: { overflow: 'hidden' },
  pad: { gap: space.s8 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: target.min },
  headText: { flexShrink: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  stack: { gap: space.s8 },
  stackLoose: { gap: space.s12 },
  wide: { alignSelf: 'stretch' },
  fits: { maxWidth: '100%' },
  chip: { minHeight: layout.option - space.s4, borderRadius: radius.pill, borderWidth: stroke.thin, paddingHorizontal: space.s16, paddingVertical: space.s6, flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  chipWide: { minHeight: layout.optionTall, borderRadius: radius.tile, paddingHorizontal: space.s20 },
  chipSlim: { minHeight: target.min },
  spread: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: fit.gap, rowGap: space.s8 },
  // Shares of the row, not fixed sizes: four clocks or five mugs fit any phone, and each share is the whole target.
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: 0, maxWidth: fit.clockMax },
  cellLarge: { flexGrow: 1, flexBasis: fit.clockLarge },
  clock: { alignItems: 'center', gap: space.s2, minHeight: target.min },
  clockLarge: { flexDirection: 'row', gap: space.s8 },
  face: { width: '100%', maxWidth: layout.disc, aspectRatio: 1 },
  faceLarge: { width: target.comfy, flexShrink: 0 },
  mug: { width: '100%', maxWidth: layout.mug, aspectRatio: 1, transformOrigin: 'bottom' },
  clockText: { flexDirection: 'row', alignItems: 'baseline', gap: space.s4 },
  clockStack: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  tiles: { flexDirection: 'row', gap: space.s10, flexWrap: 'wrap' },
  tileWrap: { flexGrow: 1, flexBasis: layout.tile },
  tile: { minHeight: layout.tileTall, borderRadius: radius.tile, borderWidth: stroke.bold, alignItems: 'center', justifyContent: 'center', gap: space.s8, padding: space.s8 },
  goalWide: { flexGrow: 1, flexBasis: '46%' },
  goalFull: { flexBasis: '100%' },
  goalTall: { flexGrow: 1, flexBasis: '29%' },
  goal: { flexGrow: 1, minHeight: layout.disc + space.s4, borderRadius: radius.tile + space.s4, borderWidth: stroke.bold, alignItems: 'center', justifyContent: 'center', gap: space.s4, paddingHorizontal: space.s8, paddingVertical: space.s8 },
  goalRow: { flexDirection: 'row', justifyContent: 'flex-start', gap: space.s10, paddingHorizontal: space.s12 },
  /** Bigger words in half a row: the picture moves closer so they stay inside. */
  goalNear: { paddingHorizontal: space.s6, gap: space.s6 },
  goalSlim: { minHeight: layout.goalShort, paddingVertical: space.s4, paddingHorizontal: space.s6, gap: space.s6 },
  keep: { flexShrink: 0 },
  goalOn: { backgroundColor: color.amberSoft },
  tileWrapShort: { flexBasis: '29%' },
  tileShort: { minHeight: layout.tileShort, padding: space.s4 },
  check: { gap: space.s8, paddingTop: space.s8 },
});
