// The plan: a well-made paper book opens on the table. A sunrise folds up out of its spine, layer by layer, and the
// things you told us about stand up in front of it, the first one largest.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Ellipse, G, Path } from 'react-native-svg';
import { useUnit, type SceneDef, type SceneProps } from '../kit';
import type { Answers, GoalId, StickerId } from '../model';
import { Sticker } from '../stickers';
import { mood, paint as c } from '../tokens';
import { HERO, Ink, Live, span, spring, Stand } from './endingParts';

type Slot = Readonly<{ x: number; y: number; size: number }>;
/** Where each answer stands on the spread: beside the first one, then in front of it. */
const SLOTS: readonly Slot[] = [
  { x: 100, y: 168, size: 88 }, { x: 290, y: 167, size: 84 }, { x: 146, y: 192, size: 48 }, { x: 250, y: 190, size: 52 }, { x: 66, y: 188, size: 44 },
];
/** Where each sticker's drawing touches the ground on its 56-unit square. */
const FOOT: Partial<Record<StickerId, number>> = { dumbbells: 43, barbell: 44, kettlebell: 50, bands: 50, clock: 49, kettle: 47, suitcase: 48 };
const isGoal = (id: StickerId): id is GoalId => id in HERO;

/** The person's own things, most important first. The shopping bag is not drawn twice. */
function things(a: Answers): { hero: GoalId; rest: StickerId[] } {
  const [hero = 'stronger', ...goals] = a.goals;
  const lift = a.lift && !(a.lift === 'bag' && a.goals.includes('bags')) ? [a.lift] : [];
  // Goals and equipment take the places beside the first; the smaller things stand in front.
  const rest: StickerId[] = [...goals, ...a.gear.slice(0, 2), ...lift, 'clock'];
  return { hero, rest: rest.slice(0, SLOTS.length) };
}

/** One layer that folds up from flat on the page, with a paper tab at its foot and a shadow that arrives with it. */
function Fold({ x, y, w, h, from, to, p, order, tabs = true, children }: { x: number; y: number; w: number; h: number; from: number; to: number; p: SceneProps['p']; order: number; tabs?: boolean; children: ReactNode }) {
  return (
    <Stand x={x - w / 2} y={y - h} w={w} h={h} order={order}>
      <Live a={p} origin={[w / 2, h]} pose={(v) => { 'worklet'; const t = span(v, from, to); return { sx: 0.7 + 0.3 * t, o: t }; }}>
        <Ink><Ellipse cx={w / 2} cy={h + 1} rx={w * 0.47} ry={Math.min(6, h * 0.06)} fill={c.shadow} />{tabs ? <Path d={`M${w * 0.3} ${h - 1}H${w * 0.7}L${w * 0.74} ${h + 5}H${w * 0.26}Z`} fill="#f1e4c8" /> : null}</Ink>
      </Live>
      <Live a={p} origin={[w / 2, h]} pose={(v) => { 'worklet'; const t = spring(v, from, to); return { rx: 88 * (1 - t), o: t > 0.01 ? 1 : 0 }; }}>{children}</Live>
    </Stand>
  );
}

/** Half of the open book, drawn as the left page of a 160 x 90 box whose spine is its right edge. */
function Half({ right }: { right?: boolean }) {
  return (
    <G transform={right ? 'translate(160 0) scale(-1 1)' : undefined}>
      <Path d="M162 20C130 4 70 2 20 10L-8 66C48 58 124 62 162 80Z" fill={c.shadow} transform="translate(0 6)" />
      <Path d="M160 22C130 6 72 3 22 10L-6 64C48 56 124 60 160 78Z" fill={right ? c.pine : c.ink} />
      <Path d="M160 20C132 6 78 4 30 11L4 58C54 50 126 56 160 73Z" fill="#e2d0a8" /><Path d="M160 17C132 3 78 1 31 8L6 54C56 46 126 53 160 70Z" fill="#f1e4c8" />
      <Path d="M160 14C132 0 78 -2 32 5L8 50C58 42 126 50 160 67Z" fill="#fffdf6" />
      <Path d="M160 14C150 9 140 6 128 4L124 50C138 53 150 58 160 67Z" fill={c.shadowSoft} />
    </G>
  );
}

const ARCS = [{ r: 112, fill: '#fff0c9' }, { r: 88, fill: '#ffdc94' }, { r: 64, fill: '#f8bd6c' }, { r: 41, fill: '#ee9a55' }] as const;

