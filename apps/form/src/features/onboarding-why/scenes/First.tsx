// Morning by the front door: your things are ready. The tab only opens the door and lets the light in; going out
// is up to you.
import { View } from 'react-native';
import { Circle, Ellipse, Path } from 'react-native-svg';
import { useHeadroom, useUnit, type SceneDef, type SceneProps } from '../kit';
import { Sticker } from '../stickers';
import { mood, paint as c } from '../tokens';
import { Ink, Live, ring, span, Stand } from './endingParts';

const FLOOR = 172;
const DOOR_X = 142, DOOR_W = 112;

function Shoe({ dark }: { dark?: boolean }) {
  return (
    <>
      <Path d="M6 22Q14 20 18 6L36 8Q40 24 58 29 72 33 71 44H6Q2 32 6 22Z" fill={dark ? c.blueDeep : c.blue} />
      <Path d="M58 29Q72 33 71 44H54Q50 34 58 29Z" fill={c.cream} /><Path d="M6 22Q10 21 13 17L15 44H6Q2 32 6 22Z" fill={dark ? c.night : c.blueDeep} />
      <Path d="M18 5Q26 0 38 7L36 13Q26 8 17 11Z" fill={c.cream} />
      <Path d="M4 43H72Q74 53 67 53H9Q2 53 4 43Z" fill={c.white} /><Path d="M4 48H73Q72 53 67 53H9Q4 53 4 48Z" fill={c.marigold} />
      <Path d="M30 18l12 -4M34 24l12 -5M40 29l11 -5" stroke={c.white} strokeWidth={3} strokeLinecap="round" />
    </>
  );
}

