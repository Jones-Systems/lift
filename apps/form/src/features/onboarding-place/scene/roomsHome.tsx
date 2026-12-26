// At home: a sunny room with the window thrown open. The walls close in from the sides, the boards lay themselves,
// the window lands and the curtains drop.
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { edge, Flat, onFloor, Piece, soft, WORLD } from './roomsKit';

const ARCH = 'C52 -276 116 -304 195 -304 C274 -304 338 -276 338 -214';
const linen = (p: Palette) => mix(p.wallLight, p.marigold, 0.26);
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
    ? 'M184 -362 V-304 H195 C274 -304 338 -276 338 -214 V-62 H184 V-48 H650 V-362 Z'
    : 'M206 -362 V-304 H195 C116 -304 52 -276 52 -214 V-62 H206 V-48 H-260 V-362 Z';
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
      <Path d={PANELS.map((at) => `M${at + 5} -42 H${at + 37} a5 5 0 0 1 5 5 V-20 H${at} V-37 a5 5 0 0 1 5 -5 Z`).join('')} fill="none" stroke={mix(paint(p), p.inkSoft, 0.14)} strokeWidth={1.4} />
      <Rect x={WORLD.x} y={-12} width={WORLD.w} height={14} fill={mix(p.wallLight, p.wall, 0.3)} />
      <Path d={`M${WORLD.x} -12 h${WORLD.w}`} stroke={p.wallShade} strokeWidth={1.2} {...edge(p, 1.6)} />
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
      <Path d={`M52 -62 V-214 ${ARCH} V-62`} fill="none" stroke={shade} strokeWidth={15} />
      <Path d={`M50 -62 V-214 C50 -278 115 -307 195 -307 C275 -307 340 -278 340 -214 V-62`} fill="none" stroke={frame} strokeWidth={8} />
      {p.look === 'clear' ? <Path d={`M59 -62 V-214 C59 -272 121 -297 195 -297 C269 -297 331 -272 331 -214 V-62`} fill="none" {...e} /> : null}
      {/* the fixed arch above, and two sashes thrown open into the room */}
      <Path d="M56 -214 H334 M147 -214 C147 -250 151 -280 158 -300 M243 -214 C243 -250 239 -280 232 -300" stroke={line} strokeWidth={6} fill="none" />
      <Path d="M56 -215 H334 M147 -214 C147 -250 151 -280 158 -300 M243 -214 C243 -250 239 -280 232 -300" stroke={frame} strokeWidth={4} fill="none" />
      {sash('M60 -209 L88 -219 V-52 L60 -64 Z M60 -138 L88 -138', 'M60 -209 L88 -219 V-52 L60 -64 Z', 'l')}
      {sash('M330 -209 L302 -219 V-52 L330 -64 Z M330 -138 L302 -138', 'M330 -209 L302 -219 V-52 L330 -64 Z', 'r')}
      {/* a deep sill to put things on */}
      <Path d="M52 -71 H338 L356 -58 H34 Z" fill={`url(#${id}s)`} />
      <Path d="M36 -58 H354 a3 3 0 0 1 3 3 v2 a4 4 0 0 1 -4 4 H37 a4 4 0 0 1 -4 -4 v-2 a3 3 0 0 1 3 -3 Z" fill={mix(p.wood, p.wallLight, 0.12)} {...e} />
      <Path d="M44 -49 H346 L340 -43 H50 Z" fill={p.shadow} opacity={0.12} />
    </>
  );
}

