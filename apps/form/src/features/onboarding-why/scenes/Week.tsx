// The week is a terrace of seven town houses, one a day. Tap one and its lamps come on, floor by floor, for
// strength; the others rest, with blinds down and a fire lit. The tab turns the day over into evening.
import { Pressable, StyleSheet, View } from 'react-native';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { Cut, T, useBook, useHeadroom, useSpringTo, useUnit, type BookLook, type SceneDef, type SceneProps } from '../kit';
import { DAY_KEYS, DAY_NAMES, toggleDay, type DayKey, type Update } from '../model';
import { geo, mood, paint as c, sp } from '../tokens';
import { Ink, Live, span, Stand } from './endingParts';
import { Bars, Blinds, Glass, Glow, house, LampPost, Lamps, Sky } from './WeekParts';

const PITCH = 44, FIRST = 63, HOUSE_H = 132, PLATE_H = 21, PLATE_W = 39;
const middle = (i: number) => FIRST + i * PITCH;
/** The street climbs over a low hill: where the pavement is under each house. */
function ground(x: number): number {
  const t = (x + 130) / 650;
  return 168 * (1 - t) * (1 - t) + 216 * t * (1 - t) + 168 * t * t;
}

/** The houses are too small to be buttons when words are big, so the days are listed in words instead. */
export function daysInWords(book: Pick<BookLook, 'large' | 'easy' | 'small'>): boolean {
  return book.large || (book.easy && book.small);
}

function DayHouse({ day, i, p, on }: { day: DayKey; i: number; p: SceneProps['p']; on: boolean }) {
  const lit = useSpringTo(on ? 1 : 0);
  const { Front, floors, chimney, outline } = house(day);
  const foot = ground(middle(i)) + 1;
  return (
    <Stand x={middle(i) - PITCH / 2} y={foot - HOUSE_H} w={PITCH} h={HOUSE_H} order={2 + Math.abs(3 - i)}>
      <Live a={lit} b={p} origin={chimney} pose={(a, b) => { 'worklet'; const rest = Math.min(1, Math.max(0, 1 - a)); return { sy: Math.max(0.01, rest * (0.7 + 0.4 * b)), r: -5 + 9 * b, o: rest * 0.8 }; }}>
        <Ink><G transform={`translate(${chimney[0]} ${chimney[1]})`}><Path d="M-1 0Q-6 -8 0 -15T1 -31Q5 -22 3 -15T2 0Z" fill={c.white} /></G></Ink>
      </Live>
      <Ink><Front /></Ink>
      <Live a={p} origin={[22, HOUSE_H]} pose={(v) => { 'worklet'; return { o: span(v, 0.2, 1) * 0.3 }; }}><Ink><Path d={outline} fill="#274a66" /></Ink></Live>
      <Live a={lit} b={p} origin={[22, 90]} pose={(a, b) => { 'worklet'; return { o: Math.min(1, Math.max(0, a * 1.6 - 0.6)) * (0.3 + 0.6 * b) }; }}><Ink><Glow floors={floors} /></Ink></Live>
      <Ink><Glass floors={floors} fill="#3b586a" /></Ink>
      <Live a={p} origin={[22, 90]} pose={(v) => { 'worklet'; return { o: 1 - span(v, 0.15, 0.8) }; }}><Ink><Sky floors={floors} /></Ink></Live>
      {floors.map((row, n) => (
        <Live key={`blind-${n}`} a={lit} b={p} origin={[22, row[0][1]]} pose={(a, b) => { 'worklet'; const rest = Math.min(1, Math.max(0, 1 - a)); return { sy: Math.max(0.01, rest * (0.16 + 0.56 * span(b, 0.3 + n * 0.1, 0.72 + n * 0.09))), o: rest > 0.02 ? 1 : 0 }; }}>
          <Ink><Blinds row={row} /></Ink>
        </Live>
      ))}
      {floors.map((row, n) => (
        <Live key={`lamp-${n}`} a={lit} origin={[22, 90]} pose={(a) => { 'worklet'; return { o: Math.min(1, Math.max(0, a * 5 - n * 1.15)) }; }}><Ink><Lamps row={row} seed={i + n} /></Ink></Live>
      ))}
      <Ink><Bars floors={floors} /></Ink>
      <Live a={lit} b={p} origin={[22, HOUSE_H]} pose={(a, b) => { 'worklet'; return { o: Math.min(1, Math.max(0, a)) * span(b, 0.35, 1) * 0.6 }; }}>
        <Ink><Path d={`M4 131H40L46 150Q22 156 -2 150Z`} fill="#ffdc92" /></Ink>
      </Live>
    </Stand>
  );
}

