// The cover: an ordinary early morning. The tab brings the sun up over the fields. Cool light turns warm, the long
// shadows draw in, the washing stirs and hangs still again, and the front door opens. Everything is drawn to one
// scale, about 36 units to the metre. Taller screens show the upper floor and more sky.
import { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { ReactNode } from 'react';
import { useHeadroom, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';
import { Ink, Live, ring, span, Stand } from './endingParts';

const STONE = '#e9dfcb', STONE_SHADE = '#cfc2a9', BRICK = '#b4806a', BRICK_DARK = '#a06f5b', SLATE = '#5d727b', SLATE_DARK = '#4b5f68', TRIM = '#f6f0e3', DAWN = '#2d4a5c';
/** Drawn wider than any phone; `SPARE` more on each side shows only when very large words make the picture small. */
const LEFT = 130, WIDE = 650, SPARE = 170;
function Sides({ left, right, to, fill }: { left: number; right: number; to: number; fill: string }) {
  return <Path d={`M${-SPARE} ${left}H1V${to}H${-SPARE}ZM${WIDE - 1} ${right}H${WIDE + SPARE}V${to}H${WIDE - 1}Z`} fill={fill} />;
}
/** Where the lawn and the path are under the things that stand on them. */
const GROUND = 187;

/** A light breeze: swings while the tab moves and hangs still at both ends. */
function breeze(p: number, phase: number, size: number): number {
  'worklet';
  return Math.sin(p * Math.PI * 3.4 + phase) * size * Math.sin(p * Math.PI);
}
/** The same picture every time: a small fixed sequence instead of chance. */
function sequence(seed: number) {
  let n = seed;
  return () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
}
const f = (n: number) => n.toFixed(1);
/** Leaves scattered through a crown, thinner towards its edge. */
function leaves(seed: number, count: number, clumps: readonly (readonly [x: number, y: number, r: number])[]): string {
  const next = sequence(seed);
  let d = '';
  for (let i = 0; i < count; i += 1) {
    const [cx, cy, r] = clumps[Math.floor(next() * clumps.length)];
    const turn = next() * Math.PI * 2, far = Math.sqrt(next()) * r;
    const x = cx + Math.cos(turn) * far * 1.15, y = cy + Math.sin(turn) * far * 0.8;
    const lie = next() * Math.PI, long = 2 + next() * 1.7, dx = Math.cos(lie) * long, dy = Math.sin(lie) * long;
    d += `M${f(x - dx)} ${f(y - dy)}Q${f(x + dy * 0.75)} ${f(y - dx * 0.75)} ${f(x + dx)} ${f(y + dy)}Q${f(x - dy * 0.75)} ${f(y + dx * 0.75)} ${f(x - dx)} ${f(y - dy)}Z`;
  }
  return d;
}
const CLUMPS = [[-26, 8, 22], [-8, -16, 24], [18, -26, 24], [34, 0, 24], [10, 10, 22], [54, 18, 20], [-38, 24, 13]] as const;
const LEAVES = { back: leaves(11, 460, CLUMPS), mid: leaves(47, 400, CLUMPS), light: leaves(83, 210, [[-25, 8, 15], [-10, -14, 16], [13, -25, 14], [-35, 23, 7], [4, 4, 13]]) } as const;

/** Bricks that catch the eye here and there; drawing every one would be noise. */
function courses(x0: number, x1: number, y0: number, y1: number, seed: number): string {
  const next = sequence(seed);
  let d = '';
  for (let y = y0 + 3; y < y1; y += 3.4) for (let x = x0 + next() * 16; x < x1 - 7; x += 9 + next() * 26) d += `M${f(x)} ${f(y)}h${f(3.6 + next() * 2.4)}`;
  return d;
}

/** A sash window: six panes over six, a flat stone arch above and a sill below. */
function Sash({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const at = (n: number) => x + (w * n) / 3, down = (n: number) => y + (h * n) / 4;
  return (
    <>
      <Path d={`M${x} ${y}H${x + w}V${y + h}H${x}Z`} fill="none" stroke={TRIM} strokeWidth={2.2} />
      <Path d={`M${at(1)} ${y}V${y + h}M${at(2)} ${y}V${y + h}M${x} ${down(1)}H${x + w}M${x} ${down(3)}H${x + w}`} stroke={TRIM} strokeWidth={0.8} /><Path d={`M${x} ${down(2)}H${x + w}`} stroke={TRIM} strokeWidth={1.8} />
      <Path d={`M${x - 2} ${y - 1.4}L${x - 5} ${y - 9}H${x + w + 5}L${x + w + 2} ${y - 1.4}Z`} fill={STONE} /><Path d={`M${x + w / 2 - 2.4} ${y - 1.4}L${x + w / 2 - 3.4} ${y - 10}H${x + w / 2 + 3.4}L${x + w / 2 + 2.4} ${y - 1.4}Z`} fill={TRIM} />
      <Path d={`M${x - 4} ${y + h + 1}H${x + w + 4}V${y + h + 4.4}H${x - 4}Z`} fill={STONE} /><Path d={`M${x - 3} ${y + h + 4.4}H${x + w + 3}V${y + h + 6}H${x - 3}Z`} fill={c.shadow} />
    </>
  );
}

/** A town bicycle, 100 x 66, wheels on y = 66. */
function Bicycle() {
  const spokes = (cx: number, cy: number) => Array.from({ length: 9 }, (_, i) => { const a = (i * Math.PI) / 9 + 0.12, dx = Math.cos(a) * 18.6, dy = Math.sin(a) * 18.6; return `M${f(cx - dx)} ${f(cy - dy)}L${f(cx + dx)} ${f(cy + dy)}`; }).join('');
  return (
    <>
      <Path d={spokes(21, 46) + spokes(79, 46)} stroke="#7d918f" strokeWidth={0.45} />
      <Circle cx={21} cy={46} r={19} fill="none" stroke={c.ink} strokeWidth={2} /><Circle cx={79} cy={46} r={19} fill="none" stroke={c.ink} strokeWidth={2} /><Circle cx={21} cy={46} r={17.4} fill="none" stroke="#c9cfc8" strokeWidth={0.8} /><Circle cx={79} cy={46} r={17.4} fill="none" stroke="#c9cfc8" strokeWidth={0.8} />
      <Path d="M1.5 38Q7 24.5 21 24.3 34 24.5 39 34M60.5 33Q66 24.5 79 24.3 88 24.5 93 30" stroke={c.pine} strokeWidth={1.7} fill="none" strokeLinecap="round" />
      <Path d="M8 22.5H31M12 22.5L21 46M28 22.5L21 46" stroke={c.ink} strokeWidth={1.3} fill="none" strokeLinecap="round" />
      <Path d="M21 46L46 48 37 20M21 46L38.5 25M46 48Q56 36 70.5 24M41 34Q56 30 69 19" stroke={c.pine} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" /><Path d="M67.5 13L71.5 27Q73 36 79 46" stroke={c.pine} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Path d="M37 20L35.6 14" stroke="#b9c3bf" strokeWidth={1.6} /><Path d="M27 13Q28 10 34 11.2L45 12.6Q46 14 43 14.4 36 14.4 33 16.6 27 17 27 13Z" fill={c.woodDeep} />
      <Path d="M67.5 13L66.4 8.6Q60 7 55 10.4" stroke="#b9c3bf" strokeWidth={1.7} fill="none" strokeLinecap="round" /><Path d="M59 8.3Q56.5 8.8 54 11" stroke={c.woodDeep} strokeWidth={2.8} strokeLinecap="round" fill="none" />
      <Path d="M19 43.5L46 44.5Q51 45 51 48.5T46 52.3L20 48.8Z" fill={c.pine} /><Circle cx={46} cy={48.4} r={2} fill={TRIM} /><Path d="M46 48.4L50 57.5M47 57.8H53.5" stroke={c.ink} strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M71 9H91L88.5 22H73.5Z" fill={c.wood} /><Path d="M71.6 12H90.4M72.2 15H89.8M72.9 18.5H89.2M75.5 9L77 22M79.5 9L80 22M83.5 9L83 22M87.5 9L86 22" stroke={c.woodDeep} strokeWidth={0.7} /><Path d="M70 8H92V10H70Z" fill={c.woodDeep} />
      <Path d="M52 49L44 65" stroke={c.ink} strokeWidth={1.3} strokeLinecap="round" />
    </>
  );
}

/** The shopping: a canvas bag, 30 x 44, standing on y = 44. */
function Bag() {
  return (
    <>
      <Path d="M9 18Q4 8 6 0 11 5 12 17ZM12 18Q11 6 15 -3 18 6 16 18Z" fill={c.leafDeep} /><Path d="M10.5 18Q8 9 7.5 3M14 18Q13.5 8 15 1" stroke={c.leaf} strokeWidth={0.7} fill="none" />
      <Path d="M20 19L25 2Q27 -1 29 1 30.5 2.5 29.5 5L25 20Z" fill={c.wood} /><Path d="M24.3 7.5L27 7M23.2 11.5L26 11" stroke="#ecd9b8" strokeWidth={1} strokeLinecap="round" />
      <Path d="M8.5 20C8.5 8 21.5 8 21.5 20" stroke="#8b6b4c" strokeWidth={1.5} fill="none" />
      <Path d="M1 17H29L27.5 42Q27.4 44 25.5 44H4.5Q2.6 44 2.5 42Z" fill="#ece1ca" /><Path d="M23 17H29L27.5 42Q27.4 44 25.5 44H21Q23.5 30 23 17Z" fill={c.shadowSoft} /><Path d="M1.8 28.5H28.3L28 33H2Z" fill={c.blueDeep} /><Path d="M1 17H29V18.6H1Z" fill="#d8caad" />
    </>
  );
}

/** One thing on the line. It turns and swings a little from its pegs, then hangs straight. */
function Hung({ x, y, w, h, order, phase, p, children }: { x: number; y: number; w: number; h: number; order: number; phase: number; p: SceneProps['p']; children: ReactNode }) {
  return (
    <Stand x={x} y={y} w={w} h={h} order={order} hinge="top">
      <Live a={p} origin={[w / 2, 0]} pose={(v) => { 'worklet'; return { r: breeze(v, phase, 3.2), ry: breeze(v, phase + 0.8, 26), sy: 1 - Math.abs(breeze(v, phase, 0.05)) }; }}>{children}</Live>
    </Stand>
  );
}
function Pegs({ at }: { at: readonly (readonly [number, number])[] }) {
  return <Path d={at.map(([x, y]) => `M${x} ${y - 2.6}V${y + 3}`).join('')} stroke={c.woodDeep} strokeWidth={1.5} strokeLinecap="round" />;
}

const LINE = { x0: 168, y0: 78, x1: 329, y1: 72, sag: 100 } as const;
function lineY(x: number): number {
  const t = (x - LINE.x0) / (LINE.x1 - LINE.x0);
  return LINE.y0 * (1 - t) * (1 - t) + 2 * LINE.sag * t * (1 - t) + LINE.y1 * t * t;
}

function Art({ p }: SceneProps) {
  const head = useHeadroom();
  const top = Math.min(200, head);
  // The upper floor needs room for its windows and clear sky below the headline; without it the house is one storey.
  const tall = head > 104;
  const eaves = 43.5 - (tall ? Math.min(107.5, head - 24) : Math.min(30, Math.max(0, head - 14)));
  const ridge = eaves - (tall ? 30 : 19);
  const sunEnd = 50 - Math.min(74, head * 0.42);
  const halo = Math.min(120, sunEnd + head - 6);
  const crown = 54 - Math.min(60, head * 0.42);
  const grow = 0.86 + Math.min(0.32, head / 480);
  // Every full-width layer shares one set of coordinates, the design canvas itself.
  const box = { x: -LEFT, y: -top, w: WIDE } as const;
  const on = (x: number, y: number) => [x + LEFT, y + top] as const;
  const here = `translate(${LEFT} ${top})`;
  const skyline = `M-300 ${eaves + 6}V${ridge + 6}H20V${ridge}H169V${eaves - 1}H170V${eaves + 3.4}H166V178H-300ZM140 ${ridge}V${ridge - 10}H138.5V${ridge - 13}H143V${ridge - 19}H148V${ridge - 13}H152V${ridge - 19}H157V${ridge - 13}H161.5V${ridge - 10}H160V${ridge}Z`;
  return (
    <>
      {/* Sky: a warm band along the horizon, thin cloud, and the sun coming up out of it. */}
      <Stand {...box} h={150 + top} hinge="none">
        <Live a={p} origin={on(244, 130)} pose={(v) => { 'worklet'; return { o: 0.45 + 0.55 * v }; }}>
          <Ink><Defs><LinearGradient id="coverSky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#f5dcb2" stopOpacity={0} /><Stop offset="0.45" stopColor="#f5dcb2" stopOpacity={0.35} /><Stop offset="1" stopColor="#f3cda0" stopOpacity={1} /></LinearGradient></Defs><Rect x={-SPARE} y={0} width={WIDE + SPARE * 2} height={150 + top} fill="url(#coverSky)" /></Ink>
        </Live>
        {head > 60 ? (
          <Live a={p} origin={on(200, 0)} pose={(v) => { 'worklet'; return { x: -10 + 16 * v, o: 0.55 + 0.35 * v }; }}>
            <Ink><G transform={here}><Path d={`M170 ${-head * 0.5}Q214 ${-head * 0.5 - 6} 262 ${-head * 0.5 - 3}T372 ${-head * 0.5 - 2}Q316 ${-head * 0.5 + 6} 262 ${-head * 0.5 + 3}T170 ${-head * 0.5}ZM214 ${-head * 0.38}Q252 ${-head * 0.38 - 4} 300 ${-head * 0.38 - 1}T392 ${-head * 0.38 + 1}Q330 ${-head * 0.38 + 5} 282 ${-head * 0.38 + 3}T214 ${-head * 0.38}ZM20 ${-head * 0.72}Q60 ${-head * 0.72 - 4} 104 ${-head * 0.72 - 1}T182 ${-head * 0.72 + 1}Q130 ${-head * 0.72 + 5} 88 ${-head * 0.72 + 3}T20 ${-head * 0.72}Z`} fill="#fdf3dd" /></G></Ink>
          </Live>
        ) : null}
        <Live a={p} origin={on(244, sunEnd)} pose={(v) => { 'worklet'; return { y: (122 - sunEnd) * (1 - v), s: 1.12 - 0.12 * v }; }}>
          <Ink><Defs><RadialGradient id="coverSun" cx="50%" cy="50%" r="50%"><Stop offset="0.1" stopColor="#fff3cf" stopOpacity={1} /><Stop offset="0.35" stopColor="#fdeabd" stopOpacity={0.65} /><Stop offset="1" stopColor="#fbe3ae" stopOpacity={0} /></RadialGradient></Defs>
            <G transform={here}><Circle cx={244} cy={sunEnd} r={halo} fill="url(#coverSun)" /><Circle cx={244} cy={sunEnd} r={13} fill="#f9d28f" /></G></Ink>
        </Live>
        {head > 60 ? (
          <Live a={p} origin={on(200, -40)} pose={(v) => { 'worklet'; return { x: 30 * v, y: -10 * v }; }}>
            <Ink><G transform={here}><Path d={`M196 ${-head * 0.24}Q200 ${-head * 0.24 - 4} 203.5 ${-head * 0.24}Q207 ${-head * 0.24 - 4.5} 212 ${-head * 0.24 - 1.5}M214 ${-head * 0.24 - 11}Q217 ${-head * 0.24 - 14} 220 ${-head * 0.24 - 11}Q223 ${-head * 0.24 - 14.5} 227 ${-head * 0.24 - 12}`} stroke={c.inkSoft} strokeWidth={1.2} strokeLinecap="round" fill="none" /></G></Ink>
          </Live>
        ) : null}
      </Stand>

      {/* Hills going back into the mist, a village and its church tower. */}
      <Stand x={-LEFT} y={60} w={WIDE} h={110} order={0}>
        <Ink>
          <Path d="M0 110V44Q120 20 260 36T440 34 560 24 650 34V110Z" fill="#c3d2cb" /><Sides left={44} right={34} to={110} fill="#c3d2cb" /><Path d="M0 110V54Q180 36 310 50T470 44Q560 36 650 48V110Z" fill="#aac1b2" /><Sides left={54} right={48} to={110} fill="#aac1b2" />
          <Path d="M424 53V46.5L428.5 43.5 433 46.5V53ZM449 54V46H456V54ZM434 54V48L440 45 448 48V54ZM458 55V49L463 46 468 49V55ZM415 54V49.5L419 47 423 49.5V54Z" fill="#8ea69b" /><Path d="M441 50V32H447.5V50ZM441 32L444.2 20 447.5 32Z" fill="#8ea69b" />
          <Path d="M302 58Q304 48 308 48T314 58ZM312 58Q315 45 319 45T326 58ZM404 56Q407 46 411 46T418 56ZM466 57Q470 47 474 47T481 57Z" fill="#8fab96" />
          <Path d="M0 110V68Q160 52 300 60T470 57Q560 52 650 62V110Z" fill="#9ab694" /><Sides left={68} right={62} to={110} fill="#9ab694" /><Path d="M330 62Q380 58 440 66M452 60Q430 66 470 74" stroke="#83a180" strokeWidth={1.4} fill="none" /><Path d="M300 72Q360 64 420 70T560 66V110H300Z" fill="#b5c398" />
        </Ink>
        <Live a={p} origin={[374, 60]} pose={(v) => { 'worklet'; return { o: 0.85 - 0.6 * v, x: 14 * v }; }}>
          <Ink><Defs><LinearGradient id="coverMist" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#eef1ea" stopOpacity={0} /><Stop offset="0.5" stopColor="#eef1ea" stopOpacity={0.9} /><Stop offset="1" stopColor="#eef1ea" stopOpacity={0} /></LinearGradient></Defs><Rect x={-SPARE} y={42} width={WIDE + SPARE * 2} height={26} fill="url(#coverMist)" /></Ink>
        </Live>
      </Stand>

      {/* The garden: a stone wall, the lawn, flagstones from the steps. */}
      <Stand x={-LEFT} y={124} w={WIDE} h={110} order={1}>
        <Ink>
          <Path d="M290 34V12Q420 7 650 12V34Z" fill="#c8bda7" /><Path d={`M${WIDE - 1} 12H${WIDE + SPARE}V34H${WIDE - 1}Z`} fill="#c8bda7" /><Path d="M290 12Q420 7 650 12V15.5Q420 10.5 290 15.5Z" fill="#e0d6c1" />
          <Path d="M300 20h10M316 24h13M334 18h9M348 23h12M366 19h14M386 24h9M400 18h12M417 23h14M436 19h9M452 24h13M470 19h11M306 27h12M340 28h9M376 28h12M424 28h10" stroke="#b3a68d" strokeWidth={1.1} strokeLinecap="round" />
          <Path d="M0 110V34Q200 28 330 30T650 28V110Z" fill="#9db287" /><Sides left={34} right={28} to={110} fill="#9db287" /><Path d="M290 31Q296 24 300 31 303 22 308 31 312 25 316 31M462 30Q466 22 470 30 474 24 478 30 483 21 487 30" stroke="#6f8f69" strokeWidth={1.3} fill="none" strokeLinecap="round" />
          <Path d="M168 56H252L276 66 300 72 392 84 440 110H140Z" fill="#dacdb4" /><Path d="M158 66H280M176 56L164 66M206 56L202 66M238 56L244 66M150 76H330M180 66L170 76M214 66L212 76M252 66L262 76M296 72L316 82M340 77L372 92" stroke="#c0b297" strokeWidth={0.9} fill="none" />
        </Ink>
        {/* Early light across the grass. */}
        <Live a={p} origin={[374, 34]} pose={(v) => { 'worklet'; return { o: span(v, 0.15, 1), sx: 0.6 + 0.4 * v }; }}><Ink><Path d="M296 33Q400 29 520 32L560 70H220Z" fill="#f3e2ae" opacity={0.55} /></Ink></Live>
        <Live a={p} origin={[374, 100]} pose={(v) => { 'worklet'; return { o: 0.3 * (1 - v) }; }}><Ink><Path d="M290 12Q420 7 650 12V110H0V34Q200 28 290 31Z" fill={DAWN} /><Sides left={34} right={12} to={110} fill={DAWN} /></Ink></Live>
      </Stand>

      {/* The tree at the end of the line. */}
      <Stand {...box} h={180 + top} order={2}>
        <Live a={p} origin={on(334, 178)} pose={(v) => { 'worklet'; return { sx: 1.7 - 0.7 * v, o: 0.35 + 0.65 * v }; }}><Ink><G transform={here}><Path d="M338 176L330 176Q270 181 196 180 268 188 340 181Z" fill={c.shadow} /></G></Ink></Live>
        <Ink><G transform={here}>
          <Path d={`M326 179Q331 170 330 150V${crown + 40}L${318} ${crown + 12} 320.5 ${crown + 10.5} 333 ${crown + 34} 336 ${crown - 14} 338.5 ${crown - 14} 338.5 ${crown + 32} 354 ${crown + 8} 356.5 ${crown + 9.5} 339.5 ${crown + 46} 339 150Q339 171 346 179Z`} fill="#8a705a" /><Path d={`M335.5 179Q337 168 336 150V${crown + 44}L339 ${crown + 46} 339 150Q339 171 346 179Z`} fill="#725b48" />
        </G></Ink>
        <Live a={p} origin={on(335, crown + 50)} pose={(v) => { 'worklet'; return { r: breeze(v, 0.4, 1.5) }; }}>
          <Ink><G transform={`translate(${LEFT + 330} ${top + crown}) scale(${grow})`}><Path d={LEAVES.back} fill="#5f836a" /><Path d={LEAVES.mid} fill="#7b9c78" /></G></Ink>
          <Live a={p} origin={[0, 0]} pose={(v) => { 'worklet'; return { o: 0.15 + 0.85 * span(v, 0.2, 1) }; }}><Ink><G transform={`translate(${LEFT + 330} ${top + crown}) scale(${grow})`}><Path d={LEAVES.light} fill="#bfca92" /></G></Ink></Live>
        </Live>
      </Stand>

      {/* The house, and the end of the one next door. */}
      <Stand {...box} h={178 + top} order={2}>
        <Ink><G transform={here}>
          <Path d={`M-20 ${ridge + 8}V${ridge - 8}H-4V${ridge + 8}Z`} fill="#c2ad8c" /><Path d={`M-300 ${eaves + 8}V${ridge + 6}H20V${eaves + 8}Z`} fill="#6d8189" /><Path d={`M-300 ${eaves + 6}H20V178H-300Z`} fill="#d9ccb2" />
          <Path d={`M140 ${ridge + 4}V${ridge - 11}H160V${ridge + 4}Z`} fill={BRICK} /><Path d={`M154 ${ridge - 11}H160V${ridge + 4}H154Z`} fill={BRICK_DARK} /><Path d={`M138.5 ${ridge - 13}H161.5V${ridge - 10}H138.5Z`} fill={STONE} /><Path d={`M143 ${ridge - 19}H148V${ridge - 13}H143ZM152 ${ridge - 19}H157V${ridge - 13}H152Z`} fill="#c08a70" />
          <Path d={`M20 ${eaves}V${ridge}H168V${eaves}Z`} fill={SLATE} /><Path d={Array.from({ length: Math.floor((eaves - ridge) / 5) }, (_, i) => `M20 ${ridge + 5 * (i + 1)}H168`).join('')} stroke={SLATE_DARK} strokeWidth={0.6} /><Path d={`M20 ${ridge - 1}H166.5V${ridge + 1.4}H20Z`} fill={SLATE_DARK} />
          <Path d={`M20 ${eaves + 3}H166V178H20Z`} fill={BRICK} /><Path d={courses(24, 160, eaves + 8, 172, 29)} stroke={BRICK_DARK} strokeWidth={1.1} opacity={0.7} /><Path d={courses(24, 160, eaves + 8, 172, 71)} stroke="#c39581" strokeWidth={1.1} opacity={0.6} />
          <Path d={`M167 ${ridge}H169V${eaves}H167Z`} fill={TRIM} /><Path d={`M18 ${eaves - 1}H170V${eaves + 3.4}H18Z`} fill={TRIM} /><Path d={`M20 ${eaves + 3.4}H166V${eaves + 6.4}H20Z`} fill={c.shadow} />
          <Path d="M20 168H166V178H20Z" fill={STONE_SHADE} /><Path d="M20 168H166V169.4H20Z" fill={STONE} />
          {tall ? <Path d="M20 30H166V33.6H20Z" fill={STONE} /> : null}
          <Path d={`M22 ${eaves + 4}V178M22 ${eaves + 40}h3M22 120h3`} stroke={SLATE_DARK} strokeWidth={3} />
          {/* The hall behind the door. */}
          <Path d="M60 150V72A17 17 0 0 1 94 72V150Z" fill="#efd4a4" /><Path d="M60 136H94V150H60Z" fill="#c79f78" /><Path d="M94 150V96L88 100V108L82 112V120L76 124V132L72 136V150Z" fill="#d9b88c" /><Path d="M72 126L92 88" stroke={c.woodDeep} strokeWidth={1.4} />
        </G></Ink>
        <Live a={p} origin={on(60, 150)} pose={(v) => { 'worklet'; const t = span(v, 0.3, 0.92); return { ry: 6 + 58 * t + ring(v, 0.9, 1, 4) * 3 }; }}>
          <Ink><G transform={here}>
            <Path d="M60 73.5H94V150H60Z" fill={c.pine} /><Path d="M63.5 78H75V101H63.5ZM79 78H90.5V101H79ZM63.5 114H75V144H63.5ZM79 114H90.5V144H79Z" fill="#3d6f5f" /><Path d="M63.5 78H75V79.4H63.5ZM79 78H90.5V79.4H79ZM63.5 114H75V115.4H63.5ZM79 114H90.5V115.4H79Z" fill="#20463a" />
            <Path d="M70.5 105H83.5V109H70.5Z" fill="#d9b36c" /><Circle cx={77} cy={88} r={2} fill="none" stroke="#d9b36c" strokeWidth={1.2} /><Circle cx={90.5} cy={108} r={1.5} fill="#e6c684" />
          </G></Ink>
        </Live>
        <Ink><G transform={here}>
          {/* Fanlight and stone doorcase. */}
          <Path d="M60 72A17 17 0 0 1 94 72Z" fill="#f0d9a6" /><Path d="M77 72V55M77 72L65 60M77 72L89 60M69 72A8 8 0 0 1 85 72" stroke={TRIM} strokeWidth={1.1} fill="none" /><Path d="M59 71.2H95V74H59Z" fill={TRIM} />
          <Path d="M53 150V72A24 24 0 0 1 101 72V150H94.5V72A17.5 17.5 0 0 0 59.5 72V150Z" fill={STONE} /><Path d="M53 72H60M94 72H101" stroke={STONE_SHADE} strokeWidth={1.4} /><Path d="M74 48.5L73 57H81L80 48.5Z" fill={TRIM} /><Path d="M94.5 150V72A17.5 17.5 0 0 0 92 63L93.5 62A19 19 0 0 1 96 72V150Z" fill={c.shadow} />
          {/* The lamp in the front room, then daylight on the glass. */}
          <Path d="M114 84H146V136H114Z" fill="#e8c78f" /><Path d="M114 84H121Q120 112 114 128ZM146 84H139Q140 112 146 128Z" fill="#c9a06f" /><Path d="M126 120L128.5 112H134.5L137 120ZM131 120H132V136H131Z" fill="#a2573d" />
        </G></Ink>
        <Live a={p} origin={on(130, 110)} pose={(v) => { 'worklet'; return { o: 0.86 * span(v, 0.35, 0.95) }; }}><Ink><G transform={here}><Path d="M114 84H146V136H114Z" fill="#9fb6bb" /><Path d="M114 118L146 92V104L114 131Z" fill="#dfe5da" /></G></Ink></Live>
        <Ink><G transform={here}>
          {tall ? [[64, 26], [117, 28]].map(([x, w]) => <G key={x}><Path d={`M${x} ${eaves + 18}H${x + w}V${eaves + 62}H${x}Z`} fill="#8fa7ae" /><Path d={`M${x} ${eaves + 46}L${x + w} ${eaves + 24}V${eaves + 34}L${x} ${eaves + 57}Z`} fill="#c9d5cf" /><Path d={`M${x} ${eaves + 18}H${x + w}V${eaves + 27}H${x}Z`} fill={TRIM} opacity={0.85} /><Sash x={x} y={eaves + 18} w={w} h={44} /></G>) : null}
          <Sash x={114} y={84} w={32} h={52} />
          <Path d="M103.5 88H107V90H103.5ZM107 86V97" stroke={c.ink} strokeWidth={1} fill="none" /><Path d="M103.5 90L102.5 97H109.5L108.5 90Z" fill="#f4deb0" stroke={c.ink} strokeWidth={0.9} />
          <Path d="M-14 84H8V132H-14Z" fill="#8fa7ae" /><Sash x={-14} y={84} w={22} h={48} />
        </G></Ink>
        <Live a={p} origin={on(100, 178)} pose={(v) => { 'worklet'; return { o: 0.36 * (1 - span(v, 0.05, 0.95)) }; }}><Ink><G transform={here}><Path d={skyline} fill={DAWN} /></G></Ink></Live>
        {/* The lamps still lit before sunrise. */}
        <Live a={p} origin={on(106, 93)} pose={(v) => { 'worklet'; return { o: 1 - span(v, 0.3, 0.75) }; }}>
          <Ink><Defs><RadialGradient id="coverLamp" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#ffe1a0" stopOpacity={0.85} /><Stop offset="1" stopColor="#ffe1a0" stopOpacity={0} /></RadialGradient></Defs><G transform={here}><Circle cx={106} cy={93} r={19} fill="url(#coverLamp)" /><Circle cx={130} cy={114} r={34} fill="url(#coverLamp)" opacity={0.6} /><Path d="M114 84H146V136H114Z" fill="#ffd98e" opacity={0.4} /><Path d="M60 72A17 17 0 0 1 94 72Z" fill="#ffd98e" opacity={0.5} /></G></Ink>
        </Live>
        {/* The sun catches the end of the house. */}
        <Live a={p} origin={on(166, 178)} pose={(v) => { 'worklet'; return { o: span(v, 0.35, 1) }; }}><Ink><Defs><LinearGradient id="coverRim" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#f8dca2" stopOpacity={0} /><Stop offset="1" stopColor="#f8dca2" stopOpacity={0.42} /></LinearGradient></Defs><G transform={here}><Path d={`M118 ${eaves + 3}H166V178H118Z`} fill="url(#coverRim)" /><Path d={`M164.6 ${eaves + 3}H166V178H164.6ZM158.6 ${ridge - 10}H160V${ridge}H158.6Z`} fill="#fdebc0" /></G></Ink></Live>
      </Stand>

      {/* Steps up to the door, with iron rails. */}
      <Stand x={30} y={106} w={92} h={GROUND - 105} order={3}>
        <Ink><G transform="translate(-30 -106)">
          <Path d="M49 153H105V187H49Z" fill={STONE_SHADE} /><Path d="M51 149.5H103V153.5H51Z" fill={STONE} /><Path d="M48 159.5H106V163.5H48Z" fill={STONE} /><Path d="M45 169.5H109V174H45Z" fill={STONE} /><Path d="M45 174H109V180H45Z" fill={STONE_SHADE} /><Path d="M41.5 180H112.5V185H41.5Z" fill={STONE} /><Path d="M41.5 185H112.5V189H41.5Z" fill={STONE_SHADE} />
          <Path d="M51 153.5H103V155H51ZM48 163.5H106V165H48ZM45 174H109V175.5H45ZM41.5 185H112.5V186.3H41.5Z" fill={c.shadow} />
          <Path d="M64 147.5H90L91 150.4H63Z" fill="#7d6a52" />
          <Path d="M52 118L42 144V183M49.3 125V160M46.7 132V170M102 118L112 144V183M104.7 125V160M107.3 132V170M52 118V150M102 118V150" stroke={c.ink} strokeWidth={1.4} fill="none" strokeLinecap="round" /><Path d="M53 114.5Q51.5 119 42 144M101 114.5Q102.5 119 112 144" stroke={c.ink} strokeWidth={2.2} fill="none" strokeLinecap="round" /><Circle cx={42} cy={142.5} r={2.2} fill={c.ink} /><Circle cx={112} cy={142.5} r={2.2} fill={c.ink} />
        </G></Ink>
        <Live a={p} origin={[46, 60]} pose={(v) => { 'worklet'; return { o: 0.3 * (1 - span(v, 0.05, 0.95)) }; }}><Ink><G transform="translate(-30 -106)"><Path d="M51 149.5H103V153.5H105V159.5H106V165H109V180H112.5V189H41.5V180H45V165H48V159.5H49V153.5H51Z" fill={DAWN} /></G></Ink></Live>
      </Stand>

      {/* The bag and the bicycle, with shadows that shorten as the sun climbs. */}
      <Stand x={60} y={136} w={170} h={GROUND - 132} order={4}>
        <Live a={p} origin={[128, 51]} pose={(v) => { 'worklet'; return { sx: 1.55 - 0.55 * v, o: 0.4 + 0.6 * v }; }}><Ink><Path d="M154 51Q96 50 40 57 96 60 150 54Z" fill={c.shadow} /></Ink></Live>
        <Live a={p} origin={[80, 52]} pose={(v) => { 'worklet'; return { sx: 1.7 - 0.7 * v, o: 0.4 + 0.6 * v }; }}><Ink><Path d="M80 51Q50 50 26 55 50 58 78 53.5Z" fill={c.shadow} /></Ink></Live>
        <Ink><G transform="translate(84 2.5) scale(0.74)"><Bicycle /></G><G transform="translate(57 22.4) scale(0.68)"><Bag /></G></Ink>
        <Live a={p} origin={[67, 40]} pose={(v) => { 'worklet'; return { o: 0.28 * (1 - span(v, 0.05, 0.95)) }; }}><Ink><Path d="M57.7 34H76.7L75.7 51Q75.6 52.3 74.3 52.3H60.1Q58.8 52.3 58.7 51Z" fill={DAWN} /></Ink></Live>
      </Stand>

      {/* The line, from a hook on the wall to the tree. */}
      <Stand x={160} y={64} w={180} h={40} order={3} hinge="none">
        <Ink><G transform="translate(-160 -64)"><Path d={`M${LINE.x0} ${LINE.y0}Q${(LINE.x0 + LINE.x1) / 2} ${LINE.sag} ${LINE.x1} ${LINE.y1}`} stroke={c.inkSoft} strokeWidth={0.9} fill="none" /><Path d="M165 78H169.5" stroke={c.ink} strokeWidth={2} strokeLinecap="round" /><Path d="M327 71L342 70M327 73L342 72" stroke={c.inkSoft} strokeWidth={1.1} /></G></Ink>
      </Stand>
      <Hung x={179} y={lineY(205) - 2} w={52} h={46} order={5} phase={0} p={p}>
        <Ink><Path d="M0 -2Q26 5 52 3L51 43Q38 46 27 43.5T1 42Z" fill="#eef0e8" /><Path d="M10 0Q8 22 11 43M24 2.5Q27 20 23 43.5M40 3.5Q38 24 42 44.5" stroke="#d3d9d0" strokeWidth={1.3} fill="none" /><Pegs at={[[3, 0], [26, 2], [49, 3]]} /></Ink>
        <Live a={p} origin={[26, 0]} pose={(v) => { 'worklet'; return { o: 0.16 * (1 - span(v, 0.05, 0.6)) }; }}><Ink><Path d="M0 -2Q26 5 52 3L51 43Q38 46 27 43.5T1 42Z" fill={DAWN} /></Ink></Live>
        <Live a={p} origin={[26, 0]} pose={(v) => { 'worklet'; return { o: 0.55 * span(v, 0.2, 1) }; }}><Ink><Path d="M0 -2Q26 5 52 3L51 43Q38 46 27 43.5T1 42Z" fill="#fdeec8" /></Ink></Live>
        <Ink><Path d="M1.1 36.4Q14 39.6 27 38T51 37.6M1.1 38.8Q14 42 27 40.4T51 40" stroke={c.blue} strokeWidth={0.9} fill="none" /></Ink>
      </Hung>
      <Hung x={239} y={lineY(254)} w={30} h={36} order={6} phase={1.1} p={p}>
        <Ink><Path d="M7 0L12 -0.5Q15 2.5 18 -0.5L23 0 30 5.5 30.5 25 26 25.5 25 11.5V35Q15 37.5 5 35V11.5L4 25.5 -0.5 25 0 5.5Z" fill={c.blue} /><Path d="M25 11.5V35Q22 36 19 36.3 21 20 23 0L30 5.5 30.5 25 26 25.5Z" fill={c.shadow} /><Path d="M12 -0.5L15 4 18 -0.5M15 4V36.5" stroke={c.blueDeep} strokeWidth={0.9} fill="none" /><Path d="M18 11H23V16H18Z" fill="none" stroke={c.blueDeep} strokeWidth={0.7} /><Pegs at={[[5, 0.5], [25, 0.5]]} /></Ink>
      </Hung>
      <Hung x={277} y={lineY(285) - 1} w={16} h={26} order={7} phase={2} p={p}>
        <Ink><Path d="M0 0.5L16 -1V24L0 25.5Z" fill="#e4d3b2" /><Path d="M0 17.5L16 16V18L0 19.5ZM0 21L16 19.5V20.5L0 22ZM11 -0.5V24.4L16 24V-1Z" fill={c.rust} opacity={0.75} /><Pegs at={[[2, 0.5], [14, -0.8]]} /></Ink>
      </Hung>

      {/* The empty basket under the line. */}
      <Stand x={236} y={158} w={44} h={24} order={5}>
        <Live a={p} origin={[22, 22]} pose={(v) => { 'worklet'; return { sx: 1.6 - 0.6 * v, o: 0.4 + 0.6 * v }; }}><Ink><Path d="M30 21Q0 19 -22 25 4 28 32 23.5Z" fill={c.shadow} /></Ink></Live>
        <Ink><Path d="M2 7H40L37 22Q36.5 23.5 35 23.5H7Q5.5 23.5 5 22Z" fill={c.wood} /><Path d="M3 11.5H39M4 15.5H38M5 19.5H37M9 8L11 23M16 8L17 23M23 8V23M30 8L29 23M36 8L33.5 23" stroke={c.woodDeep} strokeWidth={0.7} /><Path d="M1 6H41V8.6H1Z" fill={c.woodDeep} /><Path d="M8 6Q14 1 21 4T36 6Z" fill="#eef0e8" /></Ink>
      </Stand>
      <Stand x={-LEFT} y={190} w={WIDE} h={44} order={2} hinge="none">
        <Ink><Path d="M0 44V9Q110 1 214 9T430 7 650 5V44Z" fill="#7f9b72" /><Sides left={9} right={5} to={44} fill="#7f9b72" /></Ink>
        <Live a={p} origin={[374, 20]} pose={(v) => { 'worklet'; return { o: 0.3 * (1 - v) }; }}><Ink><Path d="M0 44V9Q110 1 214 9T430 7 650 5V44Z" fill={DAWN} /><Sides left={9} right={5} to={44} fill={DAWN} /></Ink></Live>
      </Stand>
    </>
  );
}

export const cover: SceneDef = { Art, mood: { ...mood.sunrise, sky: '#cad7d8' }, skyAt1: '#f1e4c9', tab: { label: 'Raise the sun', from: 'Before sunrise', to: 'Morning. The sun is up and the front door is open' } };
