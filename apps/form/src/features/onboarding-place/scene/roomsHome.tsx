// At home: a sunny room with the window thrown open. The walls close in from the sides, the boards lay themselves,
// the window lands and the curtains drop.
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { edge, Flat, onFloor, Piece, shelf, soft, WORLD } from './roomsKit';
import { leaf, stems } from './roomsShapes';

/** A wide, low arch: the whole lake and both hills show between the curtains. */
const ARCH = 'C14 -288 100 -304 195 -304 C290 -304 376 -288 376 -250';
const SPRING = -250;
const linen = (p: Palette) => mix(p.wallLight, p.path, 0.42);
/** A colour a room can live with: the palette's own, taken down with stone. */
const quiet = (p: Palette, c: string, k = 0.45) => mix(c, p.stoneShade, k);
const paint = (p: Palette) => mix(p.wall, p.teal, 0.3);

/* ---------------- floor ---------------- */

const BOARDS = Array.from({ length: 37 }, (_, i) => 195 + (i - 18.5) * 29);
const STRIPS: readonly (readonly [number, number])[] = [[0, 36], [36, 88], [88, 170], [170, 300], [300, 500]];

function boards(p: Palette, id: string, y0: number, y1: number) {
  const lines = BOARDS.map((x) => `M${onFloor(x, y0).toFixed(1)} ${y0} L${onFloor(x, y1).toFixed(1)} ${y1}`).join('');
  const tint = BOARDS.filter((_, i) => i % 5 === 1 || i % 7 === 3).map((x) => `M${onFloor(x, y0).toFixed(1)} ${y0} H${onFloor(x + 29, y0).toFixed(1)} L${onFloor(x + 29, y1).toFixed(1)} ${y1} H${onFloor(x, y1).toFixed(1)} Z`).join('');
  const joints = BOARDS.map((x, i) => {
    const y = 14 + ((i * 37) % 97);
    return y > y0 && y < y1 ? `M${onFloor(x, y).toFixed(1)} ${y} H${onFloor(x + 29, y).toFixed(1)}` : '';
  }).join('');
  return (
    <>
      <Defs>
        <LinearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={120}>
          <Stop offset={0} stopColor={mix(p.floor, p.floorLine, 0.55)} /><Stop offset={0.3} stopColor={mix(p.floor, p.floorLine, 0.18)} /><Stop offset={1} stopColor={p.floor} />
        </LinearGradient>
        <LinearGradient id={`${id}l`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={150}>
          <Stop offset={0} stopColor={p.floorLine} stopOpacity={0.95} /><Stop offset={0.6} stopColor={p.floorLine} stopOpacity={0.6} /><Stop offset={1} stopColor={p.floorLine} stopOpacity={0.26} />
        </LinearGradient>
        <LinearGradient id={`${id}t`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={150}>
          <Stop offset={0} stopColor={p.floorLine} stopOpacity={0.3} /><Stop offset={1} stopColor={p.floorLine} stopOpacity={0.07} />
        </LinearGradient>
      </Defs>
      <Rect x={WORLD.x} y={y0} width={WORLD.w} height={y1 - y0 + 1} fill={`url(#${id}f)`} />
      {soft(p) ? <Path d={tint} fill={`url(#${id}t)`} /> : null}
      <Path d={lines} stroke={`url(#${id}l)`} strokeWidth={1.4} fill="none" />
      {joints ? <Path d={joints} stroke={`url(#${id}l)`} strokeWidth={1.3} fill="none" /> : null}
    </>
  );
}

/* ---------------- walls ---------------- */

function wall(p: Palette, id: string, right: boolean) {
  // Each half is drawn a little past its sheet, so no hairline shows where they meet.
  const d = right
    ? 'M184 -362 V-304 H195 C290 -304 376 -288 376 -250 V-62 H184 V-48 H650 V-362 Z'
    : 'M206 -362 V-304 H195 C100 -304 14 -288 14 -250 V-62 H206 V-48 H-260 V-362 Z';
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}w`} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={176} gradientTransform="translate(195 -182) scale(1.45 1)">
          <Stop offset={0.6} stopColor={mix(p.wallLight, p.wall, 0.75 * p.lamp)} /><Stop offset={1} stopColor={p.wall} />
        </RadialGradient>
      </Defs>
      <Path d={d} fill={soft(p) ? `url(#${id}w)` : p.wall} />
    </>
  );
}

const PANELS = Array.from({ length: 13 }, (_, i) => 2 + (i - 4) * 70);
/** Painted panelling along the foot of the wall, in one piece from side to side. */
function panelling(p: Palette) {
  return (
    <>
      <Rect x={WORLD.x} y={-52} width={WORLD.w} height={54} fill={paint(p)} />
      <Rect x={WORLD.x} y={-52} width={WORLD.w} height={3} fill={mix(paint(p), p.wallLight, 0.6)} />
      <Path d={PANELS.map((at) => `M${at} -43 H${at + 58} V-20 H${at} Z`).join('')} fill="none" stroke={mix(paint(p), p.inkSoft, 0.12)} strokeWidth={0.9} />
      <Rect x={WORLD.x} y={-12} width={WORLD.w} height={14} fill={mix(p.wallLight, p.wall, 0.3)} />
      <Path d={`M${WORLD.x} -12 h${WORLD.w}`} stroke={p.wallShade} strokeWidth={1.2} {...edge(p, 1.6)} />
      {shelf(p)}
    </>
  );
}

/* ---------------- window ---------------- */

function windowFrame(p: Palette, id: string) {
  const frame = mix(p.wallLight, p.wall, 0.1);
  const shade = mix(p.wallShade, p.wall, 0.15);
  const line = soft(p) ? shade : mix(p.wallShade, p.ink, 0.6);
  const e = edge(p, 1.6);
  const sash = (d: string, glass: string, key: string) => (
    <G key={key}>
      <Path d={glass} fill={p.lakeShine} opacity={0.24} />
      <Path d={d} fill="none" stroke={line} strokeWidth={7} strokeLinejoin="round" />
      <Path d={d} fill="none" stroke={frame} strokeWidth={4.6} strokeLinejoin="round" />
    </G>
  );
  return (
    <>
      <Defs>
        <LinearGradient id={`${id}s`} x1={0} y1={0} x2={0} y2={1}><Stop offset={0} stopColor={mix(p.wood, p.wallLight, 0.55)} /><Stop offset={1} stopColor={mix(p.wood, p.wallLight, 0.25)} /></LinearGradient>
      </Defs>
      {/* the thickness of the wall, then the painted frame */}
      <Path d={`M14 -62 V${SPRING} ${ARCH} V-62`} fill="none" stroke={shade} strokeWidth={15} />
      <Path d="M12 -62 V-250 C12 -291 99 -307 195 -307 C291 -307 378 -291 378 -250 V-62" fill="none" stroke={frame} strokeWidth={8} />
      {p.look === 'clear' ? <Path d="M21 -62 V-250 C21 -283 104 -297 195 -297 C286 -297 369 -283 369 -250 V-62" fill="none" {...e} /> : null}
      {/* the fixed arch above, and two sashes folded back into the room */}
      <Path d="M18 -250 H372 M134 -250 C134 -270 137 -286 142 -298 M256 -250 C256 -270 253 -286 248 -298" stroke={line} strokeWidth={6} fill="none" />
      <Path d="M18 -251 H372 M134 -250 C134 -270 137 -286 142 -298 M256 -250 C256 -270 253 -286 248 -298" stroke={frame} strokeWidth={4} fill="none" />
      {sash('M20 -245 L33 -252 V-54 L20 -64 Z M20 -150 L33 -151', 'M20 -245 L33 -252 V-54 L20 -64 Z', 'l')}
      {sash('M370 -245 L357 -252 V-54 L370 -64 Z M370 -150 L357 -151', 'M370 -245 L357 -252 V-54 L370 -64 Z', 'r')}
      {/* a deep sill to put things on */}
      <Path d="M14 -71 H376 L394 -58 H-4 Z" fill={`url(#${id}s)`} />
      <Path d="M-2 -58 H392 a3 3 0 0 1 3 3 v2 a4 4 0 0 1 -4 4 H-1 a4 4 0 0 1 -4 -4 v-2 a3 3 0 0 1 3 -3 Z" fill={mix(p.wood, p.wallLight, 0.12)} {...e} />
      <Path d="M6 -49 H384 L378 -43 H12 Z" fill={p.shadow} opacity={0.12} />
    </>
  );
}

/** Slim curtains drawn right back, so they frame the view and hide none of it. */
function curtain(p: Palette, id: string) {
  const cloth = linen(p);
  const fold = mix(cloth, p.clay, 0.3);
  return (
    <>
      <Defs>
        <LinearGradient id={`${id}c`} x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={mix(cloth, p.clay, 0.2)} /><Stop offset={0.45} stopColor={cloth} /><Stop offset={1} stopColor={mix(cloth, p.wallLight, 0.5)} /></LinearGradient>
      </Defs>
      <G transform="translate(-42.5 0) scale(0.75 1)">
      <Path d="M38 -312 H100 C98 -252 76 -196 57 -156 C62 -112 68 -64 70 -10 C58 -5 46 -8 36 -6 C37 -60 39 -110 40 -156 C37 -210 38 -262 38 -312 Z" fill={`url(#${id}c)`} {...edge(p)} />
      <Path d="M50 -311 C50 -250 47 -200 45 -160 M66 -311 C65 -250 56 -200 49 -160 M83 -311 C80 -256 66 -200 53 -160 M45 -148 C46 -100 45 -60 44 -10 M50 -148 C54 -100 54 -60 54 -10 M54 -148 C59 -104 62 -60 63 -12" stroke={fold} strokeWidth={1.5} opacity={0.5} fill="none" strokeLinecap="round" />
      <Path d="M37 -161 C44 -155 52 -155 60 -161 L58 -149 C51 -144 45 -144 39 -149 Z" fill={mix(linen(p), p.clay, 0.42)} {...edge(p, 1.5)} />
      </G>
    </>
  );
}

function rod(p: Palette) {
  const rings = [-10, -1, 8, 17, 26];
  return (
    <>
      <Path d="M-20 -314 H410" stroke={p.trim} strokeWidth={3} strokeLinecap="round" />
      <Circle cx={-21} cy={-314} r={3.4} fill={p.trim} /><Circle cx={411} cy={-314} r={3.4} fill={p.trim} />
      <Path d={rings.map((x) => `M${x} -314 v5 M${390 - x} -314 v5`).join('')} stroke={mix(p.trim, p.wallLight, 0.3)} strokeWidth={1.6} strokeLinecap="round" />
    </>
  );
}

/* ---------------- lived-in things ---------------- */

const BLADES = [[-34, 25, 2.4], [-20, 32, 2.6], [-8, 37, 2.6], [5, 35, 2.6], [17, 30, 2.5], [31, 24, 2.3]] as const;
const FRONT = [[-27, 22, 2.4], [-13, 27, 2.5], [11, 26, 2.5], [25, 20, 2.3]] as const;
const SPRAY = { back: BLADES.map(([deg, long, wide]) => leaf(80.5 + deg * 0.12, -80, long, wide, deg)).join(''), front: FRONT.map(([deg, long, wide]) => leaf(80.5 + deg * 0.16, -80, long, wide, deg)).join('') };
/** Two books lying down and one small plant in a plain pot. */
function sillThings(p: Palette) {
  const e = edge(p, 1.2);
  const pot = mix(p.stone, p.wallLight, 0.4);
  return (
    <>
      <Path d="M97 -61 h25 v-4 h-25 Z" fill={quiet(p, p.teal)} {...e} /><Path d="M99 -65 h21 v-3.4 h-21 Z" fill={mix(linen(p), p.clay, 0.3)} {...e} />
      <Path d={SPRAY.back} fill={quiet(p, p.leafDeep, 0.12)} /><Path d={SPRAY.front} fill={quiet(p, p.leaf, 0.16)} {...edge(p, 0.8)} />
      <Path d="M71.4 -81 h18.2 l-2.2 20 h-13.8 Z" fill={pot} {...e} /><Path d="M83.6 -81 h6 l-2.2 20 h-5 Z" fill={p.shadow} opacity={0.08} />
      <Path d="M71 -81.4 h19" stroke={mix(pot, p.shadow, 0.18)} strokeWidth={1.3} />
    </>
  );
}

function tableLamp(p: Palette, id: string) {
  const on = p.lamp;
  const shade = mix(mix(linen(p), p.clay, 0.12), p.sun, on * 0.8);
  const body = quiet(p, p.teal, 0.35);
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx={322} cy={-120} r={112}>
          <Stop offset={0} stopColor={p.marigold} stopOpacity={0.55 * on} /><Stop offset={0.4} stopColor={p.marigold} stopOpacity={0.2 * on} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {on > 0.02 ? <Circle cx={322} cy={-120} r={112} fill={`url(#${id}g)`} /> : null}
      <Path d="M322 -110 V-92" stroke={p.trim} strokeWidth={1.8} />
      <Path d="M320 -93 H324 C325 -86 329.4 -82 329.4 -74 C329.4 -68 327 -64 325.6 -62.4 H318.4 C317 -64 314.6 -68 314.6 -74 C314.6 -82 319 -86 320 -93 Z" fill={body} {...edge(p, 1.2)} />
      <Path d="M316.4 -61.4 H327.6" stroke={mix(body, p.shadow, 0.4)} strokeWidth={1.6} />
      <Path d="M313.4 -132 H330.6 L337.6 -106 H306.4 Z" fill={shade} strokeLinejoin="round" {...edge(p, 1.2)} />
      <Path d="M306.8 -107.4 H337.2" stroke={mix(shade, p.clay, 0.22)} strokeWidth={1.1} />
    </>
  );
}