function Art({ p, answers }: SceneProps) {
  const k = useUnit();
  const { hero, rest } = things(answers);
  const step = rest.length > 1 ? 0.28 / (rest.length - 1) : 0;
  return (
    <>
      <Stand x={-130} y={86} w={650} h={130} order={0}>
        <Ink>
          <Path d="M0 130V66Q80 34 190 50T360 58 480 38 650 54V130Z" fill="#f5bd66" /><Path d="M0 130V82Q120 60 236 74T430 68 650 80V130Z" fill="#e6a051" />
          <Path d="M52 80V58Q58 40 64 58V82ZM70 82V64Q75 50 80 64V82ZM560 76V52Q566 34 572 52V76ZM578 78V60Q583 46 588 60V78Z" fill="#c9803f" />
        </Ink>
      </Stand>
      {/* The table, with a linen runner under the book. */}
      <Stand x={-130} y={150} w={650} h={80} order={1}>
        <Ink>
          <Path d="M0 0H650V80H0Z" fill="#a8743f" /><Path d="M0 0H650V6H0Z" fill="#c69258" /><Path d="M20 30H130M60 48H150M520 32H640M480 56H600M0 62H90" stroke="#95642f" strokeWidth={2} strokeLinecap="round" />
          <Path d="M136 6H512L560 80H90Z" fill={c.blueDeep} /><Path d="M142 6H146L104 80H98ZM502 6H506L552 80H546Z" fill="#7fa3b5" />
        </Ink>
      </Stand>
      <Stand x={344} y={112} w={40} h={48} order={2}>
        <Ink><Ellipse cx={17} cy={46} rx={20} ry={3.6} fill={c.shadow} /><Path d="M30 16Q41 15 40 25T28 34" stroke="#e6dcc6" strokeWidth={4} fill="none" /><Path d="M1 6H31L29 38Q28 46 20 46H12Q4 46 3 38Z" fill="#efe6d3" /><Path d="M1 6H31L30.6 14H1.4Z" fill={c.blue} /><Ellipse cx={16} cy={6} rx={15} ry={3} fill="#5a3b22" /></Ink>
      </Stand>
      <Stand x={8} y={172} w={64} h={22} order={2}><Ink><Path d="M4 16L50 5" stroke={c.shadow} strokeWidth={5} transform="translate(1 3)" /><Path d="M6 16L48 6" stroke={c.rust} strokeWidth={5} /><Path d="M48 6L56 3.4" stroke="#ecdcb9" strokeWidth={4.4} /><Path d="M54.5 4L57.5 3" stroke={c.ink} strokeWidth={2.4} strokeLinecap="round" /></Ink></Stand>

      <Stand x={35} y={122} w={320} h={90} order={1}>
        <Live a={p} origin={[160, 74]} pose={(v) => { 'worklet'; const t = spring(v, 0, 0.36); return { ry: 74 * (1 - t), sy: 1 + 0.22 * (1 - t) }; }}><Ink><Half /></Ink></Live>
        <Live a={p} origin={[160, 74]} pose={(v) => { 'worklet'; const t = spring(v, 0.04, 0.4); return { ry: -74 * (1 - t), sy: 1 + 0.22 * (1 - t) }; }}><Ink><G transform="translate(160 0)"><Half right /></G></Ink></Live>
        <Ink><Path d="M156.5 60Q160 66 158 72L156.5 90 160 85 165 89 163 70Q165 64 162.5 58Z" fill={c.rust} /></Ink>
      </Stand>

      {ARCS.map((arc, i) => (
        <Fold key={arc.r} x={195} y={150 + i * 3} w={arc.r * 2} h={arc.r} from={0.14 + i * 0.07} to={0.46 + i * 0.07} p={p} order={2} tabs={false}>
          <Ink><Path d={`M0 ${arc.r}A${arc.r} ${arc.r} 0 0 1 ${arc.r * 2} ${arc.r}Z`} fill={c.shadow} transform="translate(0 -2)" /><Path d={`M0 ${arc.r}A${arc.r} ${arc.r} 0 0 1 ${arc.r * 2} ${arc.r}Z`} fill={arc.fill} /></Ink>
        </Fold>
      ))}
      <Fold x={195} y={171} w={116} h={116} from={0.4} to={0.72} p={p} order={3}><Ink><G transform="scale(0.967)">{HERO[hero]}</G></Ink></Fold>
      {rest.map((id, i) => {
        const { x, y, size } = SLOTS[i];
        const from = 0.46 + i * step;
        return (
          <Fold key={`${id}-${i}`} x={x} y={y} w={size} h={size} from={from} to={from + 0.26} p={p} order={4}>
            {isGoal(id) ? <Ink><G transform={`scale(${size / 120})`}>{HERO[id]}</G></Ink>
              : <View style={{ transform: [{ translateY: (size * k * (56 - (FOOT[id] ?? 49))) / 56 }] }}><Sticker id={id} size={size * k} /></View>}
          </Fold>
        );
      })}
    </>
  );
}

export const plan: SceneDef = { Art, mood: mood.sunrise, tab: { label: 'Open the plan', from: 'Book nearly closed', to: 'Book open, with your answers standing up from the page' } };
