// Keep your place: a rolled ribbon runs down the open page, the book closes on it, and the lamp comes on beside it.
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { useHeadroom, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';
import { HERO, Ink, Live, ring, span, spring, Stand } from './endingParts';

const SHELF = 172;
/** The book stands in a box of 180 x 150: spine at x = 90, bottom on y = 128. */
const SPINE = 90, FOOT = 128, BOARD_W = 86, BOARD_H = 116;
const CLOSE_FROM = 0.46, CLOSE_TO = 0.84;

function Board({ left, fill }: { left: number; fill: string }) {
  return <Path d={`M${left} ${FOOT - BOARD_H + 5}Q${left} ${FOOT - BOARD_H} ${left + 5} ${FOOT - BOARD_H}H${left + BOARD_W - 5}Q${left + BOARD_W} ${FOOT - BOARD_H} ${left + BOARD_W} ${FOOT - BOARD_H + 5}V${FOOT - 3}Q${left + BOARD_W} ${FOOT} ${left + BOARD_W - 3} ${FOOT}H${left + 3}Q${left} ${FOOT} ${left} ${FOOT - 3}Z`} fill={fill} />;
}

function Art({ p, answers }: SceneProps) {
  const head = useHeadroom();
  const hero = answers.goals[0] ?? 'stronger';
  const second = answers.goals[1] ?? (hero === 'chair' ? 'people' : 'chair');
  const up = Math.min(24, Math.max(-14, head - 22));
  return (
    <>
      {/* Behind the shelf: an arched window with morning hills. */}
      <Stand x={112} y={-14 - up} w={176} h={180 + up} order={0}>
        <Ink>
          <Path d={`M0 ${180 + up}V88Q0 0 88 0T176 88V${180 + up}Z`} fill="#f3fbf8" /><Path d={`M10 ${180 + up}V90Q10 10 88 10T166 90V${180 + up}Z`} fill="#d3eeea" />
          <Circle cx={128} cy={66} r={19} fill="#ffe6a3" />
          <Path d={`M10 ${120 + up}Q50 ${84 + up} 92 ${104 + up}T166 ${96 + up}V${180 + up}H10Z`} fill="#a9d6b4" /><Path d={`M10 ${138 + up}Q70 ${112 + up} 166 ${130 + up}V${180 + up}H10Z`} fill="#83bf97" />
          <Path d={`M84 10V${180 + up}H92V10ZM10 ${76 + up * 0.5}H166V${83 + up * 0.5}H10Z`} fill="#f3fbf8" />
        </Ink>
      </Stand>
      <Stand x={293} y={6 - Math.max(0, up) * 0.6} w={58} h={64} order={1} hinge="top">
        <Live a={p} origin={[29, 0]} pose={(v) => { 'worklet'; return { r: 1.5 + ring(v, CLOSE_TO) * 3 }; }}>
          <Ink>
            <Path d="M29 0L10 16M29 0L48 16" stroke={c.woodDeep} strokeWidth={1.8} /><Circle cx={29} cy={0} r={2.6} fill={c.ink} />
            <Path d="M4 16H54V62H4Z" fill={c.shadow} transform="translate(2 3)" /><Path d="M4 16H54V62H4Z" fill={c.marigoldDeep} /><Path d="M10 22H48V56H10Z" fill={c.cream} />
            <G transform="translate(17 27) scale(0.21)">{HERO[second]}</G>
          </Ink>
        </Live>
      </Stand>

      <Stand x={-130} y={SHELF - 6} w={650} h={64} order={1}>
        <Ink>
          <Path d="M0 18H650V64H0Z" fill="#7fbdb6" /><Path d="M0 18H650V25H0Z" fill={c.shadow} />
          <Path d="M0 4H650V20H0Z" fill={c.wood} /><Path d="M0 4H650V8H0Z" fill="#e3b983" />
          <Path d="M30 13H140M190 15H300M380 13H470M520 15H620" stroke="#b98549" strokeWidth={1.8} strokeLinecap="round" />
          <Path d="M168 20H182V40Q168 38 168 20ZM470 20H484V20Q484 38 470 40Z" fill={c.woodDeep} />
        </Ink>
      </Stand>

      {/* Books already read, with reading glasses left on top. */}
      <Stand x={37} y={96} w={96} h={78} order={2}>
        <Ink>
          <Ellipse cx={46} cy={77} rx={46} ry={3.6} fill={c.shadow} />
          <Path d="M4 62H88V77H4Z" fill={c.blueDeep} /><Path d="M8 65H88V74H8Z" fill="#f5ead0" /><Path d="M4 62H12V77H4Z" fill={c.night} />
          <Path d="M10 48H92V62H10Z" fill={c.rust} /><Path d="M10 51H86V59H10Z" fill="#f5ead0" /><Path d="M84 48H92V62H84Z" fill={c.rustDeep} />
          <Path d="M6 37H80V48H6Z" fill={c.marigoldDeep} /><Path d="M10 39.500H80V45.500H10Z" fill="#f5ead0" /><Path d="M6 37H13V48H6Z" fill="#c4842a" />
          <Path d="M16 27H78V37H16Z" fill={c.pine} /><Path d="M16 29.500H73V34.500H16Z" fill="#f5ead0" /><Path d="M71 27H78V37H71Z" fill={c.ink} />
          <Path d="M26 26Q24 14 34 14T44 22M50 22Q52 13 61 14T68 26M44 20Q47 17 50 20" stroke={c.ink} strokeWidth={2.2} fill="none" /><Path d="M26 25Q26 17 34 17T43 25 26 25ZM51 25Q52 17 60 17T67 25 51 25Z" fill="#cfe5e6" opacity={0.85} /><Path d="M25 25.500H44.500M50 25.500H69" stroke={c.ink} strokeWidth={2.2} strokeLinecap="round" />
        </Ink>
      </Stand>

      <Stand x={281} y={76} w={74} h={98} order={3}>
        <Live a={p} origin={[37, 44]} pose={(v) => { 'worklet'; const t = span(v, CLOSE_TO, 0.95); return { o: t, sy: 0.7 + 0.3 * t }; }}><Ink><Path d="M14 42H60L92 98H-22Z" fill="#fff0b8" opacity={0.72} /></Ink></Live>
        <Ink>
          <Ellipse cx={37} cy={96} rx={22} ry={4} fill={c.shadow} /><Path d="M20 96Q20 88 37 88T54 96Z" fill={c.pine} /><Rect x={34.6} y={42} width={5} height={50} fill={c.pine} />
          <Path d="M20 10Q22 4 28 4H46Q52 4 54 10L66 44H8Z" fill={c.rust} /><Path d="M46 4Q52 4 54 10L66 44H50Z" fill={c.rustDeep} opacity={0.5} /><Path d="M9.5 39.500H64.500L66 44H8Z" fill={c.rustPale} />
        </Ink>
        <Live a={p} origin={[52, 46]} pose={(v) => { 'worklet'; return { sy: 1 + 0.35 * Math.sin(Math.PI * span(v, CLOSE_TO - 0.04, CLOSE_TO + 0.06)) }; }}><Ink><Path d="M54 44V60" stroke={c.ink} strokeWidth={1.6} /><Circle cx={54} cy={62} r={3} fill={c.marigold} /></Ink></Live>
      </Stand>

      <Stand x={110} y={SHELF - FOOT} w={180} h={150} order={2}>
        <Live a={p} origin={[SPINE, FOOT]} pose={(v) => { 'worklet'; const t = span(v, CLOSE_FROM, CLOSE_TO); const settle = ring(v, CLOSE_TO); return { x: -BOARD_W * 0.5 * t, sy: 1 - settle * 0.02, r: Math.sin(Math.PI * t) * 1.2 }; }}>
          <Ink>
            <Ellipse cx={SPINE + 46} cy={FOOT} rx={52} ry={4.6} fill={c.shadow} />
            <Board left={SPINE - 1} fill={c.pine} />
            <Path d={`M${SPINE} ${FOOT - 6}V16H${SPINE + 82}V${FOOT - 6}Z`} fill="#eadcb8" /><Path d={`M${SPINE} ${FOOT - 8}V17H${SPINE + 79}V${FOOT - 8}Z`} fill="#f5ead0" /><Path d={`M${SPINE} ${FOOT - 10}Q${SPINE + 40} ${FOOT - 15} ${SPINE + 76} ${FOOT - 10}V18Q${SPINE + 40} 14 ${SPINE} 20Z`} fill={c.white} />
            <Path d={`M${SPINE} 20Q${SPINE + 10} 17 ${SPINE + 18} 17V${FOOT - 12}Q${SPINE + 8} ${FOOT - 12} ${SPINE} ${FOOT - 10}Z`} fill={c.shadowSoft} />
            <Path d={`M${SPINE + 34} 34H${SPINE + 66}M${SPINE + 34} 46H${SPINE + 68}M${SPINE + 34} 58H${SPINE + 58}M${SPINE + 34} 82H${SPINE + 67}M${SPINE + 34} 94H${SPINE + 62}`} stroke={c.mist} strokeWidth={4} strokeLinecap="round" />
          </Ink>
          {/* The ribbon unrolls: the strip grows while the roll at its end gets smaller. */}
          <Live a={p} origin={[SPINE + 16, 8]} pose={(v) => { 'worklet'; return { sy: Math.max(0.03, span(v, 0.04, 0.42)) }; }}>
            <Ink><Path d={`M${SPINE + 9} 8H${SPINE + 23}V${FOOT + 16}H${SPINE + 9}Z`} fill={c.rust} /><Path d={`M${SPINE + 9} 8H${SPINE + 12.5}V${FOOT + 16}H${SPINE + 9}Z`} fill={c.rustDeep} opacity={0.45} /></Ink>
          </Live>
          <Live a={p} origin={[SPINE + 16, 8]} pose={(v) => { 'worklet'; const t = span(v, 0.04, 0.42); return { y: (FOOT + 8) * t, s: 1 - 0.72 * t, r: t * 540, o: t < 0.995 ? 1 : 0 }; }}>
            <Ink><Circle cx={SPINE + 16} cy={8} r={13} fill={c.rust} /><Path d={`M${SPINE + 16} 8Q${SPINE + 20} 2 ${SPINE + 24} 8T${SPINE + 14} 16 ${SPINE + 8} 5 ${SPINE + 20} -1`} stroke={c.rustPale} strokeWidth={2.4} strokeLinecap="round" fill="none" /></Ink>
          </Live>
          <Live a={p} origin={[SPINE + 16, FOOT + 14]} pose={(v) => { 'worklet'; const t = spring(v, 0.4, 0.56); return { sy: Math.max(0.02, t), r: ring(v, 0.44, 1.5, 4) * 12 + ring(v, CLOSE_TO, 1.5, 4) * 8, o: t > 0 ? 1 : 0 }; }}>
            <Ink><Path d={`M${SPINE + 9} ${FOOT + 13}H${SPINE + 23}V${FOOT + 32}L${SPINE + 16} ${FOOT + 25} ${SPINE + 9} ${FOOT + 32}Z`} fill={c.rust} /></Ink>
          </Live>
          {/* The front cover: its inside page while it is open, its face once it has turned over. */}
          <Live a={p} origin={[SPINE, 70]} pose={(v) => { 'worklet'; return { ry: 180 * span(v, CLOSE_FROM, CLOSE_TO), o: span(v, CLOSE_FROM, CLOSE_TO) < 0.5 ? 1 : 0 }; }}>
            <Ink>
              <Board left={SPINE - BOARD_W + 1} fill={c.pine} />
              <Path d={`M${SPINE} ${FOOT - 6}V16H${SPINE - 80}V${FOOT - 6}Z`} fill="#f5ead0" /><Path d={`M${SPINE} ${FOOT - 10}Q${SPINE - 40} ${FOOT - 15} ${SPINE - 76} ${FOOT - 10}V18Q${SPINE - 40} 14 ${SPINE} 20Z`} fill={c.white} />
              <Path d={`M${SPINE} 20Q${SPINE - 10} 17 ${SPINE - 18} 17V${FOOT - 12}Q${SPINE - 8} ${FOOT - 12} ${SPINE} ${FOOT - 10}Z`} fill={c.shadowSoft} />
              <Circle cx={SPINE - 42} cy={62} r={29} fill={c.plans} /><G transform={`translate(${SPINE - 64} 42) scale(0.36)`}>{HERO[hero]}</G>
              <Path d={`M${SPINE - 64} 102H${SPINE - 24}`} stroke={c.mist} strokeWidth={4} strokeLinecap="round" />
            </Ink>
          </Live>
          <Live a={p} origin={[SPINE, 70]} pose={(v) => { 'worklet'; const t = span(v, CLOSE_FROM, CLOSE_TO); return { ry: 180 * t - 180, o: t < 0.5 ? 0 : 1 }; }}>
            <Ink>
              <Board left={SPINE - 1} fill={c.tealDeep} /><Path d={`M${SPINE - 1} ${FOOT - BOARD_H + 5}V${FOOT - 3}H${SPINE + 9}V${FOOT - BOARD_H}Z`} fill={c.pine} />
              <Path d={`M${SPINE + 18} 22H${SPINE + 76}V${FOOT - 10}H${SPINE + 18}Z`} fill="none" stroke={c.marigold} strokeWidth={1.4} /><Path d={`M${SPINE + 21} 25H${SPINE + 73}V${FOOT - 13}H${SPINE + 21}Z`} fill="none" stroke={c.marigold} strokeWidth={0.7} />
              <Path d={`M${SPINE + 25} 98V62Q${SPINE + 25} 40 ${SPINE + 47} 40T${SPINE + 69} 62V98Z`} fill="#f6ead0" /><G transform={`translate(${SPINE + 28} 58) scale(0.32)`}>{HERO[hero]}</G>
              <Path d={`M${SPINE + 35} 107H${SPINE + 59}`} stroke={c.marigold} strokeWidth={1.4} />
            </Ink>
          </Live>
        </Live>
      </Stand>
    </>
  );
}

export const save: SceneDef = { Art, mood: mood.aqua, tab: { label: 'Mark your place', from: 'Open, no bookmark', to: 'Closed on its bookmark' } };