function curtain(p: Palette, id: string) {
  const cloth = linen(p);
  const fold = mix(cloth, p.clay, 0.3);
  return (
    <>
      <Defs>
        <LinearGradient id={`${id}c`} x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={mix(cloth, p.clay, 0.2)} /><Stop offset={0.45} stopColor={cloth} /><Stop offset={1} stopColor={mix(cloth, p.wallLight, 0.5)} /></LinearGradient>
      </Defs>
      <Path d="M38 -312 H100 C98 -252 76 -196 57 -156 C62 -112 68 -64 70 -10 C58 -5 46 -8 36 -6 C37 -60 39 -110 40 -156 C37 -210 38 -262 38 -312 Z" fill={`url(#${id}c)`} {...edge(p)} />
      <Path d="M50 -311 C50 -250 47 -200 45 -160 M66 -311 C65 -250 56 -200 49 -160 M83 -311 C80 -256 66 -200 53 -160 M45 -148 C46 -100 45 -60 44 -10 M50 -148 C54 -100 54 -60 54 -10 M54 -148 C59 -104 62 -60 63 -12" stroke={fold} strokeWidth={2} opacity={0.7} fill="none" strokeLinecap="round" />
      <Path d="M37 -161 C44 -155 52 -155 60 -161 L58 -149 C51 -144 45 -144 39 -149 Z" fill={p.coral} {...edge(p, 1.5)} />
    </>
  );
}

function rod(p: Palette) {
  return (
    <>
      <Path d="M32 -314 H358" stroke={p.trim} strokeWidth={4.5} strokeLinecap="round" />
      <Circle cx={31} cy={-314} r={5.4} fill={p.trim} /><Circle cx={359} cy={-314} r={5.4} fill={p.trim} />
      <Path d="M42 -314 v5 M54 -314 v5 M66 -314 v5 M78 -314 v5 M90 -314 v5 M348 -314 v5 M336 -314 v5 M324 -314 v5 M312 -314 v5 M300 -314 v5" stroke={p.marigold} strokeWidth={3} strokeLinecap="round" />
    </>
  );
}

/* ---------------- lived-in things ---------------- */

function sillThings(p: Palette) {
  const e = edge(p, 1.5);
  return (
    <>
      {/* two books lying down, and a plant that has outgrown its pot */}
      <Path d="M92 -61 h27 a2 2 0 0 0 0 -6 h-27 Z" fill={p.teal} {...e} /><Path d="M96 -62 h20 v-4 h-20 Z" fill={p.wallLight} opacity={0.8} />
      <Path d="M94 -67 h23 a2 2 0 0 0 0 -6 h-23 Z" fill={p.coral} {...e} />
      <Path d="M99 -73 h13 l-2 -11 h-9 Z" transform="translate(-31 11)" fill="none" />
      <Path d="M78 -82 C70 -94 60 -96 56 -90 C60 -84 70 -80 78 -80 M79 -84 C74 -102 66 -110 60 -106 C60 -96 70 -86 79 -82 M81 -84 C80 -104 84 -116 91 -114 C94 -104 88 -90 82 -82 M82 -82 C90 -96 100 -98 103 -92 C100 -84 90 -80 82 -80" fill={p.leaf} {...e} />
      <Path d="M80 -82 C78 -96 76 -106 73 -112 C68 -104 72 -90 79 -81 M82 -82 C86 -92 94 -104 99 -106 C102 -98 92 -86 83 -81" fill={p.leafDeep} />
      <Path d="M69 -82 h23 l-3.4 19 a3 3 0 0 1 -3 2.4 h-10.2 a3 3 0 0 1 -3 -2.4 Z" fill={p.clay} {...e} /><Path d="M67.5 -84 h26 a1.5 1.5 0 0 1 1.5 1.5 v3 h-29 v-3 a1.5 1.5 0 0 1 1.5 -1.5 Z" fill={mix(p.clay, p.wallLight, 0.25)} />
    </>
  );
}

