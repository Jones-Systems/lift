// Look: a sight chart on a stand slides back down an avenue in true perspective. Twice as far away it is exactly
// half as big, and the dashed outline shows how large it was. "Easier to see" sets fewer, heavier letters, so the
// chart can still be read from there.
import { Ellipse, G, Path, Text as SvgText } from 'react-native-svg';
import { Cut, useHeadroom, type Pose, type SceneDef, type SceneProps } from '../kit';
import { face, mood, paint as c } from '../tokens';
import { Piece, useFollow, useSettle } from './questionParts';

/** The one viewpoint everything on the ground obeys: `x` across and `z` paces away, 1 being the near mark. */
const EYE = 206, HORIZON = 80, GROUND = 112;
const PATH = -58;
const at = (x: number, z: number): [number, number] => [EYE + x / z, HORIZON + GROUND / z];
const quad = (x1: number, x2: number, z1: number, z2: number) =>
  `${[at(x1, z1), at(x2, z1), at(x2, z2), at(x1, z2)].map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')}Z`;
/** Paving joints a quarter-pace apart, with a darker line at one pace and at two. */
const JOINTS = Array.from({ length: 22 }, (_, i) => 0.75 + i * 0.25).map((z) => { const [x1, y] = at(PATH - 92, z), [x2] = at(PATH + 92, z); return `M${x1.toFixed(1)} ${y.toFixed(1)}H${x2.toFixed(1)}`; }).join('');
const MARKS = [1, 2].map((z) => quad(PATH - 92, PATH + 92, z - 0.012 * z, z + 0.012 * z)).join('');
const FAR_FIRST = [9, 6.4, 4.5, 3.2, 2.25, 1.6];
const TREES = FAR_FIRST.flatMap((z) => [PATH - 178, PATH + 206].map((x) => { const [tx, ty] = at(x, z); return { x: tx, y: ty, k: 1 / z }; }));

const CARD_W = 104, CARD_H = 98, STAND = 22;
/** Where something standing on the path is once it has gone back `p` of the way to twice as far. */
function gone(p: number): { x: number; y: number; s: number } {
  'worklet';
  const z = 1 + p;
  return { x: PATH / z - PATH, y: GROUND / z - GROUND, s: 1 / z };
}

/** One printed side of the chart. `open` 1 lies flat; towards 0 it folds shut on the chart's middle, and the other side opens. */
function printed(v: number[], open: number): Pose {
  'worklet';
  const to = gone(v[0]), k = Math.min(1, Math.max(0, open));
  return { x: to.x, y: to.y - (CARD_H / 2 + STAND) * to.s * (1 - k), sx: to.s, sy: to.s * k, r: (v[0] - v[1]) * -4, o: k < 0.02 ? 0 : 1 };
}

function Letters({ rows }: { rows: readonly (readonly [string, number, number, number])[] }) {
  return <>{rows.map(([word, size, y, gap]) => <SvgText key={word} x={CARD_W / 2 + gap / 2} y={y} textAnchor="middle" fontFamily={face.story} fontSize={size} letterSpacing={gap} fill={c.ink}>{word}</SvgText>)}</>;
}

