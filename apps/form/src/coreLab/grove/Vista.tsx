import { tokens as v3 } from '../../features/shared/editions.tokens';
import { memo, useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { theme } from './theme';

const frame = { width: '100%', height: '100%', viewBox: '0 0 420 300', preserveAspectRatio: 'none', style: StyleSheet.absoluteFill } as const;

type Light = 'morning' | 'noon' | 'evening';
const light = {
  morning: { sky: '#CBE5D9', horizon: '#FFE3A4', sun: '#FFAC42', ridge: '#EAB68A', water: '#A0D7CA' },
  noon: { sky: '#C9E7E3', horizon: '#FFF1BE', sun: '#FFC351', ridge: '#C9CFB6', water: '#A6DCCD' },
  evening: { sky: '#FFDCB7', horizon: '#FFCB90', sun: '#FF8753', ridge: '#E99970', water: '#F3C699' },
};

export const Sky = memo(function Sky({ time, height }: { time: Light; height: number }) {
  const id = 'grove' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const colors = light[time];
  const diameter = height * (time === 'noon' ? 0.33 : 0.42);
  return (
    <>
      <Svg {...frame}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={theme.paper} />
            <Stop offset="0.42" stopColor={colors.sky} />
            <Stop offset="1" stopColor={colors.horizon} />
          </LinearGradient>
        </Defs>
        <Rect width={420} height={166} fill={`url(#${id})`} />
      </Svg>
      <Svg width={diameter} height={diameter} viewBox="0 0 100 100"
        style={{ position: 'absolute', left: `${v3.percent.p68}%` as const, top: `${v3.percent.p15}%` as const, marginLeft: -diameter / 2 }}>
        <Circle fill={colors.sun} cx={50} cy={50} r={49.5} />
        <Path fill="#FFE082" opacity={0.5} d="M3 64Q7 82 27 94Q62 110 89 81L95 69L43 69L61 67Z" />
      </Svg>
    </>
  );
});

function Pines({ x, y, scale, color }: { x: number; y: number; scale: number; color: string }) {
  return (
    <Path fill={color} transform={`translate(${x} ${y}) scale(${scale})`}
      d="M0 1L-1-9L4-8L2-13L7-12L5-17L11-34L14-20L12-21L18-11L22-22L20-22L24-33L22-32L28-53L34-33L32-34L36-26L33-26L38-16L42-22L40-21L46-37L51-21L49-22L54-12L58-19L56-19L61-28L59-26L66-42L72-25L69-27L75-16L72-16L81-3L81 1Z" />
  );
}

export const Valley = memo(function Valley({ time }: { time: Light }) {
  const colors = light[time];
  return (
    <Svg {...frame}>
      <G fill={theme.paper}>
        <Path d="M16 85Q42 80 48 77Q51 67 69 70C85 48 123 53 128 72Q137 68 147 78L181 81L114 84L123 86Z" />
        <Path opacity={0.83} d="M228 106L286 103L314 98Q320 88 335 90C350 70 374 71 389 87Q405 83 421 92V102L337 105L302 107L268 106Z" />
        <Path d="M232 84L279 82L294 85L271 86Z M74 96L119 94L144 96L98 97Z" />
      </G>
      <Path fill={colors.ridge} d="M0 113Q59 136 115 129C145 123 153 106 177 111L194 115Q203 117 224 108L249 97Q258 94 271 100L310 117Q350 128 420 96V175H0Z" />
      <Path fill="#FFF2CC" opacity={0.68} d="M222 109L249 97Q258 94 270 100L292 110L265 104L273 108L257 104L251 107L246 104Z" />
      <Path fill="#83AE9B" d="M0 100Q30 90 50 100L75 109L93 108C124 109 155 133 200 135Q238 137 272 128Q300 121 312 121C337 122 349 112 371 108Q397 103 420 90V166H0Z" />
      <Path fill="#D5DEAE" d="M157 136Q189 130 216 133L258 129Q236 138 206 139L177 139L189 137Z" />
      <Path fill="#4E8E82" d="M0 104Q32 107 67 125C112 147 157 130 210 150Q233 144 280 142C329 137 379 113 420 118V170H0Z" />
      <Pines x={31} y={144} scale={0.57} color="#4E8E82" />
      <Pines x={329} y={142} scale={0.47} color="#4E8E82" />
      <Path fill={colors.water} d="M0 155L140 152L115 149L251 150L207 153L308 155L420 152V225H0Z" />
      <Path fill="#FFF2C5" d="M134 155L287 155L270 158L338 160L305 162L295 161L261 162L216 160L282 159Z M263 165L297 164L315 166L290 167Z M225 174L280 171L294 173L305 170L349 173L302 174L319 177L274 180L296 176Z M243 189L295 184L311 185L344 183L315 188Z" />
      <Path fill="#468677" opacity={0.52} d="M0 161L189 162L50 171L210 173L153 176L185 178L90 188H0Z M420 164L336 169L398 170L359 174L420 181Z" />
      <Path fill="#337868" d="M0 147L117 161L106 165L36 170L94 172L173 189L0 214Z M420 142Q391 150 385 162L347 165L410 172L420 167Z" />
      <Pines x={347} y={161} scale={0.92} color="#337868" />
      <Pines x={-5} y={165} scale={1.32} color="#2B6D5A" />
      <Path fill="#BED680" d="M0 166Q45 160 91 177C169 206 237 203 318 190Q393 176 420 157V299H0Z" />
      <Path fill="#83B272" d="M0 159Q53 174 101 179Q158 185 199 199L134 193L208 210L0 226Z M420 173Q375 200 306 201L290 196Q340 188 380 173L360 184Z" />
      <Path fill="#F0DA8C" d="M406 168Q377 187 312 196C291 200 303 203 332 209C396 221 268 252 146 300H0L0 274Q64 253 188 236C334 216 330 213 297 205C248 193 357 195 406 168Z" />
      <Path fill="#FCE5A2" d="M290 194Q268 198 306 207C342 217 170 219 18 266L0 300H157Q310 244 326 225C334 211 218 211 290 194Z" />
      <Path fill="#92BB64" d="M0 225Q47 205 149 213L126 216L179 216Q162 224 95 232L123 233L64 244L103 243L0 281Z M420 205L301 230L350 218L264 244L292 242L178 300H420Z" />
      <Path fill="#619A58" d="M0 232L76 222L57 227L87 225L14 258L0 260Z M420 204L392 207L375 227L318 243L340 241L287 270L262 296H420Z" />
      <Path fill="#F5EFB1" d="M60 191l26 2-31 2zM134 199l30 3-20 1zM250 207l20-1-8 3zM341 211l14-4-5 4zM296 241l34-6-12 6z" />
      <Path fill="#CE9D5D" d="M103 260l28-10 13 2zM198 255l30-8-4 4zM257 225l21-5-3 3zM162 270l7-4 7 2z" />
    </Svg>
  );
});

export function Swifts() {
  return (
    <Svg viewBox="0 0 90 48" width="100%" height="100%">
      <Path fill="#27544D" d="M0 23Q12 21 17 27Q22 18 34 17Q23 21 18 32Q11 25 0 23Z M41 9Q48 8 55 12Q60 4 73 3Q61 7 56 17Q50 12 41 9Z M56 35Q66 33 71 37Q80 30 89 33Q80 34 71 42Q67 36 56 35Z" />
    </Svg>
  );
}

export function Frond({ transform, color, light }: { transform: string; color: string; light: string }) {
  return (
    <G transform={transform}>
      <Path fill={color} d="M1 1Q-4-24 12-61L16-68Q0-31 3 0Z M1-13Q-25-16-33-44Q-8-41 1-13Z M4-22Q7-43 36-44Q27-24 4-22Z M5-29Q-15-38-13-63Q6-49 5-29Z M11-46Q15-62 39-67Q34-48 11-46Z M12-55Q6-79 28-95Q31-70 12-55Z" />
      <Path fill={light} d="M-33-44L0-14Q-23-22-33-44Z M4-22L36-44Q28-26 4-22Z M-13-63L5-29Q-12-42-13-63Z M12-47L39-67Q17-60 12-47Z M12-55L28-95Q29-74 12-55Z" />
    </G>
  );
}

function Flowers({ transform }: { transform: string }) {
  return (
    <G transform={transform}>
      <Path fill="#174C3B" d="M0 0Q5-26 0-44Q9-19 3 0Z M6 0Q14-23 32-28Q16-20 9 0Z M0 0Q-4-14-21-21Q-11-23 2 0Z" />
      <Path fill="#FFA33D" d="M2-37Q-11-38-10-50L-4-48L-1-55L4-49L11-52Q10-41 2-37Z M25-24Q16-32 24-38L28-33L33-38L33-32L40-31Q36-22 25-24Z M-17-17Q-28-16-31-25L-25-24L-25-30L-19-26L-17-29Q-13-25-17-17Z" />
      <Path fill="#FFDD72" d="M2-37Q-10-39-10-50L-4-48Z M25-24L33-38L33-32L40-31Z M-17-17L-31-25L-25-24Z" />
    </G>
  );
}

export const MeadowEdge = memo(function MeadowEdge({ lush }: { lush: boolean }) {
  return (
    <Svg {...frame}>
      <Path fill="#296D50" d="M0 177C29 200 32 218 38 226Q93 230 105 259L89 257Q137 265 166 294H0Z M420 183Q390 185 373 219Q340 216 325 250L333 249Q285 257 258 297H420Z" />
      <Frond transform="translate(30 264) rotate(-25) scale(1.23)" color="#205B47" light="#43885A" />
      <Frond transform="translate(390 267) rotate(16) scale(1.33)" color="#225944" light="#488958" />
      {lush ? <Frond transform="translate(365 252) rotate(-26) scale(.95)" color="#337656" light="#76A851" /> : null}
      <Path fill="#164D3E" d="M0 219Q20 216 38 252Q71 244 84 263Q128 266 135 298H0Z M420 211Q391 227 379 261Q358 252 341 267L302 265L262 298H420Z" />
      <Frond transform="translate(67 286) rotate(27) scale(.78)" color="#68A75A" light="#ABCB67" />
      <Frond transform="translate(341 288) rotate(-48) scale(.92)" color="#498C56" light="#89B85C" />
      <Flowers transform="translate(55 264) rotate(-13) scale(.95)" />
      {lush ? <Flowers transform="translate(364 275) rotate(14) scale(.9)" /> : null}
      <Path fill="#FFEDBD" d="M97 257l3-7 3 6-4 4zM111 264l6-7 1 9zM122 253l3-6 3 5-3 3zM293 261l-1-8 6 4-2 5zM277 266l-3-7 6 2z" />
      <Path fill={theme.paper} d="M0 267Q65 283 114 280L109 282Q161 286 229 273L226 275C284 269 359 280 420 260V301H0Z" />
    </Svg>
  );
});