function tableLamp(p: Palette, id: string) {
  const on = p.lamp;
  const shade = mix(mix(p.wallLight, p.coral, 0.25), p.sun, on * 0.75);
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx={322} cy={-116} r={112}>
          <Stop offset={0} stopColor={p.marigold} stopOpacity={0.62 * on} /><Stop offset={0.4} stopColor={p.marigold} stopOpacity={0.24 * on} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {on > 0.02 ? <Circle cx={322} cy={-116} r={112} fill={`url(#${id}g)`} /> : null}
      <Path d="M322 -104 V-86" stroke={p.trim} strokeWidth={3} />
      <Path d="M322 -88 C334 -88 338 -78 334 -70 C332 -65 330 -62 328 -61 H316 C314 -62 312 -65 310 -70 C306 -78 310 -88 322 -88 Z" fill={p.teal} {...edge(p, 1.5)} />
      <Path d="M314 -80 C313 -75 314 -70 316 -67" stroke={p.wallLight} strokeWidth={2} opacity={0.5} fill="none" strokeLinecap="round" />
      <Path d="M311 -128 H333 L344 -102 C330 -98 314 -98 300 -102 Z" fill={shade} {...edge(p, 1.5)} />
      <Path d="M300 -102 C314 -98 330 -98 344 -102" stroke={p.coral} strokeWidth={2} fill="none" />
    </>
  );
}

function clock(p: Palette) {
  return (
    <>
      <Circle cx={18} cy={-268} r={14} fill={p.wood} {...edge(p, 1.5)} />
      <Circle cx={18} cy={-268} r={11} fill={p.wallLight} />
      <Path d="M18 -268 V-275 M18 -268 L23 -265" stroke={p.ink} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx={18} cy={-268} r={1.6} fill={p.coral} />
    </>
  );
}

function bookcase(p: Palette) {
  const tones = [p.coral, p.teal, p.marigold, p.leafDeep, p.clay, p.stone, p.hillMid];
  const row = (y: number, from: number, n: number, seed: number) => Array.from({ length: n }, (_, i) => {
    const h = 28 + ((i * 7 + seed * 5) % 13);
    const w = 6 + ((i * 3 + seed) % 4);
    return <Rect key={`${y}${i}`} x={from + i * 10} y={y - h} width={w + 1.6} height={h} rx={1.4} fill={tones[(i * 2 + seed) % tones.length]} />;
  });
  return (
    <>
      <Path d="M-122 -250 a8 8 0 0 1 8 -8 h92 a8 8 0 0 1 8 8 V4 H-122 Z" fill={p.wood} {...edge(p)} />
      {[-248, -192, -136, -80].map((y) => <Rect key={y} x={-115} y={y} width={94} height={48} rx={3} fill={mix(p.woodShade, p.shadow, 0.2)} opacity={0.75} />)}
      {soft(p) ? <>{row(-200, -112, 6, 1)}{row(-144, -84, 6, 2)}{row(-88, -112, 5, 3)}{row(-32, -100, 7, 4)}</> : <>{row(-200, -112, 4, 1)}{row(-144, -74, 4, 2)}{row(-88, -112, 3, 3)}{row(-32, -100, 5, 4)}</>}
      <Path d="M-46 -200 c-2 -12 2 -20 8 -20 s10 8 8 20 Z" fill={p.wallLight} />
      <Path d="M-107 -144 v-16 h16 v16 Z" fill={p.marigold} opacity={0.9} /><Path d="M-56 -88 a12 12 0 1 1 22 0 Z" fill={p.leaf} />
      <Rect x={-115} y={-24} width={94} height={20} rx={3} fill={mix(p.wood, p.wallLight, 0.2)} /><Circle cx={-68} cy={-14} r={2.4} fill={p.woodShade} />
    </>
  );
}