function Art({ p, answers }: SceneProps) {
  const head = useHeadroom();
  const easy = useSettle(answers.look === 'easy' ? 1 : 0);
  const behind = useFollow(p, 90, 13);
  const slide = [p, behind, easy];
  const [nx, ny] = at(PATH, 1);
  const chart = { x: nx - CARD_W / 2, y: ny - STAND - CARD_H, w: CARD_W, h: CARD_H };
  return (
    <>
      {head > 24 ? (
        <Cut x={96} y={-head * 0.55 - 14} w={250} h={60} order={1} hinge="none">
          <Path d="M0 42Q34 28 70 34 100 26 138 39 104 47 72 44 34 50 0 42Z" fill={c.white} opacity={0.7} /><Path d="M134 16Q164 7 190 12 218 6 250 16 218 23 190 20 160 24 134 16Z" fill={c.white} opacity={0.5} />
        </Cut>
      ) : null}
      <Cut x={-130} y={30} w={650} h={90} order={0}>
        <Path d="M0 46Q70 14 150 34T300 26 420 38 540 16 650 34V90H0Z" fill="#b7d3ca" /><Path d="M0 54Q110 34 230 48T440 46 650 48V90H0Z" fill="#92b7ab" />
      </Cut>
      <Cut x={-130} y={HORIZON - 1} w={650} h={152} order={1}>
        <Path d="M0 0H650V152H0Z" fill="#93b484" /><Path d="M0 0H650V9Q325 4 0 11Z" fill="#81a478" />
        <Path d="M0 40Q160 26 336 0H336Q500 30 650 44V152H0Z" fill="#a1c091" />
      </Cut>
      <Cut x={0} y={0} w={390} h={230} order={2}>
        <Path d={quad(PATH - 100, PATH + 100, 0.7, 70)} fill="#cec3a8" /><Path d={quad(PATH - 92, PATH + 92, 0.7, 70)} fill="#efe6d0" />
        <Path d={JOINTS} stroke="#ccbfa2" strokeWidth={1.200} fill="none" /><Path d={MARKS} fill={c.blueDeep} />
        <Path d={quad(PATH - 2.6, PATH + 2.6, 0.7, 9)} fill={c.night} opacity={0.55} />
      </Cut>
      {[0, 1, 2].map((row) => (
        <Cut key={row} x={0} y={0} w={390} h={210} order={2 + row}>
          {TREES.slice(row * 4, row * 4 + 4).map((tree, i) => (
            <G key={i} transform={`translate(${tree.x} ${tree.y}) scale(${tree.k})`}>
              <Ellipse cx={-46} cy={3} rx={62} ry={6} fill={c.shadow} /><Path d="M-5 2L-3 -40H3L5 2Z" fill={c.woodDeep} />
              <Path d="M0 -214Q30 -150 27 -86 24 -28 0 -24 -24 -28 -27 -86 -30 -150 0 -214Z" fill={tree.k > 0.3 ? c.pine : c.tealDeep} /><Path d="M2 -206Q30 -150 27 -86 24 -28 2 -24 14 -80 2 -206Z" fill={c.leafDeep} opacity={0.75} />
            </G>
          ))}
        </Cut>
      ))}

      <Cut {...chart} order={5}>
        <Path d={`M2 2H${CARD_W - 2}V${CARD_H - 2}H2Z`} stroke={c.ink} strokeWidth={2} strokeDasharray="7 6" fill="#ffffff59" />
        <Path d={`M-7 ${CARD_H / 2}H7M${CARD_W - 7} ${CARD_H / 2}H${CARD_W + 7}`} stroke={c.rust} strokeWidth={3.400} strokeLinecap="round" />
      </Cut>

      <Piece x={nx - 46} y={ny - 34} w={92} h={40} order={6} inputs={slide} origin={[46, 34]} drive={(v) => { 'worklet'; return gone(v[0]); }}>
        <Ellipse cx={42} cy={35} rx={48} ry={4.500} fill={c.shadow} /><Path d="M42 4H50V32H42Z" fill={c.night} /><Path d="M12 36Q14 28 42 27H50Q78 28 80 36Z" fill={c.night} />
      </Piece>
      <Piece {...chart} order={7} inputs={slide} origin={[CARD_W / 2, CARD_H + STAND]} drive={(v) => { 'worklet'; return { ...gone(v[0]), r: (v[0] - v[1]) * -4 }; }}>
        <Path d={`M5 5H${CARD_W + 4}V${CARD_H + 4}H5Z`} fill={c.shadow} /><Path d={`M3 0H${CARD_W - 3}Q${CARD_W} 0 ${CARD_W} 3V${CARD_H - 3}Q${CARD_W} ${CARD_H} ${CARD_W - 3} ${CARD_H}H3Q0 ${CARD_H} 0 ${CARD_H - 3}V3Q0 0 3 0Z`} fill={c.night} /><Path d={`M4.500 4.500H${CARD_W - 4.5}V${CARD_H - 4.5}H4.500Z`} fill={c.white} />
      </Piece>
      <Piece {...chart} order={7} inputs={slide} origin={[CARD_W / 2, CARD_H + STAND]} drive={(v) => { 'worklet'; return printed(v, 1 - v[2] * 2); }}>
        <Letters rows={[['E', 40, 39, 0], ['F P', 23, 60, 4], ['T O Z', 14, 75, 3], ['L P E D', 8.5, 87, 3]]} />
      </Piece>
      <Piece {...chart} order={7} inputs={slide} origin={[CARD_W / 2, CARD_H + STAND]} drive={(v) => { 'worklet'; return printed(v, v[2] * 2 - 1); }}>
        <Letters rows={[['E F', 60, 52, 2], ['P T', 46, 88, 4]]} />
      </Piece>

      <Cut x={222} y={150} w={310} h={80} order={5}>
        <Path d="M0 12H310V80H6Z" fill="#c9c1ad" /><Path d="M0 12H310V17H1Z" fill={c.shadow} /><Path d="M-6 0Q150 -3 310 0V12H-6Z" fill="#e7dfcc" /><Path d="M58 17V44M150 17V44M236 17V44M8 44H310" stroke="#a89f8a" strokeWidth={1.400} />
      </Cut>
      <Cut x={238} y={112} w={116} h={42} order={7}>
        <Path d="M2 38H112L116 41H4Z" fill={c.shadow} />
        <Path d="M4 28H108Q111 28 111 33T108 38.500H4Q0 38.500 0 33T4 28Z" fill={c.rust} /><Path d="M6 30.500H111V36H6Q3.500 36 3.500 33T6 30.500Z" fill="#fbf3e2" /><Path d="M8 33H110" stroke={c.stone} strokeWidth={1} />
        <Path d="M22 25L52 21M84 25L60 21" stroke={c.night} strokeWidth={2.400} strokeLinecap="round" />
        <Path d="M18 12H42Q46 12 45.500 17 44 28 31 28 18 28 16 18 15 12 18 12ZM62 12H86Q89 12 88 18 86 28 73 28 60 28 58.500 17 58 12 62 12Z" fill="#dcebf0" fillOpacity={0.8} stroke={c.night} strokeWidth={3} /><Path d="M45 15Q52 11 59 15" stroke={c.night} strokeWidth={3} fill="none" />
        <Path d="M24 23L32 15M68 23L76 15" stroke={c.white} strokeWidth={2} strokeLinecap="round" />
      </Cut>
    </>
  );
}

export const look: SceneDef = { Art, mood: mood.mist, tab: { label: 'Move the chart twice as far away', from: 'Up close', to: 'Twice as far, half as big' } };