function Art({ p, answers }: SceneProps) {
  const head = useHeadroom();
  const k = useUnit();
  // The door grows with the free sky; with plenty of it a fanlight goes on top.
  const fan = head > 92;
  const tall = fan ? 34 + Math.min(20, head - 92) : Math.min(50, Math.max(0, head - 6));
  const top = 16 - tall;
  const doorH = FLOOR - top;
  const kit = answers.gear.find((item) => item !== 'body') ?? null;
  const hung = 30 - Math.min(34, tall);
  return (
    <>
      <Stand x={-130} y={96} w={650} h={90} order={0}>
        <Ink>
          <Path d="M0 0H650V90H0Z" fill="#eaba8f" /><Path d="M0 -3H650V5H0Z" fill="#fff0de" />
          <Path d="M22 18H112V62H22ZM132 18H222V62H132ZM400 18H490V62H400ZM510 18H600V62H510Z" fill="#e5af81" /><Path d="M0 66H650V80H0Z" fill="#fff0de" />
        </Ink>
      </Stand>
      <Stand x={-130} y={FLOOR - 2} w={650} h={62} order={0}>
        <Ink><Path d="M0 0H650V62H0Z" fill="#c69067" /><Path d="M0 0H650V4H0Z" fill={c.shadow} /><Path d="M0 22H650M60 4L30 22M210 4L196 22M420 4L436 22M570 4L600 22M120 22L90 48M300 22V48M500 22L530 48" stroke="#ae7954" strokeWidth={2} /></Ink>
      </Stand>

      {/* Outside, seen through the doorway. */}
      <Stand x={DOOR_X - 10} y={top - 10} w={DOOR_W + 20} h={doorH + 10} order={1}>
        <Ink>
          <Path d={`M0 ${doorH + 10}V4Q0 0 4 0H${DOOR_W + 16}Q${DOOR_W + 20} 0 ${DOOR_W + 20} 4V${doorH + 10}Z`} fill={c.shadow} transform="translate(0 2)" /><Path d={`M0 ${doorH + 10}V4Q0 0 4 0H${DOOR_W + 16}Q${DOOR_W + 20} 0 ${DOOR_W + 20} 4V${doorH + 10}Z`} fill="#fff6e8" />
          <Path d={`M10 10H${DOOR_W + 10}V${doorH + 10}H10Z`} fill="#fdf2cc" />
        </Ink>
        <Live a={p} origin={[78, 90]} pose={(v) => { 'worklet'; return { y: 26 * (1 - v), s: 0.9 + 0.1 * v }; }}><Ink><Circle cx={82} cy={74 + tall * 0.5} r={27} fill="#f6de9d" /><Circle cx={82} cy={74 + tall * 0.5} r={18} fill={c.marigold} /></Ink></Live>
        <Ink>
          <Path d={`M10 ${doorH - 44}Q40 ${doorH - 74} 76 ${doorH - 58}T${DOOR_W + 10} ${doorH - 62}V${doorH + 10}H10Z`} fill="#aecd9f" /><Path d={`M10 ${doorH - 26}Q56 ${doorH - 48} ${DOOR_W + 10} ${doorH - 32}V${doorH + 10}H10Z`} fill={c.leaf} />
          <Path d={`M44 ${doorH + 10}Q58 ${doorH - 14} 82 ${doorH - 24} 94 ${doorH - 32} 86 ${doorH - 40}L91 ${doorH - 40}Q106 ${doorH - 30} 96 ${doorH - 18} 88 ${doorH - 6} 96 ${doorH + 10}Z`} fill="#f2e3c0" />
          <Path d={`M100 ${doorH - 48}q0 -16 9 -16t9 16ZM107.5 ${doorH - 32}h3v-18h-3Z`} fill={c.leafDeep} />
        </Ink>
      </Stand>
      {fan ? (
        <Stand x={DOOR_X - 10} y={top - 68} w={DOOR_W + 20} h={60} order={2}>
          <Ink>
            <Path d="M0 60Q2 0 66 0T132 60Z" fill="#fff6e8" /><Path d="M11 52Q16 10 66 10T121 52Z" fill="#f6de9d" />
            <Path d="M66 52L22 26M66 52L42 12M66 52L66 9M66 52L90 12M66 52L110 26" stroke="#fff6e8" strokeWidth={4} /><Path d="M46 52Q48 34 66 34T86 52Z" fill="#fff6e8" />
          </Ink>
        </Stand>
      ) : null}

      {/* Light across the boards, wider as the door swings. */}
      <Stand x={80} y={FLOOR - 1} w={250} h={60} order={2}>
        <Live a={p} origin={[62, 0]} pose={(v) => { 'worklet'; const t = span(v, 0.05, 0.85); return { sx: 0.2 + 0.8 * t, o: 0.35 + 0.6 * t }; }}><Ink><Path d="M62 0H174L262 60H20Z" fill="#f6dda3" /></Ink></Live>
      </Stand>
      <Stand x={116} y={FLOOR + 6} w={150} h={32} order={3}>
        <Ink>
          <Path d="M18 0H132L148 28H2Z" fill={c.shadow} transform="translate(0 3)" /><Path d="M18 0H132L148 28H2Z" fill={c.teal} /><Path d="M14.5 6H135.500L138.5 11H11.500ZM8 17H142L145 22H5Z" fill={c.cream} />
        </Ink>
      </Stand>

      <Stand x={DOOR_X} y={top} w={DOOR_W} h={doorH} order={2}>
        <Live a={p} origin={[0, doorH / 2]} pose={(v) => { 'worklet'; const t = span(v, 0, 0.8); return { ry: -(14 + 52 * t) + ring(v, 0.78, 1, 4) * 5 }; }}>
          <Ink>
            <Path d={`M0 0H${DOOR_W}V${doorH}H0Z`} fill={c.tealDeep} /><Path d={`M4 4H${DOOR_W - 4}V${doorH - 4}H4Z`} fill={c.teal} />
            <Path d={`M22 62V40Q22 16 56 16T90 40V62Z`} fill={c.tealDeep} /><Path d="M26 58V41Q26 20 56 20T86 41V58Z" fill="#fbe9b9" /><Path d="M56 20V58M26 42H86" stroke={c.tealDeep} strokeWidth={3} />
            <Path d={`M16 ${doorH * 0.48}H50V${doorH - 18}H16ZM62 ${doorH * 0.48}H96V${doorH - 18}H62Z`} fill={c.tealDeep} opacity={0.75} />
            <Path d={`M38 ${doorH * 0.48 - 13}H74V${doorH * 0.48 - 5}H38Z`} fill={c.marigold} /><Circle cx={101} cy={doorH * 0.56} r={5} fill={c.marigold} /><Circle cx={100} cy={doorH * 0.56 - 1.4} r={1.8} fill="#fdf3cb" />
          </Ink>
        </Live>
      </Stand>

      {/* Hooks: a coat, a canvas bag, a scarf. They stir a little in the draught. */}
      <Stand x={41} y={hung} w={86} h={100} order={3} hinge="top">
        <Ink><Path d="M0 0H86V9H0Z" fill={c.woodDeep} /><Path d="M0 0H86V2.6H0Z" fill={c.wood} /></Ink>
        <Live a={p} origin={[20, 8]} pose={(v) => { 'worklet'; return { r: ring(v, 0.2, 1.5, 3) * 3 }; }}>
          <Ink>
            <Path d="M20 6V12" stroke={c.ink} strokeWidth={2.4} /><Path d="M14 12Q20 9 26 12L36 18 40 58 33 59 31 40 32 86Q20 90 8 86L9 40 7 59 0 58 4 18Z" fill={c.blueDeep} /><Path d="M14 12L20 26 26 12 23 11 20 16 17 11Z" fill="#cfdde0" /><Path d="M20 26V87" stroke={c.night} strokeWidth={1.6} /><Path d="M11 58H17M23 58H29" stroke={c.night} strokeWidth={2} /><Circle cx={22.4} cy={36} r={1.1} fill={c.marigold} /><Circle cx={22.4} cy={48} r={1.1} fill={c.marigold} />
          </Ink>
        </Live>
        <Live a={p} origin={[52, 8]} pose={(v) => { 'worklet'; return { r: ring(v, 0.26, 1.5, 3) * -3 }; }}>
          <Ink><Path d="M45 38C42 8 62 8 59 38" stroke="#785739" strokeWidth={2.6} fill="none" /><Path d="M38 36H66L64 72H40Z" fill="#ebdcbd" /><Path d="M39 52H65L64.7 58H39.3Z" fill={c.rust} /><Path d="M60 36H66L64 72H59Z" fill={c.shadowSoft} /></Ink>
        </Live>
        <Live a={p} origin={[74, 8]} pose={(v) => { 'worklet'; return { r: ring(v, 0.3, 1.5, 3) * 3 }; }}>
          <Ink><Path d="M74 5V11" stroke={c.ink} strokeWidth={2.4} /><Path d="M75 10Q82 12 83 22L84 64H76L73 18Z" fill={c.marigoldDeep} /><Path d="M74 9Q66 10 65 22L64 76H75L76 22Q76 12 74 9Z" fill={c.marigold} /><Path d="M64.3 58H75.400V62H64.200ZM64.2 66H75.300V68H64.100ZM76.2 50H83.800V53H76.200Z" fill={c.rust} /><Path d="M65 76V81M68 76V81M71 76V81M74 76V81M77.5 64V68.500M80.5 64V68.500M83 64V68.5" stroke={c.marigoldDeep} strokeWidth={1.3} /></Ink>
        </Live>
      </Stand>

      {/* A bench with the things you said you have. */}
      <Stand x={31} y={122} w={104} h={66} order={4}>
        <Ink><Path d="M10 34H18L16 64H8ZM86 34H94L96 64H88Z" fill={c.woodDeep} /><Path d="M2 26H102V36H2Z" fill={c.wood} /><Path d="M2 26H102V29H2Z" fill="#ddbb90" /></Ink>
        <Ink><Path d="M10 14H46Q50 14 50 18V26H10Q6 26 6 20T10 14Z" fill={c.sky} /><Path d="M12 18H46M12 22H46" stroke={c.blue} strokeWidth={2} /></Ink>
        {kit ? <View style={{ position: 'absolute', left: 54 * k, top: -11 * k }}><Sticker id={kit} size={44 * k} /></View>
          : <Ink><Path d="M66 26V8Q66 4 72 3V-2H80V3Q86 4 86 8V26Z" fill={c.leafDeep} /><Path d="M66 12H86V20H66Z" fill={c.cream} /><Path d="M70 -4H82V-1H70Z" fill={c.marigold} /></Ink>}
      </Stand>

      <Stand x={284} y={26 - Math.min(34, tall) * 0.8} w={60} h={62} order={3} hinge="top">
        <Live a={p} origin={[30, 0]} pose={(v) => { 'worklet'; return { r: -1.5 + ring(v, 0.3, 1.5, 3) * 2 }; }}>
          <Ink><Path d="M30 0L12 14M30 0L48 14" stroke={c.woodDeep} strokeWidth={1.8} /><Circle cx={30} cy={0} r={2.6} fill={c.ink} /><Path d="M2 14H58V60H2Z" fill={c.rust} /><Path d="M8 20H52V54H8Z" fill={c.cream} /><Circle cx={38} cy={32} r={6} fill={c.marigold} /><Path d="M8 50Q22 32 34 44T52 42V54H8Z" fill={c.leafDeep} /></Ink>
        </Live>
      </Stand>
      <Stand x={296} y={96} w={52} h={82} order={4}>
        <Ink>
          <Path d="M20 44L10 -6" stroke={c.woodDeep} strokeWidth={4} strokeLinecap="round" /><Path d="M10 -6Q8 -14 0 -12" stroke={c.woodDeep} strokeWidth={4} strokeLinecap="round" fill="none" /><Path d="M12 2L30 34 16 40Z" fill={c.blueDeep} /><Path d="M12 2L22 37 16 40Z" fill={c.night} />
          <Path d="M32 44L42 6" stroke={c.wood} strokeWidth={5} strokeLinecap="round" /><Circle cx={42.5} cy={4} r={5} fill={c.wood} />
          <Ellipse cx={25} cy={80} rx={21} ry={4} fill={c.shadow} /><Path d="M4 34H46L42 80H8Z" fill={c.clay} /><Path d="M4 34H46L45 44H5Z" fill={c.rust} /><Path d="M8 56H43L42.5 62H8.500Z" fill={c.rustPale} />
        </Ink>
      </Stand>

      {/* A pair of shoes, laced and ready. */}
      <Stand x={128} y={FLOOR - 34} w={76} h={56} order={5}><Ink><Shoe dark /></Ink></Stand>
      <Stand x={158} y={FLOOR - 26} w={76} h={56} order={6}><Ink><Ellipse cx={38} cy={53} rx={36} ry={4} fill={c.shadow} /><Shoe /></Ink></Stand>
    </>
  );
}

export const first: SceneDef = { Art, mood: mood.apricot, tab: { label: 'Open the door a little', from: 'Door nearly shut', to: 'Morning light in the hall' } };