function armchair(p: Palette, id: string) {
  const c = mix(p.leaf, p.teal, 0.45);
  const e = edge(p);
  const on = p.lamp;
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx={418} cy={-196} r={120}><Stop offset={0} stopColor={p.marigold} stopOpacity={0.5 * on} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} /></RadialGradient>
      </Defs>
      {on > 0.02 ? <Circle cx={418} cy={-196} r={120} fill={`url(#${id}g)`} /> : null}
      <Path d="M418 -190 V8 M404 9 h28" stroke={p.trim} strokeWidth={4} strokeLinecap="round" />
      <Path d="M406 -224 h24 l12 34 c-16 5 -32 5 -48 0 Z" fill={mix(mix(p.wallLight, p.marigold, 0.4), p.sun, on * 0.7)} {...e} />
      <Path d="M430 6 l-3 12 M508 6 l3 12" stroke={p.woodShade} strokeWidth={6} strokeLinecap="round" />
      <Path d="M432 -96 C434 -112 446 -116 470 -116 C494 -116 506 -112 508 -96 L512 -20 H428 Z" fill={c} {...e} />
      <Path d="M438 -40 h64 a6 6 0 0 1 6 6 v24 h-76 v-24 a6 6 0 0 1 6 -6 Z" fill={mix(c, p.wallLight, 0.22)} {...e} />
      <Path d="M418 -46 c0 -10 20 -10 20 0 V8 H424 c-4 0 -6 -3 -6 -6 Z M502 -46 c0 -10 20 -10 20 0 V2 c0 4 -2 6 -6 6 H502 Z" fill={mix(c, p.shadow, 0.14)} {...e} />
      <Path d="M448 -74 l28 -6 6 28 -28 6 Z" fill={p.marigold} {...e} />
    </>
  );
}

function cornerPlant(p: Palette) {
  const e = edge(p, 1.5);
  const leaf = (d: string, c: string, i: number) => <Path key={i} d={d} fill={c} {...e} />;
  return (
    <>
      {[
        'M390 -36 C372 -60 352 -66 346 -58 C350 -42 372 -34 390 -34 Z', 'M391 -38 C382 -76 364 -94 354 -90 C352 -72 370 -48 390 -36 Z',
        'M392 -38 C390 -84 398 -112 408 -112 C414 -92 406 -58 394 -36 Z', 'M394 -36 C404 -66 424 -80 434 -74 C434 -58 414 -42 395 -34 Z', 'M394 -34 C414 -50 434 -50 440 -42 C432 -32 412 -30 395 -32 Z',
      ].map((d, i) => leaf(d, i % 2 ? p.leaf : p.leafDeep, i))}
      <Path d="M391 -38 C382 -60 370 -76 360 -84 M393 -38 C394 -64 400 -90 407 -104 M394 -36 C406 -52 420 -64 430 -70" stroke={mix(p.leaf, p.wallLight, 0.4)} strokeWidth={1.4} fill="none" />
      <Path d="M372 -36 H412 L407 4 a5 5 0 0 1 -5 4 H382 a5 5 0 0 1 -5 -4 Z" fill={p.clay} {...e} />
      <Path d="M375 -22 l3 26 a5 5 0 0 0 4 4 h5 L383 -36 h-9 Z" fill={p.shadow} opacity={0.14} />
    </>
  );
}

function rug(p: Palette) {
  const ring = (k: number, color: string, i: number) => <Ellipse key={i} cx={195} cy={58} rx={168 * k} ry={43 * k} fill={color} />;
  const light = mix(p.rugLine, p.wallLight, 0.35);
  return (
    <>
      <Ellipse cx={195} cy={61} rx={171} ry={45} fill={p.shadow} opacity={0.16} />
      {ring(1, p.rug, 0)}{ring(0.9, light, 1)}{ring(0.82, p.rug, 2)}
      {soft(p) ? <>{ring(0.62, mix(p.rug, p.marigold, 0.45), 3)}{ring(0.55, mix(p.rug, p.rugLine, 0.55), 4)}</> : ring(0.6, light, 3)}
      {soft(p) ? <Ellipse cx={195} cy={58} rx={158} ry={40} fill="none" stroke={p.rug} strokeWidth={1.2} strokeDasharray="5 5" opacity={0.6} /> : null}
    </>
  );
}