const SHELVES = [-248, -192, -136, -80] as const;
const LEAN = [0, 1, 2, 3, 4, 5, 6] as const;
/** A tall bookcase, half full, in the colours of cloth and card. */
function bookcase(p: Palette) {
  const tones = [quiet(p, p.teal, 0.4), mix(linen(p), p.clay, 0.28), quiet(p, p.leafDeep, 0.4), linen(p), quiet(p, p.clay, 0.4), quiet(p, p.stone, 0.4)];
  const inside = mix(p.woodShade, p.shadow, 0.3);
  // Upright books from the left of a shelf: thin ones, all a little different in height.
  const row = (y: number, from: number, n: number, seed: number) => LEAN.slice(0, n).map((i) => {
    const h = 27 + ((i * 7 + seed * 5) % 11);
    const w = 4.4 + ((i * 3 + seed) % 3) * 1.3;
    return <Rect key={`${y}${i}`} x={from + i * 7.4} y={y - h} width={w + 1} height={h} rx={0.6} fill={tones[(i * 2 + seed) % tones.length]} />;
  });
  const few = soft(p) ? 1 : 0;
  return (
    <>
      <Path d="M-122 -255 a3 3 0 0 1 3 -3 h102 a3 3 0 0 1 3 3 V4 H-122 Z" fill={p.wood} {...edge(p)} />
      {SHELVES.map((y) => <Rect key={y} x={-117} y={y} width={98} height={50} fill={inside} opacity={0.72} />)}
      {row(-198, -113, 5 + few, 1)}{row(-142, -86, 5 + few, 2)}{row(-86, -113, 4 + few, 3)}{row(-30, -98, 5 + few, 4)}
      <Path d="M-62 -198 h26 v-3.6 h-26 Z M-59 -201.6 h21 v-3.4 h-21 Z" fill={linen(p)} />
      <Path d="M-108 -142 C-112 -150 -108 -157 -105 -160 V-166 H-100 V-160 C-97 -157 -93 -150 -97 -142 Z" fill={mix(p.stone, p.wallLight, 0.3)} />
      <Path d="M-54 -86 h28 v-3.6 h-28 Z M-51 -89.6 h20 v-4 h-20 Z" fill={quiet(p, p.teal, 0.4)} />
      <Rect x={-117} y={-24} width={98} height={22} fill={mix(p.wood, p.wallLight, 0.14)} /><Path d="M-74 -13 h12" stroke={p.woodShade} strokeWidth={1.8} strokeLinecap="round" />
    </>
  );
}

