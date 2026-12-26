// What the tray shows for each word: one tap for a single answer, ticks for the two that take several.
// Every kind of answer has its own shape, so the tray never becomes one long list of the same row.
import { useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Icon } from '../shared/icons';
import {
  AREAS, buildPlan, DAYS, EXPERIENCES, GOALS, KIT, MINUTES, needsCheck, PLACES, toggleArea, toggleKit,
  type Answers, type Days, type Draft, type Experience, type Field, type Goal, type Minutes, type Place, type Worsening,
} from './model';
import { useFlight } from './Sentence';
import { color, layout, radius, space, stroke, target } from './tokens';
import { HelpDot, Pop, T, Tap, useLook, type Explain } from './ui';
import { WHY } from './words';

export type PadProps = {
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
  const check = field === 'ease' && (needsCheck(draft.answers) || draft.answers.worsening !== null);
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
function Chip({ label, detail, on, guess, tick, wide, onPress, testID, flies, art }: {
  label: string; detail?: string; on: boolean; guess?: boolean; tick?: boolean; wide?: boolean; onPress: () => void; testID: string;
  flies?: Field; art?: ReactNode;
}) {
  const look = useLook();
  const { fly } = useFlight();
  const ref = useRef<View | null>(null);
  const solid = on && !guess;
  return (
    <View ref={ref} collapsable={false} style={wide ? s.wide : s.fits}>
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
        {tick && on ? <Icon name="check" size="notice" color={solid ? color.white : look.ink} /> : null}
      </Tap>
    </View>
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
  // A ball mid-bounce.
  family: (
    <>
      <Ellipse cx={33} cy={57} rx={16} ry={3} fill={color.creamEdge} />
      <Circle cx={33} cy={30} r={21} fill={color.white} />
      <Path d="M33 9 C46 16 46 44 33 51 C20 44 20 16 33 9 Z" fill={color.tomato} />
      <Path d="M33 9 C47 9 54 20 54 30 C54 41 46 51 33 51 C46 44 46 16 33 9 Z" fill={color.blue} />
      <Path d="M20 17 C24 13 28 12 30 12" stroke={color.creamEdge} strokeWidth={3} strokeLinecap="round" fill="none" />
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

/** Two wide choices, then three tall ones. On the first screen a tap here is also the way in. */
export function Goals({ draft, onTell, after, short }: Pad & { after?: (goal: Goal) => void }) {
  const look = useLook();
  const { fly } = useFlight();
  const refs = useRef<Partial<Record<Goal, View | null>>>({});
  return (
    <View style={s.tiles} accessibilityRole="radiogroup">
      {GOALS.map((g, i) => {
        const wide = i < 2 || look.large;
        const art = short ? space.s32 + space.s4 : wide ? space.s48 : layout.goalArt;
        const on = !!draft.told.goal && draft.answers.goal === g.id;
        return (
          <View key={g.id} ref={(node) => { refs.current[g.id] = node; }} collapsable={false} style={wide ? [s.goalWide, look.large && s.goalFull] : s.goalTall}>
            <Tap testID={`minute-goal-${g.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={g.label}
              onPress={() => { onTell('goal', g.id); fly({ current: refs.current[g.id] ?? null }, 'goal'); after?.(g.id); }}
              style={[s.goal, wide && s.goalRow, short && s.goalSlim, { backgroundColor: look.easy ? look.cream : look.creamDeep, borderColor: on ? color.action : look.easy ? look.edge : color.clear }, on && s.goalOn]}>
              <View style={s.keep}><Svg width={art} height={art} viewBox="0 0 64 64">{GOAL_ART[g.id]}</Svg></View>
              <T role="option" center={!wide} style={s.shrink}>{g.label}</T>
            </Tap>
          </View>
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

function Flames({ of }: { of: Experience }) {
  return (
    <Svg width={layout.flame} height={layout.flame} viewBox="0 0 64 64">
      {HEAT[of].flames.map(([x, size]) => (
        <G key={x} transform={`translate(${x} 56) scale(${size})`}>
          <Path d="M0 0 C-15 0 -16 -14 -9 -22 C-8 -17 -5 -16 -4 -18 C-6 -27 -1 -34 4 -38 C4 -29 15 -23 14 -11 C13 -3 7 0 0 0 Z" fill={color.tomato} />
          <Path d="M1 0 C-8 0 -8 -9 -2 -14 C-1 -11 1 -11 2 -13 C2 -17 3 -19 4 -20 C5 -15 9 -12 8 -6 C7 -2 5 0 1 0 Z" fill={color.sky[1][2]} />
        </G>
      ))}
      <Path d="M8 59 L56 59" stroke={color.blueDeep} strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
}

/** Each choice is a little wider, and burns a little higher, than the one above it. */
function Experiences({ draft, onTell, short }: Pad) {
  const look = useLook();
  return (
    <View style={s.stack} accessibilityRole="radiogroup">
      {EXPERIENCES.map((e) => (
        <View key={e.id} style={look.large ? undefined : { width: HEAT[e.id].wide }}>
          <Chip wide testID={`minute-experience-${e.id}`} label={e.label} detail={short ? undefined : e.detail} on={draft.answers.experience === e.id} art={<Flames of={e.id} />}
            guess={!draft.told.experience} flies="experience" onPress={() => onTell('experience', e.id)} />
        </View>
      ))}
    </View>
  );
}

/** Clock faces: the slice is the part of an hour it takes. */
function MinutesDial({ draft, onTell }: Pad) {
  const shape = buildPlan(draft.answers);
  const sets = Math.max(...shape.moves.map((m) => m.sets.length), 1);
  return (
    <View style={s.stackLoose}>
      <View style={s.spread} accessibilityRole="radiogroup">
        {MINUTES.map((m) => <Clock key={m.id} minutes={m.id} on={draft.answers.minutes === m.id} guess={!draft.told.minutes} onPress={() => onTell('minutes', m.id)} />)}
      </View>
      <Pop when={draft.answers.minutes}>
        <T role="body" soft center>{`${shape.moves.length} moves, ${sets === 1 ? 'one easy set' : `${sets} sets`} each`}</T>
      </Pop>
    </View>
  );
}

function Clock({ minutes, on, guess, onPress }: { minutes: Minutes; on: boolean; guess: boolean; onPress: () => void }) {
  const look = useLook();
  const { fly } = useFlight();
  const ref = useRef<View | null>(null);
  const angle = (minutes / 60) * Math.PI * 2;
  const x = 36 + 29 * Math.sin(angle), y = 36 - 29 * Math.cos(angle);
  const slice = `M36 36 L36 7 A29 29 0 ${minutes > 30 ? 1 : 0} 1 ${x} ${y} Z`;
  return (
    <View ref={ref} collapsable={false} style={s.quarter}>
      <Tap testID={`minute-minutes-${minutes}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${minutes} minutes${on && guess ? '. Our guess' : ''}`}
        onPress={() => { onPress(); fly(ref, 'minutes'); }} style={s.clock}>
        <Svg width={layout.disc} height={layout.disc} viewBox="0 0 72 72">
          <Circle cx={36} cy={36} r={34} fill={on ? color.action : look.creamDeep} stroke={look.easy || (on && guess) ? look.ink : color.clear} strokeWidth={2}
            strokeDasharray={on && guess ? [6, 5] : undefined} />
          <Circle cx={36} cy={36} r={29} fill={look.cream} />
          <Path d={slice} fill={on ? color.tomato : color.sky[1][1]} />
          <Circle cx={36} cy={36} r={3.4} fill={look.ink} />
        </Svg>
        <View style={s.clockText}>
          <T role="question" tint={look.ink}>{String(minutes)}</T>
          <T role="small" soft>min</T>
        </View>
      </Tap>
    </View>
  );
}

/** One mug for each day: tap the third and three fill up. */
function Mugs({ draft, onTell }: Pad) {
  const look = useLook();
  const { fly } = useFlight();
  const refs = useRef<Partial<Record<Days, View | null>>>({});
  const count = draft.answers.days;
  const line: Record<Days, string> = {
    1: 'One good one. That’s a start.', 2: 'With two or three days off between.', 3: 'With a day off in between.', 4: 'Every other day, more or less.', 5: 'A full week. Two will be back to back.',
  };
  return (
    <View style={s.stackLoose}>
      <View style={s.spread} accessibilityRole="radiogroup">
        {DAYS.map((d) => {
          const full = d.id <= count;
          return (
            <View key={d.id} ref={(node) => { refs.current[d.id] = node; }} collapsable={false} style={s.quarter}>
              <Tap testID={`minute-days-${d.id}`} accessibilityRole="radio" accessibilityState={{ checked: d.id === count }}
                accessibilityLabel={`${d.word} a week${d.id === count && !draft.told.days ? '. Our guess' : ''}`} style={s.clock}
                onPress={() => { onTell('days', d.id); fly({ current: refs.current[d.id] ?? null }, 'days'); }}>
                <Pop when={full} amount={0.2}>
                  <Svg width={layout.mug} height={layout.mug} viewBox="0 0 58 58">
                    <Path d="M42 20 C54 18 56 40 41 40" fill="none" stroke={full ? color.blueDeep : look.edge} strokeWidth={5} strokeLinecap="round" />
                    <Path d="M8 14 L45 14 C45 34 43 46 38 50 C32 53 21 53 15 50 C10 46 8 34 8 14 Z" fill={full ? color.blue : look.creamDeep} stroke={full ? color.clear : look.edge} strokeWidth={1.5} />
                    <Ellipse cx={26.5} cy={14} rx={18.5} ry={5} fill={color.white} stroke={full ? color.clear : look.edge} strokeWidth={1.5} />
                    {full ? <Ellipse cx={26.5} cy={14.6} rx={15.4} ry={3.4} fill={color.tea} /> : null}
                    {full ? <Path d="M14 24 C14 32 15 39 18 44" fill="none" stroke={color.blueSoft} strokeWidth={3} strokeLinecap="round" opacity={0.6} /> : null}
                  </Svg>
                </Pop>
                <T role="option" tint={look.ink}>{d.label}</T>
              </Tap>
            </View>
          );
        })}
      </View>
      <Pop when={count}><T role="body" soft center>{line[count]}</T></Pop>
    </View>
  );
}

const PLACE_ART: Record<Place, ReactNode> = {
  home: (
    <>
      <Path d="M10 30 L32 11 L54 30 L54 52 L10 52 Z" fill={color.tomato} />
      <Path d="M4 32 L32 7 L60 32 L54 36 L32 17 L10 36 Z" fill={color.tomatoDeep} />
      <Rect x={27} y={36} width={12} height={16} rx={5} fill={color.sky[0][0]} />
      <Circle cx={19} cy={38} r={4.4} fill={color.sky[0][0]} />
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

function Places({ draft, onTell, short }: Pad) {
  const look = useLook();
  const { fly } = useFlight();
  const refs = useRef<Partial<Record<Place, View | null>>>({});
  const art = short || look.large ? layout.placeShort : layout.placeArt;
  return (
    <View style={s.tiles} accessibilityRole="radiogroup">
      {PLACES.map((p) => {
        const on = draft.answers.place === p.id, guess = !draft.told.place;
        return (
          <View key={p.id} ref={(node) => { refs.current[p.id] = node; }} collapsable={false} style={look.large ? s.goalFull : [s.tileWrap, short && s.tileWrapShort]}>
            <Tap testID={`minute-place-${p.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${p.label}${on && guess ? '. Our guess' : ''}`}
              onPress={() => { onTell('place', p.id); fly({ current: refs.current[p.id] ?? null }, 'place'); }}
              style={[look.large ? [s.goal, s.goalRow] : [s.tile, short && s.tileShort], { backgroundColor: look.creamDeep, borderColor: look.easy ? look.edge : color.clear },
                on && { borderColor: guess ? look.ink : color.action, borderStyle: guess ? 'dashed' : 'solid', backgroundColor: guess ? look.creamDeep : color.amberSoft }]}>
              <Pop when={on} amount={0.16}><Svg width={art} height={art * 0.875} viewBox="0 0 64 56">{PLACE_ART[p.id]}</Svg></Pop>
              <T role="option" center={!look.large} style={s.shrink}>{p.label}</T>
            </Tap>
          </View>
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
        {KIT.map((k) => (
          <Chip key={k.id} tick testID={`minute-kit-${k.id}`} label={k.label} on={kit.includes(k.id)} guess={guess} onPress={() => onTell('kit', toggleKit(kit, k.id))} />
        ))}
        <Chip tick testID="minute-kit-none" label="Just me" on={!kit.length} guess={guess} onPress={() => onTell('kit', [])} />
      </View>
      {kit.includes('kettlebell') ? <T role="body" soft>A kettlebell! Not the kind that whistles, but we’ll take it.</T> : null}
    </View>
  );
}

function EasePad({ draft, onTell }: Pad) {
  const { ease } = draft.answers;
  return (
    <View style={s.wrap}>
      {AREAS.map((a) => (
        <Chip key={a.id} tick testID={`minute-ease-${a.id}`} label={a.label} on={!!ease?.includes(a.id)} onPress={() => onTell('ease', toggleArea(ease, a.id))} />
      ))}
      <Chip tick testID="minute-ease-none" label="Nothing right now" on={!!ease && !ease.length} onPress={() => onTell('ease', [])} />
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
        {CHECKS.map((c) => (
          <Chip key={c.id} testID={`minute-check-${c.id}`} label={c.label} on={draft.answers.worsening === c.id} onPress={() => onWorsening(c.id)} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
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
  spread: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: space.s8 },
  quarter: { alignItems: 'center' },
  clock: { alignItems: 'center', gap: space.s2, minWidth: target.min },
  clockText: { flexDirection: 'row', alignItems: 'baseline', gap: space.s4 },
  tiles: { flexDirection: 'row', gap: space.s10, flexWrap: 'wrap' },
  tileWrap: { flexGrow: 1, flexBasis: layout.tile },
  tile: { minHeight: layout.tileTall, borderRadius: radius.tile, borderWidth: stroke.bold, alignItems: 'center', justifyContent: 'center', gap: space.s8, padding: space.s8 },
  goalWide: { flexGrow: 1, flexBasis: '46%' },
  goalFull: { flexBasis: '100%' },
  goalTall: { flexGrow: 1, flexBasis: '29%' },
  goal: { flexGrow: 1, minHeight: layout.disc + space.s4, borderRadius: radius.tile + space.s4, borderWidth: stroke.bold, alignItems: 'center', justifyContent: 'center', gap: space.s4, paddingHorizontal: space.s8, paddingVertical: space.s8 },
  goalRow: { flexDirection: 'row', justifyContent: 'flex-start', gap: space.s10, paddingHorizontal: space.s12 },
  goalSlim: { minHeight: layout.goalShort, paddingVertical: space.s4, paddingHorizontal: space.s8, gap: space.s6 },
  keep: { flexShrink: 0 },
  goalOn: { backgroundColor: color.amberSoft },
  tileWrapShort: { flexBasis: '29%' },
  tileShort: { minHeight: layout.tileShort, padding: space.s4 },
  check: { gap: space.s8, paddingTop: space.s8 },
});