function Art({ p, answers }: SceneProps) {
  const head = useHeadroom();
  const up = Math.min(head * 0.62, 96);
  return (
    <>
      {/* The last of the light behind the roofs. */}
      <Cut x={-130} y={-20} w={650} h={200} hinge="none" value={p} origin={[325, 200]} drive={(v) => { 'worklet'; return { o: 0.3 + 0.7 * Math.sin(Math.PI * Math.min(0.8, span(v, 0, 1))) }; }}>
        <Defs><LinearGradient id="whyDusk" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#d7e4df" stopOpacity={0} /><Stop offset="0.26" stopColor="#e2e6d6" stopOpacity={0.75} /><Stop offset="0.46" stopColor="#fbdcae" stopOpacity={1} /><Stop offset="1" stopColor="#f7b981" stopOpacity={1} /></LinearGradient></Defs>
        <Rect x={0} y={0} width={650} height={200} fill="url(#whyDusk)" />
      </Cut>
      {[[58, -20], [122, 2], [168, -44], [262, -8], [302, -46], [342, 10], [94, -64], [270, -78], [206, -58]].map(([x, y], i) => (
        <Cut key={i} x={x} y={y < 0 ? y * Math.min(1, Math.max(0, head - 6) / 72) : y} w={6} h={6} hinge="none" value={p} origin={[3, 3]} drive={(v) => { 'worklet'; return { s: span(v, 0.55 + i * 0.03, 0.75 + i * 0.027) }; }}>
          <Circle cx={3} cy={3} r={i % 3 ? 1.5 : 2.1} fill="#fff6da" />
        </Cut>
      ))}
      <Cut x={40} y={4 - up} w={66} h={66} hinge="none" value={p} origin={[33, 33]} drive={(v) => { 'worklet'; const t = span(v, 0, 0.74); return { x: -8 * t, y: (up + 110) * t, s: 1 + 0.12 * t }; }}>
        <Circle cx={33} cy={33} r={32} fill="#ffeec2" opacity={0.7} /><Circle cx={33} cy={33} r={23} fill={c.marigold} />
      </Cut>
      <Cut x={280} y={2 - up} w={56} h={56} hinge="none" value={p} origin={[28, 28]} drive={(v) => { 'worklet'; const t = span(v, 0.34, 1); return { y: (1 - t) * (up + 120) }; }}>
        <Circle cx={28} cy={28} r={27} fill="#dcebee" opacity={0.4} /><Circle cx={28} cy={28} r={20} fill="#fff6da" /><Path d="M28 8A20 20 0 0 1 28 48 24 24 0 0 0 28 8Z" fill="#f3e6bd" /><Circle cx={21} cy={23} r={3.2} fill="#f0e2b6" /><Circle cx={27} cy={37} r={2.2} fill="#f0e2b6" />
      </Cut>
      <Cut x={112} y={10 - up * 0.75} w={150} h={26} order={1} hinge="none" value={p} drive={(v) => { 'worklet'; return { x: 34 * v }; }}>
        <Path d="M4 17Q30 12 58 13 74 3 96 9 118 9 124 15 142 15 148 19 110 24 70 22T4 17Z" fill={c.white} opacity={0.8} /><Path d="M52 24Q86 20 118 24 96 28 52 24Z" fill={c.white} opacity={0.5} />
      </Cut>
      <Cut x={206} y={-6 - up * 0.3} w={50} h={24} hinge="none" value={p} origin={[25, 12]} drive={(v) => { 'worklet'; return { x: 70 * v, y: -18 * v, o: 1 - span(v, 0.45, 0.85) }; }}>
        <Path d="M4 14Q9 8 13 13 17 8 22 12M24 6Q28 1 31.5 5 35 1 39 4M34 19Q38 14 41.5 18 45 14 49 17" stroke={c.ink} strokeWidth={1.7} strokeLinecap="round" fill="none" />
      </Cut>
      <Stand x={-130} y={62} w={650} h={150} order={0}>
        <Ink>
          <Path d="M0 150V74Q90 40 190 58T380 46 520 40 650 56V150Z" fill="#8db4bd" /><Path d="M0 150V92Q110 70 220 84T440 78 650 86V150Z" fill="#76a19f" />
          {/* Poplars behind the terrace. */}
          <Path d="M226 96Q214 22 229 -26 244 22 232 96ZM243 96Q234 32 247 -4 260 32 251 96ZM402 96Q392 26 408 -22 424 26 414 96ZM420 98Q412 40 425 8 438 40 430 98ZM118 100Q110 50 124 12 138 50 128 100ZM508 100Q498 40 512 0 526 40 518 100Z" fill="#4f8378" />
        </Ink>
        <Live a={p} origin={[325, 150]} pose={(v) => { 'worklet'; return { o: span(v, 0.3, 1) * 0.42 }; }}>
          <Ink><Path d="M0 150V74Q90 40 190 58T380 46 520 40 650 56V150Z" fill={c.blueDeep} /></Ink>
        </Live>
      </Stand>
      {/* Neighbouring rooftops, so the terrace belongs to a town on wide screens. */}
      <Stand x={-130} y={82} w={650} h={150} order={1}>
        <Ink>
          <Path d="M0 92V34H26V22L44 8 62 22V40H96V28H140V92ZM510 92V30L530 14 550 30V42H584V26H650V92Z" fill="#6d95a0" />
          <Path d={`M0 ${86}Q325 ${28} 650 ${86}V150H0Z`} fill={c.shadow} transform="translate(0 -4)" /><Path d="M0 86Q325 28 650 86V150H0Z" fill="#d3c9b2" />
        </Ink>
      </Stand>
      {DAY_KEYS.map((day, i) => <DayHouse key={day} day={day} i={i} p={p} on={answers.days.includes(day)} />)}
      <Stand x={-130} y={132} w={650} h={100} order={5}>
        <Ink>
          <Path d="M0 74Q325 8 650 74V100H0Z" fill="#a99d85" /><Path d="M0 78Q325 12 650 78V100H0Z" fill="#5c7f86" />
          <Path d="M150 62Q325 34 520 64" stroke="#d9e4de" strokeWidth={2} strokeDasharray="16 14" fill="none" opacity={0.6} />
          <Path d="M0 100V84Q160 64 300 74T650 78V100Z" fill="#3f7f6b" /><Path d="M0 100V91Q160 71 300 81T650 85V100Z" fill={c.tealDeep} />
        </Ink>
        <Live a={p} origin={[325, 100]} pose={(v) => { 'worklet'; return { o: span(v, 0.3, 1) * 0.3 }; }}><Ink><Path d="M0 100V74Q325 8 650 74V100Z" fill={c.night} /></Ink></Live>
      </Stand>
      {[129, 261].map((x, n) => (
        <Stand key={x} x={x - 7} y={ground(x) + 5 - 60} w={14} h={60} order={6 + n}>
          <Live a={p} origin={[7, 11]} pose={(v) => { 'worklet'; const t = span(v, 0.5 + n * 0.08, 0.7 + n * 0.08); return { o: t, s: 0.6 + 0.4 * t }; }}>
            <Ink><Defs><RadialGradient id="whyStreet" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#ffe9b0" stopOpacity={0.95} /><Stop offset="1" stopColor="#ffe9b0" stopOpacity={0} /></RadialGradient></Defs><Circle cx={7} cy={11} r={26} fill="url(#whyStreet)" /></Ink>
          </Live>
          <Ink><Ellipse cx={7} cy={60} rx={6} ry={1.4} fill={c.shadow} /><LampPost /></Ink>
        </Stand>
      ))}
    </>
  );
}