/** A reading lamp and a slim armchair on tapered legs. */
function armchair(p: Palette, id: string) {
  const c = quiet(p, mix(p.leafDeep, p.teal, 0.4), 0.3);
  const e = edge(p, 1.6);
  const on = p.lamp;
  const shade = mix(mix(linen(p), p.clay, 0.12), p.sun, on * 0.75);
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx={418} cy={-196} r={120}><Stop offset={0} stopColor={p.marigold} stopOpacity={0.45 * on} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} /></RadialGradient>
      </Defs>
      {on > 0.02 ? <Circle cx={418} cy={-196} r={120} fill={`url(#${id}g)`} /> : null}
      <Path d="M418 -196 V8" stroke={p.trim} strokeWidth={2} /><Path d="M407 8.6 h22" stroke={p.trim} strokeWidth={2.6} strokeLinecap="round" />
      <Path d="M408 -224 h20 l8 30 h-36 Z" fill={shade} strokeLinejoin="round" {...e} />
      <Path d="M434 -14 L430 10 M508 -14 L512 10" stroke={p.woodShade} strokeWidth={3} strokeLinecap="round" />
      <Path d="M437 -98 C437 -104 441 -106 446 -106 H496 C501 -106 505 -104 505 -98 L508 -34 H434 Z" fill={c} {...e} />
      <Path d="M436 -44 H506 V-28 H436 Z" fill={mix(c, p.wallLight, 0.16)} {...e} />
      <Path d="M424 -62 h9 a3 3 0 0 1 3 3 V-12 H424 a3 3 0 0 1 -3 -3 V-59 a3 3 0 0 1 3 -3 Z M509 -62 h9 a3 3 0 0 1 3 3 V-15 a3 3 0 0 1 -3 3 H506 V-59 a3 3 0 0 1 3 -3 Z" fill={mix(c, p.shadow, 0.12)} {...e} />
      <Path d="M436 -28 H506 V-12 H436 Z" fill={mix(c, p.shadow, 0.2)} {...e} />
      <Path d="M449 -76 h27 a2 2 0 0 1 2 2 v28 h-31 v-28 a2 2 0 0 1 2 -2 Z" fill={linen(p)} {...e} />
    </>
  );
}

