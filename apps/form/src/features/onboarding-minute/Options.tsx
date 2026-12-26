// What the tray shows for each word: one tap for a single answer, ticks for the two that take several.
// Every kind of answer has its own shape, so the tray never becomes one long list of the same row.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { clock, depths, entries, fit, halves, mug, rise } from './flowtokens';
import {
  AREAS, buildPlan, movesText, DAYS, EXPERIENCES, GOALS, KIT, MINUTES, needsCheck, PLACES, toggleArea, toggleKit,
  type Answers, type Days, type Draft, type Experience, type Field, type Goal, type Minutes, type Place, type Worsening,
} from './model';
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
  days: 'How many days a week?', place: 'Where will you be?', kit: 'What do you have?', ease: 'Anything to go easy on?',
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
function Chip({ label, detail, on, guess, tick, wide, onPress, testID, art, order }: {
  label: string; detail?: string; on: boolean; guess?: boolean; tick?: boolean; wide?: boolean; onPress: () => void; testID: string;
  art?: ReactNode; order: number;
}) {
  const look = useLook();
  const solid = on && !guess;
  const deep = wide ? depths.stack : depths.chips;
  return (
    <Bubble order={order} depth={deep[order % deep.length]} swell={wide ? rise.wide : rise.swell} style={wide ? s.wide : s.fits}>
      <View>
        <Tap testID={testID} accessibilityRole={tick ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }}
          accessibilityLabel={`${label}${detail ? `. ${detail}` : ''}${on && guess ? '. Our guess' : ''}`}
          onPress={onPress}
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

/** Fine ink lines over one quiet tint, like the small drawings in a well-made handbook. */
const line = { fill: 'none', stroke: color.ink, strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
/** One ordinary thing for each reason. */
const GOAL_ART: Record<Goal, ReactNode> = {
  // A flight of steps with its handrail.
  everyday: (
    <>
      <Path d="M8 56 L8 47 L20 47 L20 38 L32 38 L32 29 L44 29 L44 20 L57 20 L57 56 Z" fill={color.hillFar} />
      <Path {...line} d="M6 56 L58 56 M8 56 L8 47 L20 47 L20 38 L32 38 L32 29 L44 29 L44 20 L57 20" />
      <Path {...line} d="M9 31 L45 5 L56 5 M14 47 L14 27.5 M26 38 L26 18.8 M38 29 L38 10" />
    </>
  ),
  // A bent knee in profile, the joint itself picked out.
  joints: (
    <>
      <Path d="M5 17 C17 13 31 12 41 15 C48 17 50 23 48 29 C45 37 43 45 43 53 L30 53 C30 45 31 38 31 33 C22 34 13 34 5 33 Z" fill={color.skin} opacity={0.5} />
      <Circle cx={39.5} cy={24} r={7} fill={color.tomato} opacity={0.85} />
      <Path {...line} d="M5 17 C17 13 31 12 41 15 C48 17 50 23 48 29 C45 37 43 45 43 53 M30 53 C30 45 31 38 31 33 C22 34 13 34 5 33" />
      <Path {...line} d="M54 13 C58 18 59 25 57 32" />
    </>
  ),
  // Two people side by side, one grown and one small.
  family: (
    <>
      <Path d="M32 56 C32 43 30 37 32 30 C34 24 45 24 47 30 C49 37 48 43 48 56 Z" fill={color.tomato} opacity={0.6} />
      <Path d="M12 56 C12 48 11 44 13 40 C15 36 22 36 24 40 C26 44 25 48 25 56 Z" fill={color.blue} opacity={0.5} />
      <Circle {...line} cx={39.5} cy={14} r={6} />
      <Circle {...line} cx={18.5} cy={27.5} r={4.8} />
      <Path {...line} d="M32 56 C32 43 30 37 32 30 C34 24 45 24 47 30 C49 37 48 43 48 56 M12 56 C12 48 11 44 13 40 C15 36 22 36 24 40 C26 44 25 48 25 56" />
      <Path {...line} d="M32 33 L28 44 L24.5 45 M6 56 L56 56" />
    </>
  ),
  // A hex dumbbell, resting.
  muscle: (
    <>
      <Path d="M6 24 L10 18 L19 18 L23 24 L23 40 L19 46 L10 46 L6 40 Z M41 24 L45 18 L54 18 L58 24 L58 40 L54 46 L45 46 L41 40 Z" fill={color.blue} opacity={0.6} />
      <Path {...line} d="M6 24 L10 18 L19 18 L23 24 L23 40 L19 46 L10 46 L6 40 Z M41 24 L45 18 L54 18 L58 24 L58 40 L54 46 L45 46 L41 40 Z M23 29 L41 29 M23 35 L41 35" />
      <Path {...line} d="M3 52 L61 52" opacity={0.5} />
    </>
  ),
  // The sun clearing the horizon.
  comeback: (
    <>
      <Path d="M15 41 C15 18 49 18 49 41 Z" fill={color.sky[2][2]} />
      <Path {...line} d="M15 41 C15 18 49 18 49 41 M4 41 L60 41 M13 48 L51 48 M22 55 L42 55" />
    </>
  ),
};

const GOAL_WAY: Record<Goal, keyof typeof entries> = { everyday: 'grow', joints: 'grow', family: 'grow', muscle: 'grow', comeback: 'dawn' };

/** Two wide choices, then three tall ones. On the first screen a tap here is also the way in. */
export function Goals({ draft, onTell, after, short }: Pad & { after?: (goal: Goal) => void }) {
  const look = useLook();
  return (
    <View style={s.tiles} accessibilityRole="radiogroup">
      {GOALS.map((g, i) => {
        const wide = i < 2 || look.large;
        const art = short ? (wide && !look.large ? space.s32 : space.s32 + space.s4) : wide ? (look.size > 1.1 && !look.large ? space.s40 : space.s48) : layout.goalArt;
        const on = !!draft.told.goal && draft.answers.goal === g.id;
        return (
          <Bubble key={g.id} order={i} depth={depths.tiles[i]} style={wide ? [s.goalWide, look.large && s.goalFull] : s.goalTall}>
          <View style={s.grow}>
            <Tap testID={`minute-goal-${g.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={g.label}
              onPress={() => { onTell('goal', g.id); after?.(g.id); }}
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
  regular: { flames: [[14, 0.78], [50, 0.78], [32, 1.3]], wide: '100%' },
};

/** One plain gas flame, standing on the origin. */
const FLAME = 'M0 0 C-7 0 -9 -8 -5 -16 C-2 -22 0 -27 0 -34 C5 -27 9 -18 8 -10 C7 -3 5 0 0 0 Z';
/** The ring stays put; only the fire on it moves. */
function Flames({ of, order, picked, small }: { of: Experience; order: number; picked: boolean; small?: boolean }) {
  const size = small ? fit.flameShort : layout.flame;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" style={StyleSheet.absoluteFill}><Path d="M8 59 L56 59" stroke={picked ? color.white : color.ink} strokeWidth={2.4} strokeLinecap="round" /></Svg>
      <Lively way="flame" order={order} picked={picked}>
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {HEAT[of].flames.map(([x, tall]) => (
            <G key={x} transform={`translate(${x} 56) scale(${tall})`}>
              <Path d={FLAME} fill={picked ? color.sky[1][1] : color.tomato} opacity={picked ? 1 : 0.5} />
              <Path {...line} d={FLAME} stroke={picked ? color.white : color.ink} strokeWidth={line.strokeWidth / tall} />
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
            <Chip wide order={i} testID={`minute-experience-${e.id}`} label={e.label} detail={short ? undefined : e.detail} on={on} guess={guess}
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
      <Under when={draft.answers.minutes}>{`${movesText(shape.moves.length)}, ${sets === 1 ? 'one easy set' : `${sets} sets`} each`}</Under>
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
      <View>
        <Tap testID={`minute-minutes-${minutes}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${minutes} minutes${on && guess ? '. Our guess' : ''}`}
          onPress={onPress} style={[s.clock, look.large && s.clockLarge]}>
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
  const count = draft.answers.days;
  const before = useRef(0);
  const was = before.current;
  useEffect(() => { before.current = count; }, [count]);
  const line: Record<Days, string> = {
    1: 'One steady session is a good start.', 2: 'With two or three days off between.', 3: 'With a day off in between.', 4: 'Every other day, more or less.', 5: 'A full week, so some days will be back to back.',
  };
  return (
    <View style={s.stackLoose}>
      <View style={s.spread} accessibilityRole="radiogroup">
        {DAYS.map((d, i) => {
          const full = d.id <= count;
          return (
            <Bubble key={d.id} order={i} depth={depths.row[i]} style={s.cell}>
              <View>
                <Tap testID={`minute-days-${d.id}`} accessibilityRole="radio" accessibilityState={{ checked: d.id === count }}
                  accessibilityLabel={`${d.word} a week${d.id === count && !draft.told.days ? '. Our guess' : ''}`} style={s.clock}
                  onPress={() => { onTell('days', d.id); }}>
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

const MUG_BODY = 'M9 14 L44 14 C44 27 43 38 40.5 45 C39.5 48 37 49 34 49 L19 49 C16 49 13.5 48 12.5 45 C10 38 9 27 9 14 Z';
const MUG_EAR = 'M43.6 20 C54 18.5 54 38 41.8 38 M43.2 24.5 C48.5 24 48.5 33.6 42.4 33.8';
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
        <Path {...line} d={MUG_EAR} stroke={look.inkSoft} />
        <Path {...line} d={MUG_BODY} stroke={look.inkSoft} fill={look.cream} />
        <Ellipse cx={26.5} cy={14} rx={17.5} ry={4} fill={look.cream} stroke={look.inkSoft} strokeWidth={line.strokeWidth} />
      </Svg>
      <Reanimated.View style={[StyleSheet.absoluteFill, s.crop, window]}>
        <Reanimated.View style={[StyleSheet.absoluteFill, inside]}>
          <Svg width="100%" height="100%" viewBox={box}>
            <Path {...line} d={MUG_EAR} />
            <Path {...line} d={MUG_BODY} fill={color.hillFar} />
            <Ellipse cx={26.5} cy={14} rx={17.5} ry={4} fill={color.tea} stroke={color.ink} strokeWidth={line.strokeWidth} />
          </Svg>
        </Reanimated.View>
      </Reanimated.View>
    </Reanimated.View>
  );
}
const swellOnce = () => withSequence(withTiming(1, { duration: mug.swellMs, reduceMotion: ReduceMotion.Never }), withSpring(0, { ...motion.bubble, reduceMotion: ReduceMotion.Never }));

const PLACE_ART: Record<Place, ReactNode> = {
  // A window with the light coming in, and a chair.
  home: (
    <>
      <Path d="M8 6 L34 6 L34 36 L8 36 Z" fill={color.sky[1][2]} opacity={0.75} />
      <Path {...line} d="M8 6 L34 6 L34 36 L8 36 Z M21 6 L21 36 M8 20 L34 20 M5 36 L37 36 M3 52 L61 52" />
      <Path d="M43 34 L57 34 L57 38 L43 38 Z" fill={color.tomato} opacity={0.6} />
      <Path {...line} d="M57 14 L57 52 M43 34 L57 34 M43 38 L57 38 M43 34 L43 52 M53 14 L57 14 M53 14 L53 34 M53 20 L57 20 M53 26 L57 26" />
    </>
  ),
  // A rack of weights.
  gym: (
    <>
      <Path d="M12 9 L22 9 L22 20 L12 20 Z M27 9 L37 9 L37 20 L27 20 Z M42 9 L52 9 L52 20 L42 20 Z M12 29 L22 29 L22 42 L12 42 Z M27 29 L37 29 L37 42 L27 42 Z M42 29 L52 29 L52 42 L42 42 Z" fill={color.blue} opacity={0.55} />
      <Path {...line} d="M12 9 L22 9 L22 20 L12 20 Z M27 9 L37 9 L37 20 L27 20 Z M42 9 L52 9 L52 20 L42 20 Z M12 29 L22 29 L22 42 L12 42 Z M27 29 L37 29 L37 42 L27 42 Z M42 29 L52 29 L52 42 L42 42 Z" />
      <Path {...line} d="M6 21 L58 21 M6 43 L58 43 M6 5 L6 52 M58 5 L58 52 M3 52 L61 52" />
    </>
  ),
  // A path over a hill, with one tree.
  out: (
    <>
      <Path d="M3 40 C14 28 26 26 38 34 C46 39 54 40 61 37 L61 52 L3 52 Z" fill={color.hillFar} />
      <Path d="M45 7 C52 9 54 18 51 25 C49 28 43 28 41 25 C37 18 39 9 45 7 Z" fill={color.hillNear} opacity={0.8} />
      <Path {...line} d="M3 40 C14 28 26 26 38 34 C46 39 54 40 61 37 M46 37 L46 15 M46 24 L50 19 M45 7 C52 9 54 18 51 25 C49 28 43 28 41 25 C37 18 39 9 45 7 Z" />
      <Path {...line} d="M14 52 C20 46 30 46 25 40 C23 37 21 35 23 31" />
    </>
  ),
};

const PLACE_WAY: Record<Place, keyof typeof entries> = { home: 'grow', gym: 'grow', out: 'grow' };

function Places({ draft, onTell, short }: Pad) {
  const look = useLook();
  const art = short || look.large ? layout.placeShort : layout.placeArt;
  return (
    <View style={s.tiles} accessibilityRole="radiogroup">
      {PLACES.map((p, i) => {
        const on = draft.answers.place === p.id, guess = !draft.told.place;
        return (
          <Bubble key={p.id} order={i} depth={look.large ? depths.stack[i] : depths.row[i]} style={look.large ? s.goalFull : [s.tileWrap, short && s.tileWrapShort]}>
          <View style={s.grow}>
            <Tap testID={`minute-place-${p.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${p.label}${on && guess ? '. Our guess' : ''}`}
              onPress={() => { onTell('place', p.id); }}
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
  chip: { minHeight: layout.option - space.s4, borderRadius: radius.tile, borderWidth: stroke.thin, paddingHorizontal: space.s16, paddingVertical: space.s6, flexDirection: 'row', alignItems: 'center', gap: space.s8 },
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