/** One real button per house, with its day on a name plate at the kerb. */
function Controls({ answers, update }: SceneProps & { update: Update }) {
  const k = useUnit();
  const book = useBook();
  if (daysInWords(book)) return null;
  return (
    <>
      {DAY_KEYS.map((day, i) => {
        const on = answers.days.includes(day);
        const foot = ground(middle(i)) + 3;
        const top = foot - HOUSE_H + house(day).crown;
        return (
          <Pressable key={day} testID={`why-day-${day}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={DAY_NAMES[day]} accessibilityHint={on ? 'A strength day' : 'A rest day'}
            onPress={() => { haptic('selection'); update((a) => ({ days: toggleDay(a.days, day) })); }}
            style={[s.day, { left: (middle(i) - PITCH / 2) * k, width: PITCH * k, top: top * k, height: (foot + PLATE_H - top) * k }]}>
            <View style={[s.plate, { width: PLATE_W * k, minHeight: PLATE_H * k, backgroundColor: on ? book.ink : c.cream, borderColor: on ? c.marigold : book.easy ? book.ink : c.clear }]}>
              <T role="label" align="center" tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.15}>{DAY_NAMES[day].slice(0, 3)}</T>
            </View>
          </Pressable>
        );
      })}
    </>
  );
}

const s = StyleSheet.create({
  day: { position: 'absolute', justifyContent: 'flex-end', alignItems: 'center' },
  plate: { alignItems: 'center', justifyContent: 'center', borderWidth: geo.hair, borderRadius: sp.s6, boxShadow: '0 2px 0 #193d3833' },
});

export const week: SceneDef = {
  Art, Controls, mood: mood.dusk, skyAt1: '#80aabf',
  tab: { label: 'Turn the day to evening', from: 'Daytime', to: 'Evening. Strength days have their lamps on, rest days have their blinds down' }, rest: 1,
};