const OLIVE = stems([[391, -34, 402, -150, -10], [392, -34, 424, -126, -4], [390, -34, 374, -112, 2], [393, -34, 412, -98, 4], [391, -34, 388, -132, -5]], 11);
/** A young olive tree in a plain planter. */
function cornerPlant(p: Palette) {
  const pot = mix(p.stone, p.wallLight, 0.28);
  return (
    <>
      <Path d={OLIVE.wood} stroke={mix(p.woodShade, p.stoneShade, 0.35)} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <Path d={OLIVE.dark} fill={quiet(p, p.leafDeep, 0.16)} {...edge(p, 0.6)} /><Path d={OLIVE.light} fill={quiet(p, p.leaf, 0.28)} {...edge(p, 0.6)} />
      <Path d="M377 -36 H407 L403 7 H381 Z" fill={pot} strokeLinejoin="round" {...edge(p, 1.3)} />
      <Path d="M397 -36 H407 L403 7 H395 Z" fill={p.shadow} opacity={0.08} />
      <Path d="M376.6 -36.4 H407.4" stroke={mix(pot, p.shadow, 0.2)} strokeWidth={1.6} />
    </>
  );
}

/** One woven rug: a single quiet field with a fine border. */
function rug(p: Palette) {
  const field = mix(p.rug, p.floor, 0.3);
  const line = mix(p.rugLine, p.wallLight, 0.3);
  return (
    <>
      <Ellipse cx={195} cy={60} rx={169.5} ry={44} fill={p.shadow} opacity={0.12} />
      <Ellipse cx={195} cy={58} rx={168} ry={43} fill={field} {...edge(p, 1.6)} />
      <Ellipse cx={195} cy={58} rx={157} ry={39.6} fill="none" stroke={line} strokeWidth={2.2} />
      <Ellipse cx={195} cy={58} rx={150} ry={37.4} fill="none" stroke={line} strokeWidth={0.8} opacity={0.8} />
      {soft(p) ? <Ellipse cx={195} cy={58} rx={150} ry={37.4} fill={mix(field, p.rugLine, 0.16)} opacity={0.55} /> : null}
    </>
  );
}