function sunOnFloor(p: Palette, id: string) {
  const day = Math.max(0, 1 - p.lamp * 2.6);
  if (day <= 0.02 || !soft(p)) return null;
  const quad = (a: number, b: number, y0: number, y1: number) => {
    const at = (x: number, y: number) => `${(onFloor(x, y) + y * 0.34).toFixed(1)} ${y}`;
    return `M${at(a, y0)} L${at(b, y0)} L${at(b, y1)} L${at(a, y1)} Z`;
  };
  return (
    <>
      <Defs>
        <LinearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1={0} y1={6} x2={0} y2={132}><Stop offset={0} stopColor={p.sun} stopOpacity={0.5 * day} /><Stop offset={0.6} stopColor={p.glow} stopOpacity={0.36 * day} /><Stop offset={1} stopColor={p.glow} stopOpacity={0} /></LinearGradient>
      </Defs>
      <Path d={`${quad(94, 153, 8, 65)}${quad(157, 233, 8, 65)}${quad(237, 296, 8, 65)}${quad(97, 153, 68, 130)}${quad(157, 233, 68, 130)}${quad(237, 293, 68, 130)}`} fill={`url(#${id}b)`} />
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
      <Piece box={{ x: -130, y: -262, w: 124, h: 268 }} way={{ at: [0.4, 0.8], x: -160 }}>{bookcase}</Piece>
      <Piece box={{ x: 28, y: -316, w: 334, h: 276 }} way={{ at: [0.36, 0.78], y: -420, ease: 'drop' }}>{windowFrame}</Piece>
      <Piece box={{ x: 24, y: -322, w: 342, h: 16 }} way={{ at: [0.56, 0.78], sx: 0.02, ease: 'back' }}>{rod}</Piece>
      <Piece box={{ x: 32, y: -314, w: 72, h: 312 }} way={{ at: [0.64, 1], sy: 0.02, sx: 0.7, origin: [0.1, 0], ease: 'back' }} sway={{ skew: 0.9, sx: 0.035, phase: 0.1 }}>{curtain}</Piece>
      <Mirrored />
      <Piece box={{ x: 0, y: -284, w: 36, h: 32 }} way={{ at: [0.74, 0.96], sx: 0, sy: 0, turn: -120, ease: 'back' }}>{clock}</Piece>
      <Piece box={{ x: 50, y: -120, w: 76, h: 62 }} way={{ at: [0.72, 0.98], y: -30, sy: 0.6, origin: [0.5, 1], ease: 'back', fade: true }}>{sillThings}</Piece>
      <Piece box={{ x: 208, y: -230, w: 228, h: 172 }} way={{ at: [0.76, 1], y: -18, sy: 0.7, origin: [0.5, 1], ease: 'back', fade: true }}>{tableLamp}</Piece>
      <Piece box={{ x: 296, y: -318, w: 244, h: 344 }} way={{ at: [0.44, 0.84], x: 170 }}>{armchair}</Piece>
      <Piece box={{ x: 340, y: -118, w: 106, h: 130 }} way={{ at: [0.62, 1], sx: 0.2, sy: 0, origin: [0.5, 1], ease: 'back' }} sway={{ turn: 0.7, phase: 0.45 }}>{cornerPlant}</Piece>
      <Piece box={{ x: 20, y: 10, w: 350, h: 98 }} way={{ at: [0.5, 0.86], sx: 0.15, sy: 0.15, turn: -16, ease: 'back' }}>{rug}</Piece>
      <Piece box={{ x: 60, y: 6, w: 330, h: 126 }} way={{ at: [0.7, 1], fade: true, y: -20 }}>{sunOnFloor}</Piece>
    </>
  );
}

function Mirrored() {
  return (
    <Piece box={{ x: 286, y: -314, w: 72, h: 312 }} way={{ at: [0.68, 1], sy: 0.02, sx: 0.7, origin: [0.9, 0], ease: 'back' }} sway={{ skew: 0.8, sx: 0.03, phase: 0.62 }}>
      {(p, id) => <G transform="translate(390 0) scale(-1 1)">{curtain(p, id)}</G>}
    </Piece>
  );
}
