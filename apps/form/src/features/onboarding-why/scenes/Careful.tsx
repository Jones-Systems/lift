// Careful: a quiet lake, a landing stage and a small hoist. Held far out, the box bends the arm and pulls the
// post over; close in, everything stands easy. The person's answer adds a brace that shares the work, and if
// something needs checking first the box is simply set down. Calm on purpose: this picture is on the pages about pain.
import { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { useDerivedValue } from 'react-native-reanimated';
import { Cut, Paper, useHeadroom, useSpringTo, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';
import { LivePath, mix, part, Piece, soft, useFollow } from './questionParts';

const POST = 104, DECK = 174, COLLAR = 62, REACH = 236;
const NEAR = 0.215, FAR = 0.9;
const BOX = 50, ROPE = 24;

/** How far a plank fixed at one end dips at `x` when the load hangs at `a` (both 0 to 1 along it). */
function dip(x: number, a: number, brace: number): number {
  'worklet';
  const give = 27 * (1 - brace * 0.42);
  return give * (x < a ? x * x * (3 * a - x) : a * a * (3 * x - a));
}
/** The post leans a little towards a far load. */
function lean(a: number, brace: number): number {
  'worklet';
  return (a - NEAR) * (5.4 - brace * 2.6);
}
/** A point on the hoist, after the post has leaned: [x, y] in canvas units. */
function onArm(x: number, a: number, brace: number, up: number): [number, number] {
  'worklet';
  const t = (lean(a, brace) * Math.PI) / 180;
  const dx = x * REACH, dy = COLLAR + dip(x, a, brace) - up - DECK;
  return [POST + dx * Math.cos(t) - dy * Math.sin(t), DECK + dx * Math.sin(t) + dy * Math.cos(t)];
}
function arm(a: number, brace: number, shift: number): string {
  'worklet';
  let over = '', under = '';
  for (let i = 0; i <= 10; i++) {
    const x = i / 10;
    const half = 7.5 - x * 3.6;
    const [ax, ay] = onArm(x, a, brace, half), [bx, by] = onArm(x, a, brace, -half);
    over += `${i ? 'L' : 'M'}${ax.toFixed(1)} ${(ay + shift).toFixed(1)}`;
    under = `L${bx.toFixed(1)} ${(by + shift).toFixed(1)}${under}`;
  }
  return `${over}${under}Z`;
}

function Art({ p, answers }: SceneProps) {
  const head = useHeadroom();
  const helped = answers.areas.length > 0;
  const setDown = answers.worsening === 'yes' || answers.worsening === 'unsure';
  const brace = useSpringTo(helped ? 1 : 0);
  const down = useSpringTo(setDown ? 1 : 0);
  const want = useDerivedValue(() => mix(FAR, NEAR, p.value));
  const a = useFollow(want, 90, 17);
  const late = useFollow(a, 40, 10);
  const hoist = [a, brace];
  const load = [a, brace, late, down, p];
  return (
    <>
      <Cut x={-130} y={6} w={650} h={150} order={0}>
        <Circle cx={330} cy={64} r={52} fill="#d0ead6" /><Circle cx={330} cy={64} r={34} fill={c.cream} />
        <Path d="M0 98Q70 40 150 78T300 70 430 88 540 50 650 82V150H0Z" fill="#a8cfba" />
        <Path d="M0 122Q90 84 200 108T390 104 500 112 650 100V150H0Z" fill="#87b79d" />
        <Path d="M470 108q8 -28 16 0ZM484 110q10 -36 20 0ZM502 110q7 -24 14 0ZM26 116q10 -34 20 0ZM44 114q8 -26 16 0Z" fill={c.leafDeep} />
      </Cut>
      {head > 30 ? (
        <Cut x={150} y={-head * 0.62 - 6} w={190} h={54} order={1} hinge="none">
          <Path d="M4 20Q30 8 62 14 88 8 118 18 88 25 60 22 30 27 4 20Z" fill={c.cream} opacity={0.6} /><Path d="M92 42Q120 33 144 38 168 34 188 41 160 47 138 45 114 48 92 42Z" fill={c.cream} opacity={0.42} />
        </Cut>
      ) : null}
      <Cut x={-130} y={138} w={650} h={92} order={1}>
        <Path d="M0 6Q160 0 330 4T650 4V92H0Z" fill="#96c7c5" />
        <Path d="M0 30Q180 22 350 28T650 28V92H0Z" fill="#7db3b3" />
        <Path d="M306 12h52M316 18h34M300 24h22M334 24h34M322 34h26" stroke={c.cream} strokeWidth={3.4} strokeLinecap="round" opacity={0.75} />
        <Path d="M170 40h30M430 24h40M470 46h28M60 26h36M380 52h34" stroke="#bbe0dc" strokeWidth={3} strokeLinecap="round" />
      </Cut>
      <Cut x={262} y={148} w={104} h={44} order={2}>
        <Path d="M-4 38Q50 46 108 38" stroke="#bbe0dc" strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d="M2 12Q50 20 102 8 98 38 78 38H26Q8 38 2 12Z" fill={c.cream} /><Path d="M2 12Q50 20 102 8L101 15Q50 27 4 19Z" fill={c.blueDeep} /><Path d="M12 30Q50 34 92 28 88 38 78 38H26Q16 38 12 30Z" fill={c.stone} />
        <Path d="M84 14L100 -10" stroke={c.woodDeep} strokeWidth={4} strokeLinecap="round" />
      </Cut>

      <Cut x={-130} y={DECK - 4} w={352} h={60} order={2}>
        <Path d="M206 10V58M320 10V56M120 10V58M30 10V58" stroke={c.woodDeep} strokeWidth={11} strokeLinecap="round" />
        <Paper d="M0 3Q170 -1 340 2 350 3 350 9T340 16Q170 13 0 17Z" fill={c.wood} dy={5} />
        <Path d="M0 9Q170 5 344 9" stroke={c.woodDeep} strokeWidth={1.6} fill="none" opacity={0.5} /><Path d="M60 3v12M128 2v12M196 2v12M262 2v12M314 2v12" stroke={c.woodDeep} strokeWidth={1.6} opacity={0.5} />
      </Cut>
      <Cut x={4} y={DECK - 22} w={76} h={26} order={4}>
        <Path d="M2 23Q38 27 76 23" stroke={c.shadow} strokeWidth={3} fill="none" /><Path d="M8 22V9H4V4H24V9H20V22Z" fill={c.night} /><Path d="M6 16H22" stroke={c.wood} strokeWidth={3} />
        <Path d="M38 21Q36 11 52 11T66 21Z" fill="#d4ba93" /><Path d="M38 20Q52 24 66 20M38.500 16.500Q52 20.500 65.500 16.500M42 13Q52 16.500 62 13" stroke="#a3865f" strokeWidth={1.500} fill="none" /><Path d="M64 20Q70 24 76 20" stroke="#d4ba93" strokeWidth={3} strokeLinecap="round" fill="none" />
      </Cut>

      <Cut x={0} y={0} w={390} h={210} order={4}>
        <LivePath inputs={hoist} stroke={c.ink} strokeWidth={2.6} strokeLinecap="round" fill="none" d={(v) => {
          'worklet';
          // The back rope is tight while the load is far out and hangs slack when it is close.
          const [x, y] = onArm(0, v[0], v[1], 27);
          const slack = (1 - (v[0] - NEAR) / (FAR - NEAR)) * 44;
          return `M${x} ${y}Q${(x + 18) / 2 + slack * 0.1} ${(y + DECK - 9) / 2 + slack} 18 ${DECK - 9}`;
        }} />
        <LivePath inputs={hoist} stroke={c.ink} strokeWidth={2.6} strokeLinecap="round" fill="none" d={(v) => {
          'worklet';
          const [x, y] = onArm(0, v[0], v[1], 27), [tx, ty] = onArm(0.62, v[0], v[1], 4);
          return `M${x} ${y}L${tx} ${ty}`;
        }} />
      </Cut>
      <Piece x={POST - 14} y={DECK - 150} w={28} h={156} order={3} inputs={hoist} origin={[14, 150]} drive={(v) => { 'worklet'; return { r: lean(v[0], v[1]) }; }}>
        <Path d="M7 12Q14 6 21 12L23 154H5Z" fill={c.woodDeep} /><Path d="M7 12Q14 6 14 10V154H5Z" fill={c.wood} />
        <Path d="M5 8Q14 2 23 8L22 14H6Z" fill={c.night} /><Rect x={2} y={140} width={24} height={14} rx={4} fill={c.ink} />
      </Piece>
      <Cut x={0} y={0} w={390} h={210} order={5} hinge="left">
        <LivePath inputs={hoist} fill={c.shadow} d={(v) => { 'worklet'; return arm(v[0], v[1], 4); }} />
        <LivePath inputs={hoist} fill={c.wood} d={(v) => { 'worklet'; return arm(v[0], v[1], 0); }} />
        <LivePath inputs={hoist} stroke={c.night} strokeWidth={1.600} strokeLinecap="round" fill="none" d={(v) => {
          'worklet';
          // Even marks along the arm: the distance is the thing that changes.
          let marks = '';
          for (let i = 1; i <= 9; i++) {
            const [x1, y1] = onArm(i / 10, v[0], v[1], 7 - i * 0.36), [x2, y2] = onArm(i / 10, v[0], v[1], i % 3 ? 3 : 0);
            marks += `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
          }
          return marks;
        }} />
        <LivePath inputs={hoist} stroke={c.woodDeep} strokeWidth={9} strokeLinecap="round" fill="none" opacity={1} d={(v) => {
          'worklet';
          // The brace: folds out from the post and takes some of the load.
          const [x, y] = onArm(0, v[0], v[1], -62), [tx, ty] = onArm(0.4, v[0], v[1], -5);
          const b = Math.max(0.001, v[1]);
          return `M${x} ${y}L${mix(x, tx, b)} ${mix(y, ty, b)}`;
        }} />
      </Cut>
      <Piece x={POST - 15} y={COLLAR - 13} w={30} h={26} order={5} inputs={hoist} origin={[15, 13 + DECK - COLLAR]} drive={(v) => { 'worklet'; return { r: lean(v[0], v[1]) }; }}>
        <Rect x={1} y={2} width={28} height={22} rx={4} fill={c.night} /><Circle cx={15} cy={13} r={3.400} fill={c.stone} />
      </Piece>

      <Cut x={0} y={0} w={390} h={210} order={6}>
        <LivePath inputs={load} stroke={c.ink} strokeWidth={3} fill="none" strokeLinecap="round" d={(v) => {
          'worklet';
          const h = hang(v);
          return `M${h[0]} ${h[1]}Q${(h[0] + h[2]) / 2 + h[5]} ${(h[1] + h[3]) / 2} ${h[2]} ${h[3]}M${h[2]} ${h[3]}l-17 12M${h[2]} ${h[3]}l17 12`;
        }} />
      </Cut>
      <Piece x={-13} y={-14} w={26} h={26} order={6} inputs={load} origin={[13, 14]} drive={(v) => { 'worklet'; const h = hang(v); return { x: h[0], y: h[1], r: lean(v[0], v[1]) }; }}>
        <Circle cx={13} cy={3} r={5} fill={c.night} /><Path d="M7 1H19L17.500 20Q13 25 8.500 20Z" fill={c.night} /><Path d="M10.500 4h5v11h-5Z" fill={c.blue} />
      </Piece>
      <Piece x={-BOX / 2} y={10} w={BOX} h={46} order={6} inputs={load} origin={[BOX / 2, -10]} drive={(v) => { 'worklet'; const h = hang(v); return { x: h[2], y: h[3], r: h[4] }; }}>
        <Path d="M4 44Q25 48 48 43" stroke={c.shadow} strokeWidth={5} fill="none" />
        <Path d="M2 3Q25 1 48 3V43Q25 45 2 43Z" fill="#d3ab80" /><Path d="M2 3Q25 1 48 3V11Q25 9 2 11Z" fill={c.wood} /><Path d="M21 2H29V20H21Z" fill="#ecd4ad" />
        <Path d="M8 37h11M8 32h8" stroke={c.woodDeep} strokeWidth={2} strokeLinecap="round" />
      </Piece>

      <Cut x={-96} y={134} w={60} h={90} order={6}>
        <Path d="M12 90Q14 40 6 6M26 90Q26 36 30 -4M40 90Q40 46 52 14" stroke={c.leafDeep} strokeWidth={4} strokeLinecap="round" fill="none" /><Path d="M6 8L4 -8M30 -4L31 -20M52 14L57 0" stroke={c.woodDeep} strokeWidth={7} strokeLinecap="round" />
      </Cut>
      <Cut x={404} y={146} w={70} h={80} order={6}>
        <Path d="M12 80Q14 40 4 14M30 80Q28 30 34 2M46 80Q46 44 60 20" stroke={c.leafDeep} strokeWidth={4} strokeLinecap="round" fill="none" /><Path d="M4 14L2 0M34 2L35 -14M60 20L65 8" stroke={c.woodDeep} strokeWidth={7} strokeLinecap="round" /><Ellipse cx={14} cy={52} rx={22} ry={4} fill="#bbe0dc" />
      </Cut>
    </>
  );
}

/** The trolley and the box under it: [trolley x, y, knot x, y, swing, rope bow]. */
function hang(v: number[]): [number, number, number, number, number, number] {
  'worklet';
  const [tx, ty] = onArm(v[0], v[0], v[1], -5);
  const swing = (v[2] - v[0]) * 46;
  // Set down: more rope, until the box stands on the deck beside the post.
  const rest = v[3] * soft(part(v[4], 0.55, 1));
  const rope = mix(ROPE, Math.max(ROPE, DECK - 56 - ty), rest);
  const t = (swing * (1 - rest) * Math.PI) / 180;
  return [tx, ty, tx - Math.sin(t) * -rope, ty + Math.cos(t) * rope, -swing * (1 - rest), rest * 5];
}

export const careful: SceneDef = { Art, mood: mood.mint, tab: { label: 'Bring the box close to the post', from: 'Held far out, the arm bends', to: 'Held close, the arm is easy' } };
