// The terrace of the week: seven town houses, one per day, each drawn in its own 44 x 132 box on y = 132.
// A house is a front with its windows in rows (so lamps can come on floor by floor), a roof line and a chimney.
import { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { ReactNode } from 'react';
import type { DayKey } from '../model';
import { paint as c } from '../tokens';

export type Pane = readonly [x: number, y: number, w: number, h: number, shape?: 'arch' | 'round'];
export type House = Readonly<{
  /** Highest point, for the touch target. */
  crown: number;
  /** Where smoke leaves. */
  chimney: readonly [x: number, y: number];
  /** Windows from the ground floor up. */
  floors: readonly (readonly Pane[])[];
  /** The whole outline, for evening shade. */
  outline: string;
  Front: () => ReactNode;
}>;

const TRIM = '#f6efe0', SLATE = '#48626d', SLATE_DARK = '#3a515c', STONE = '#cfc4ad';
const BRICK = '#ae725a', STUCCO = '#eddfc5', SAGE = '#91ad99', OCHRE = '#d1ad73', DENIM = '#6f8f9f', CHALK = '#f4ecdc', TILE = '#9c5d45';

function Pots({ x, y, h, fill }: { x: number; y: number; h: number; fill: string }) {
  return <><Path d={`M${x - 5} ${y}H${x + 5}V${y + h}H${x - 5}Z`} fill={fill} /><Path d={`M${x + 1} ${y}H${x + 5}V${y + h}H${x + 1}Z`} fill={c.shadow} /><Path d={`M${x - 6} ${y - 2}H${x + 6}V${y + 1}H${x - 6}Z`} fill={TRIM} /><Path d={`M${x - 4} ${y - 7}H${x - 1}V${y - 2}H${x - 4}ZM${x + 1} ${y - 7}H${x + 4}V${y - 2}H${x + 1}Z`} fill={TILE} /></>;
}
/** A panelled door with a fanlight, a stone step and a brass knob. */
function Door({ x, w = 11, fill }: { x: number; w?: number; fill: string }) {
  const m = x + w / 2;
  return (
    <>
      <Path d={`M${x - 2} 129V101Q${x - 2} 95 ${m} 95T${x + w + 2} 101V129Z`} fill={TRIM} /><Path d={`M${x} 103Q${x} 97 ${m} 97T${x + w} 103Z`} fill="#fae3af" /><Path d={`M${x} 104.500H${x + w}V129H${x}Z`} fill={fill} />
      <Path d={`M${x + 1.8} 107H${m - 0.8}V115H${x + 1.8}ZM${m + 0.8} 107H${x + w - 1.8}V115H${m + 0.8}ZM${x + 1.8} 118H${m - 0.8}V126H${x + 1.8}ZM${m + 0.8} 118H${x + w - 1.8}V126H${m + 0.8}Z`} fill={c.shadow} />
      <Circle cx={x + w - 1.7} cy={116.5} r={0.9} fill={c.marigold} /><Path d={`M${x - 4} 128.500H${x + w + 4}V132H${x - 4}Z`} fill={STONE} />
    </>
  );
}
const plinth = <Path d="M0 125H44V132H0Z" fill={c.shadow} />;
const fall = <Path d="M39 132V64H44V132Z" fill={c.shadowSoft} />;

const HOUSES: Readonly<Record<DayKey, House>> = {
  // Brick, slate roof, one dormer.
  mon: {
    crown: 10, chimney: [35, 5], floors: [[[25, 101, 12, 17]], [[7, 75, 9, 14], [27, 75, 9, 14]], [[7, 53, 9, 14], [27, 53, 9, 14]]],
    outline: 'M0 132V46L6 24H28V12H42V46H44V132Z',
    Front: () => (
      <>
        <Pots x={35} y={14} h={18} fill={BRICK} /><Path d="M-1 46L6 24H38L45 46Z" fill={SLATE} /><Path d="M3 38H41M5 31H39" stroke={SLATE_DARK} strokeWidth={0.9} />
        <Path d="M14 44V31L20 25 26 31V44Z" fill={TRIM} /><Path d="M12 32L20 24 28 32" stroke={SLATE_DARK} strokeWidth={2.2} fill="none" /><Path d="M16.5 33H23.500V42H16.500Z" fill={SLATE_DARK} />
        <Path d="M0 46H44V132H0Z" fill={BRICK} />{fall}{plinth}
        <Path d="M4 58H6M18 62H25M38 57H41M4 80H6M18 85H25M38 82H42M3 104H5M21 122H24M39 108H42" stroke="#9a604a" strokeWidth={1.2} />
        <Path d="M-0.5 44H44.500V48.500H-0.500ZM0 93H44V95.500H0Z" fill={TRIM} /><Door x={7} fill={c.blueDeep} />
      </>
    ),
  },
  // Pale stucco with tall first-floor windows and an iron balcony.
  tue: {
    crown: 38, chimney: [9, 36], floors: [[[23, 101, 14, 18]], [[6, 70, 8, 19, 'arch'], [18, 70, 8, 19, 'arch'], [30, 70, 8, 19, 'arch']]],
    outline: 'M0 132V56H3V43H15V56H44V132Z',
    Front: () => (
      <>
        <Pots x={9} y={45} h={16} fill={STUCCO} /><Path d="M0 58H44V132H0Z" fill={STUCCO} />{fall}{plinth}
        <Path d="M-0.5 56H44.500V61H-0.500Z" fill={TRIM} /><Path d="M1 61H43V63H1Z" fill={c.shadow} /><Path d="M4 56V52H8V56M18 56V52H22V56M30 56V52H34V56" fill={TRIM} /><Path d="M2 51H42V53H2Z" fill={TRIM} />
        <Path d="M0 98H44M0 110H4M38 110H44M0 121H4M38 121H44" stroke="#dbcbac" strokeWidth={1.2} />
        <Door x={6} fill={c.pine} />
      </>
    ),
  },
  // Sage, with a neck gable.
  wed: {
    crown: 18, chimney: [38, 34], floors: [[[7, 101, 12, 17]], [[7, 79, 9, 13], [27, 79, 9, 13]], [[7, 58, 9, 13], [27, 58, 9, 13]], [[17.5, 36, 9, 12, 'arch']]],
    outline: 'M0 132V54Q9 52 11 40L13 32Q22 18 31 32L33 40Q35 52 44 54V132Z',
    Front: () => (
      <>
        <Pots x={38} y={43} h={18} fill={SAGE} />
        <Path d="M0 132V54Q9 52 11 40L13 32H31L33 40Q35 52 44 54V132Z" fill={SAGE} />{fall}{plinth}
        <Path d="M0 55.500Q10 53 12 40L14 31H30L32 40Q34 53 44 55.500L44 52Q37 50 35.5 40L33 29H11L8.5 40Q7 50 0 52Z" fill={TRIM} /><Path d="M11 30Q22 15 33 30Z" fill={TRIM} /><Path d="M16 28Q22 20 28 28Z" fill="#7e9b87" />
        <Path d="M0 74.500H44V76H0ZM0 95H44V97H0Z" fill="#7e9b87" /><Door x={26} fill={c.rustDeep} />
      </>
    ),
  },
  // Ochre, gable end to the street.
  thu: {
    crown: 32, chimney: [6, 38], floors: [[[6, 101, 15, 17]], [[7, 76, 9, 14], [27.5, 76, 9, 14]], [[17.5, 50, 9, 9, 'round']]],
    outline: 'M0 132V62L22 34 44 62V132Z',
    Front: () => (
      <>
        <Pots x={6} y={47} h={18} fill={TILE} />
        <Path d="M0 132V62L22 35 44 62V132Z" fill={OCHRE} />{fall}{plinth}
        <Path d="M-2 65L22 35 46 65" stroke={SLATE_DARK} strokeWidth={5} fill="none" strokeLinejoin="round" /><Path d="M1.5 67L22 41.5 42.5 67" stroke={TRIM} strokeWidth={1.6} fill="none" />
        <Path d="M0 69H44V71H0ZM0 95H44V97H0Z" fill="#bc9860" /><Door x={28} fill={c.tealDeep} />
      </>
    ),
  },
  // Denim blue under a mansard roof.
  fri: {
    crown: 14, chimney: [8, 9], floors: [[[25, 101, 12, 17]], [[7, 78, 9, 14], [27, 78, 9, 14]], [[7, 57, 9, 14], [27, 57, 9, 14]], [[9, 34, 7, 10, 'arch'], [28, 34, 7, 10, 'arch']]],
    outline: 'M0 132V50Q1 32 5 26H2V16H14V26H39Q43 32 44 50V132Z',
    Front: () => (
      <>
        <Pots x={8} y={18} h={14} fill={DENIM} /><Path d="M0 50Q1 32 6 26H38Q43 32 44 50Z" fill={SLATE} /><Path d="M5 25H39V28H5Z" fill={SLATE_DARK} />
        <Path d="M6.5 47V36Q6.5 31 12.5 31T18.5 36V47ZM25.5 47V36Q25.5 31 31.5 31T37.5 36V47Z" fill={TRIM} />
        <Path d="M0 50H44V132H0Z" fill={DENIM} />{fall}{plinth}<Path d="M-0.5 47H44.500V52H-0.500ZM0 95H44V97H0Z" fill={TRIM} /><Path d="M0 74.500H44" stroke="#607f8f" strokeWidth={1.4} />
        <Door x={7} fill={c.marigoldDeep} />
      </>
    ),
  },
  // The corner shop.
  sat: {
    crown: 44, chimney: [36, 42], floors: [[[5, 105, 21, 18]], [[7, 74, 10, 14], [26, 74, 10, 14]]],
    outline: 'M0 132V62H29V49H43V62H44V132Z',
    Front: () => (
      <>
        <Pots x={36} y={51} h={18} fill={CHALK} /><Path d="M0 64H44V132H0Z" fill={CHALK} />{fall}{plinth}
        <Path d="M-0.5 61H44.500V66H-0.500Z" fill={c.pine} /><Path d="M1 66H43V67.500H1Z" fill={c.shadow} /><Path d="M0 93H44V132H0Z" fill={c.pine} />
        <Path d="M2 99L0 107H29L27 99Z" fill={TRIM} /><Path d="M6 99L5 107H10L10.5 99ZM15 99V107H20L19.5 99ZM24 99L25 107H29L27 99Z" fill={c.rust} />
        <Path d="M31 103H41V129H31Z" fill="#3c7261" /><Path d="M33 105.500H39V117H33Z" fill="#fae3af" opacity={0.85} /><Path d="M28 128.500H44V132H28Z" fill={STONE} /><Path d="M4 95.500H40" stroke={c.marigold} strokeWidth={1.6} strokeDasharray="7 2 3 2" />
      </>
    ),
  },
  // Terracotta with stone corners and a hipped roof.
  sun: {
    crown: 24, chimney: [12, 21], floors: [[[7, 101, 12, 17]], [[7, 73, 9, 14], [27, 73, 9, 14]]],
    outline: 'M0 132V63H-2L7 42V28H18V42H36L46 63H44V132Z',
    Front: () => (
      <>
        <Pots x={12} y={30} h={18} fill={TILE} /><Path d="M-2 64L8 41H36L46 64Z" fill="#86503c" /><Path d="M2 56H42M5 49H39" stroke="#734130" strokeWidth={0.9} />
        <Path d="M0 63H44V132H0Z" fill={TILE} />{plinth}<Path d="M-0.5 62H44.500V65.500H-0.500ZM0 93H44V95.500H0Z" fill={TRIM} />
        <Path d="M0 67H4V72H0ZM0 77H3V82H0ZM0 87H4V92H0ZM0 98H3V103H0ZM0 108H4V113H0ZM40 67H44V72H40ZM41 77H44V82H41ZM40 87H44V92H40ZM41 98H44V103H41ZM40 108H44V113H40Z" fill={TRIM} />
        <Door x={26} fill={c.night} />
      </>
    ),
  },
};
export const house = (day: DayKey): House => HOUSES[day];

export function panePath([x, y, w, h, shape]: Pane, grow = 0): string {
  const l = x - grow, t = y - grow, r = x + w + grow, b = y + h + grow, m = (l + r) / 2;
  if (shape === 'round') return `M${m} ${t}A${(r - l) / 2} ${(b - t) / 2} 0 1 1 ${m - 0.01} ${t}Z`;
  if (shape === 'arch') return `M${l} ${b}V${t + (r - l) / 2}A${(r - l) / 2} ${(r - l) / 2} 0 0 1 ${r} ${t + (r - l) / 2}V${b}Z`;
  return `M${l} ${t}H${r}V${b}H${l}Z`;
}
/** The glazing bars, drawn last so lamplight and blinds stay behind them. */
export function Bars({ floors }: { floors: House['floors'] }) {
  return (
    <>
      {floors.flat().map((pane, i) => {
        const [x, y, w, h, shape] = pane;
        const wide = w > 13;
        return (
          <G key={i}>
            <Path d={panePath(pane, 0.6)} fill="none" stroke={TRIM} strokeWidth={1.6} />
            <Path d={wide ? `M${x + w / 3} ${y}V${y + h}M${x + (w * 2) / 3} ${y}V${y + h}M${x} ${y + h * 0.36}H${x + w}` : `M${x + w / 2} ${y}V${y + h}M${x} ${y + h * 0.5}H${x + w}`} stroke={TRIM} strokeWidth={0.9} />
            {shape === 'round' ? null : <Path d={`M${x - 2} ${y + h + 0.6}H${x + w + 2}V${y + h + 2.6}H${x - 2}Z`} fill={TRIM} />}
          </G>
        );
      })}
    </>
  );
}
export function Glass({ floors, fill }: { floors: House['floors']; fill: string }) {
  return <>{floors.flat().map((pane, i) => <Path key={i} d={panePath(pane)} fill={fill} />)}</>;
}
/** Daylight on the panes. */
export function Sky({ floors }: { floors: House['floors'] }) {
  return <>{floors.flat().map(([x, y, w, h, shape], i) => <G key={i}><Path d={panePath([x, y, w, h, shape])} fill="#a1c3ce" />{shape ? null : <Path d={`M${x} ${y + h * 0.7}L${x + w} ${y + h * 0.15}V${y + h * 0.5}L${x} ${y + h}Z`} fill="#c4dde3" />}</G>)}</>;
}
/** One floor with its lamps on: a warm room, a shade or a plant on the sill. */
export function Lamps({ row, seed }: { row: readonly Pane[]; seed: number }) {
  return (
    <>
      {row.map((pane, i) => {
        const [x, y, w, h] = pane;
        const kind = (seed + i) % 3;
        const m = x + w / 2, b = y + h;
        return (
          <G key={i}>
            <Path d={panePath(pane)} fill="#f4d287" /><Path d={panePath([x + w * 0.16, y + h * 0.2, w * 0.68, h * 0.8])} fill="#fbe9b8" />
            {kind === 0 ? <Path d={`M${m - 2.6} ${b - 5}L${m - 1.4} ${b - 8.6}H${m + 1.4}L${m + 2.6} ${b - 5}ZM${m - 0.5} ${b - 5}H${m + 0.5}V${b}H${m - 0.5}Z`} fill={c.rust} />
              : kind === 1 ? <Path d={`M${m - 1.8} ${b - 3}H${m + 1.8}L${m + 1.3} ${b}H${m - 1.3}ZM${m} ${b - 3}Q${m - 4.4} ${b - 5} ${m - 3} ${b - 8} ${m} ${b - 7} ${m} ${b - 3}ZM${m} ${b - 3}Q${m + 4.4} ${b - 6} ${m + 2.4} ${b - 9} ${m - 0.4} ${b - 7} ${m} ${b - 3}Z`} fill={c.tealDeep} />
              : <Path d={`M${x} ${y}H${x + w * 0.26}Q${x + w * 0.22} ${y + h * 0.6} ${x} ${b}ZM${x + w} ${y}H${x + w * 0.74}Q${x + w * 0.78} ${y + h * 0.6} ${x + w} ${b}Z`} fill="#dfaa71" />}
          </G>
        );
      })}
    </>
  );
}
/** Blinds drawn down on a resting floor. */
export function Blinds({ row }: { row: readonly Pane[] }) {
  return <>{row.map((pane, i) => { const [x, y, w, h] = pane; return <G key={i}><Path d={panePath(pane)} fill="#b9c8c6" /><Path d={`M${x} ${y + h - 1.4}H${x + w}V${y + h}H${x}Z`} fill="#93a9aa" /></G>; })}</>;
}
/** Lamplight on the wall around the windows. */
export function Glow({ floors }: { floors: House['floors'] }) {
  return (
    <>
      <Defs><RadialGradient id="whyLamp" cx="50%" cy="50%" r="50%"><Stop offset="0.3" stopColor="#f5d89c" stopOpacity={0.8} /><Stop offset="1" stopColor="#f5d89c" stopOpacity={0} /></RadialGradient></Defs>
      {floors.flat().map(([x, y, w, h], i) => <Circle key={i} cx={x + w / 2} cy={y + h / 2} r={Math.max(w, h) * 1.05} fill="url(#whyLamp)" />)}
    </>
  );
}
/** A street lamp, 14 x 60, standing on y = 60. */
export function LampPost() {
  return <><Path d="M6 60V16H8V60Z" fill={c.ink} /><Path d="M4 60H10L9 54H5ZM5 40H9V42H5Z" fill={c.ink} /><Path d="M3.5 16L2.5 7H11.500L10.5 16Z" fill="#fae3af" /><Path d="M1.5 7H12.500L7 2ZM3 15.500H11V17.500H3ZM2.5 7L3.5 16M11.5 7L10.5 16" fill={c.ink} stroke={c.ink} strokeWidth={0.9} /><Rect x={6.3} y={0} width={1.4} height={3} fill={c.ink} /></>;
}