function sunOnFloor(p: Palette, id: string) {
  const day = Math.max(0, 1 - p.lamp * 2.6);
  if (day <= 0.02 || !soft(p)) return null;
  const quad = (a: number, b: number) => {
    const at = (x: number, y: number) => `${(onFloor(x, y) + y * 0.3).toFixed(1)} ${y}`;
    return `M${at(a, 6)} L${at(b, 6)} L${at(b, 128)} L${at(a, 128)} Z`;
  };
  return (
    <>
      <Defs>
        <LinearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1={0} y1={6} x2={0} y2={126}><Stop offset={0} stopColor={p.sun} stopOpacity={0.3 * day} /><Stop offset={0.6} stopColor={p.glow} stopOpacity={0.2 * day} /><Stop offset={1} stopColor={p.glow} stopOpacity={0} /></LinearGradient>
      </Defs>
      <Path d={quad(38, 344)} fill={`url(#${id}b)`} />
    </>
  );
}

/* ---------------- the room ---------------- */

export function HomeRoom() {
  return (
    <>
      <Flat box={{ x: WORLD.x, y: 498, w: WORLD.w, h: WORLD.down - 498 }} way={{ at: [0, 0.3], y: 300 }} color={(p) => p.floor} />
      {[...STRIPS].reverse().map(([y0, y1], i) => (
        <Piece key={y0} box={{ x: WORLD.x, y: y0, w: WORLD.w, h: y1 - y0 + 1 }} way={{ at: [0.04 + i * 0.07, 0.4 + i * 0.07], x: i % 2 ? 700 : -700 }}>
          {(p, id) => boards(p, id, y0, y1)}
        </Piece>
      ))}
      <Flat box={{ x: WORLD.x, y: WORLD.up, w: 456, h: -360 - WORLD.up }} way={{ at: [0.08, 0.5], x: -400 }} color={(p) => p.wall} />
      <Flat box={{ x: 194, y: WORLD.up, w: 456, h: -360 - WORLD.up }} way={{ at: [0.08, 0.5], x: 400 }} color={(p) => p.wall} />
      <Piece box={{ x: WORLD.x, y: -362, w: 456, h: 314 }} way={{ at: [0.08, 0.5], x: -400 }}>{(p, id) => wall(p, id, false)}</Piece>
      <Piece box={{ x: 194, y: -362, w: 456, h: 314 }} way={{ at: [0.08, 0.5], x: 400 }}>{(p, id) => wall(p, id, true)}</Piece>
      <Piece box={{ x: WORLD.x, y: -52, w: WORLD.w, h: 54 }} way={{ at: [0.16, 0.56], sy: 0, origin: [0.5, 1] }}>{panelling}</Piece>
      <Piece box={{ x: -144, y: -262, w: 124, h: 268 }} way={{ at: [0.4, 0.8], x: -160 }}>{(p) => <G transform="translate(-14 0)">{bookcase(p)}</G>}</Piece>
      <Piece box={{ x: -8, y: -316, w: 406, h: 276 }} way={{ at: [0.36, 0.78], y: -420, ease: 'drop' }}>{windowFrame}</Piece>
      <Piece box={{ x: -30, y: -322, w: 450, h: 16 }} way={{ at: [0.56, 0.78], sx: 0.02, ease: 'back' }}>{rod}</Piece>
      <Piece box={{ x: -20, y: -314, w: 56, h: 312 }} way={{ at: [0.64, 1], sy: 0.02, sx: 0.7, origin: [0.1, 0], ease: 'back' }} sway={{ skew: 0.9, sx: 0.035, phase: 0.1, gust: 6 }}>{curtain}</Piece>
      <Mirrored />
      <Piece box={{ x: 30, y: -120, w: 76, h: 62 }} way={{ at: [0.72, 0.98], y: -16, fade: true }}>{(p) => <G transform="translate(-20 0)">{sillThings(p)}</G>}</Piece>
      <Piece box={{ x: 230, y: -230, w: 228, h: 172 }} way={{ at: [0.76, 1], y: -14, fade: true }}>{(p, id) => <G transform="translate(22 0)">{tableLamp(p, id)}</G>}</Piece>
      <Piece box={{ x: 296, y: -318, w: 244, h: 336 }} way={{ at: [0.44, 0.84], x: 170 }}>{armchair}</Piece>
      <Piece box={{ x: 356, y: -166, w: 84, h: 176 }} way={{ at: [0.62, 1], y: 10, fade: true, origin: [0.42, 1] }} sway={{ turn: 0.35, phase: 0.8, gust: 3 }}>{cornerPlant}</Piece>
      <Piece box={{ x: 20, y: 10, w: 350, h: 98 }} way={{ at: [0.5, 0.86], sx: 0.4, sy: 0.4, fade: true }}>{rug}</Piece>
      <Piece box={{ x: -80, y: 6, w: 520, h: 126 }} way={{ at: [0.7, 1], fade: true, y: -20 }}>{sunOnFloor}</Piece>
    </>
  );
}

function Mirrored() {
  return (
    <Piece box={{ x: 354, y: -314, w: 56, h: 312 }} way={{ at: [0.68, 1], sy: 0.02, sx: 0.7, origin: [0.9, 0], ease: 'back' }} sway={{ skew: -0.8, sx: 0.03, phase: 0.62, gust: 6 }}>
      {(p, id) => <G transform="translate(390 0) scale(-1 1)">{curtain(p, id)}</G>}
    </Piece>
  );
}
