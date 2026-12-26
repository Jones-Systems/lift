// The kettle itself, as still drawings: body, lid, burner and flames. Light comes from the low sun on the left, so
// the left cheek is lit, the right side turns away into shade, and the cream counter throws a little warmth back up.
import { G, Path } from 'react-native-svg';
import { color } from '../tokens';
import type { Frame } from './Piece';
import { metal } from './tokens';

export const BODY_FRAME: Frame = [8, 70, 256, 216];
export const LID_FRAME: Frame = [78, 118, 82, 56];
export const BURNER_FRAME: Frame = [20, 270, 200, 30];

const BELLY = 'M58 279C32 270 20 243 24 220C29 192 55 174 88 169C108 166 132 166 150 169C184 174 208 194 212 221C216 246 204 270 179 279C146 285 90 285 58 279Z';

/** Little sunrises around the belly. Each is drawn flat, then narrowed and leaned as the enamel turns away. */
const BAND = [-70, -46, -23, 0, 23, 46, 70].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return { x: 118 + 93 * Math.sin(a), y: 234 + 9 * Math.cos(a), squeeze: 0.14 + 0.86 * Math.cos(a), lean: -Math.sin(a) * 7 };
});
const BAND_SUN = 'M-9.5 4C-10 -2 -5.5 -7 0 -7C5.5 -7 10 -2 9.5 4C4 5 -4 5 -9.5 4Z';
/** Five petals fanned over the sun. */
const BAND_RAYS = [-76, -38, 0, 38, 76];
const RAY = 'M0 -9.8C-2.6 -12.5 -2.4 -17 0 -20.5C2.4 -17 2.6 -12.5 0 -9.8Z';

export function KettleBody() {
  return (
    <G>
      {/* Handle: one bent iron rod behind the lid. */}
      <Path d="M43 196C26 146 56 92 117 91C180 90 212 144 194 196" fill="none" stroke={metal.iron} strokeWidth={9.5} strokeLinecap="round" />
      <Path d="M39.5 184C31 144 60 95 117 94" fill="none" stroke={metal.ironLit} strokeWidth={2.6} strokeLinecap="round" />
      {/* Spout, tucked behind the belly: fat where it leaves, turned out at the lip. */}
      <Path d="M186 204C205 203 215 190 221 177C225 168 229 161 234 154L253 165C249 175 245 188 239 204C229 233 212 263 176 271Z" fill={color.tomato} />
      <Path d="M176 271C212 263 229 233 239 204C245 188 249 175 253 165L245 160.5C241 176 236 192 228 209C216 236 200 252 174 260Z" fill={metal.shade} opacity={0.34} />
      <Path d="M214 201C221 193 225 182 230 170" fill="none" stroke={color.tomatoLight} strokeWidth={4.6} strokeLinecap="round" />
      {/* Brass lip with its whistle flipped open. */}
      <G transform="translate(243.5 159.5) rotate(30)">
        <Path d="M-11 -7C-17 -10 -23 -9.5 -25 -5C-27 0 -24 5.5 -19 6.5C-15.5 7 -13.5 3 -11 -1Z" fill={metal.brass} />
        <Path d="M-23.5 -5C-22 -8 -18 -8.5 -14.5 -7" fill="none" stroke={metal.brassLit} strokeWidth={2} strokeLinecap="round" />
        <Path d="M-13 -6.5C-13 -9.5 13 -9.5 13 -6.5L12 4C11.5 7.5 -11.5 7.5 -12 4Z" fill={metal.brass} />
        <Path d="M4 6.6C8.5 6.3 11.7 5.6 12 4L13 -6.5C13 -7.5 10 -8.3 6 -8.6C8.5 -4 8 2 4 6.6Z" fill={metal.brassDeep} opacity={0.75} />
        <Path d="M-13 -6.5C-13 -10.5 13 -10.5 13 -6.5C13 -2.8 -13 -2.8 -13 -6.5Z" fill={metal.brassLit} />
        <Path d="M-9.8 -6.5C-9.8 -8.8 9.8 -8.8 9.8 -6.5C9.8 -4.3 -9.8 -4.3 -9.8 -6.5Z" fill={metal.ironDeep} />
      </G>
      {/* Belly. */}
      <Path d={BELLY} fill={color.tomato} />
      {BAND.map((m) => (
        <G key={m.x} transform={`translate(${m.x} ${m.y}) rotate(${m.lean}) scale(${m.squeeze} 1)`}>
          <Path d={BAND_SUN} fill={metal.sun} />
          {BAND_RAYS.map((deg) => <Path key={deg} d={RAY} fill={metal.band} transform={`translate(0 1) rotate(${deg})`} />)}
        </G>
      ))}
      <Path d="M25.5 251C60 262.5 176 262.5 210.5 251C209 255 207.6 257.5 205.5 260.5C172 269 62 269 30.5 260.5C28.2 257.5 26.8 254.5 25.5 251Z" fill={metal.band} />
      {/* Shade wraps the far side, over the pattern as well. */}
      <Path d="M150 169C184 174 208 194 212 221C216 246 204 270 179 279C146 285 90 285 58 279C54 277.5 50.5 275.5 47.5 273C104 279 160 272 178 240C191 216 180 186 150 169Z" fill={metal.shade} opacity={0.34} />
      <Path d="M211 232C210 254 200 271.5 179 279C160 282.3 138 283.6 118 283.5C142 281.5 162 278 176 272.5C195 265 206 250 211 232Z" fill={metal.bounce} opacity={0.8} />
      {/* The lit cheek, a window of sky in the enamel, and its glint. */}
      <Path d="M34.5 231C31 211 43 192 68 182C76 179 81 180.5 76 185.5C58 196 48.5 210 47 230C46.5 239 36 240 34.5 231Z" fill={color.tomatoLight} />
      <Path d="M41 219C41 207.5 48 197.5 60 191C62.5 190 64 191.5 62 193.5C53.5 200.5 48.5 208.5 47.5 219C47 224 41.3 224 41 219Z" fill={metal.glint} />
      <Path d="M44.5 232.5C44.3 229 48.2 228.6 48.6 232C48.9 235.3 44.8 236 44.5 232.5Z" fill={metal.glint} />
      {/* Rolled rim the lid sits in. */}
      <Path d="M80 171C80 165.5 98 162.5 118.5 162.5C139 162.5 157 165.5 157 171C157 175.5 139 178 118.5 178C98 178 80 175.5 80 171Z" fill={color.tomatoDeep} />
      <Path d="M87 170C87 166.8 101 165.2 118.5 165.2C136 165.2 150 166.8 150 170C150 173 136 174.6 118.5 174.6C101 174.6 87 173 87 170Z" fill={metal.ironDeep} />
      {/* Ears that hold the handle. */}
      <Path d="M34 204C33 197 36.5 189.5 43 188.5C49.5 188 53 194 51 199.5C47 200.5 39 202.5 34 204Z" fill={metal.iron} />
      <Path d="M203 206C204.5 198.5 201 190 194 188.5C187.5 187.5 183.5 193 185 199C190 200 198 203 203 206Z" fill={metal.ironDeep} />
      <Path d="M40 194.5C40 192.7 43.6 192.3 43.8 194.3C44 196.3 40.2 196.5 40 194.5Z" fill={metal.brass} />
      <Path d="M192 194.5C192 192.7 195.6 192.7 195.8 194.7C195.9 196.5 192.2 196.5 192 194.5Z" fill={metal.brassDeep} />
      {/* A chip where it once met the tap, and a few flecks in the enamel. */}
      <Path d="M157 271.5C159 267.8 164.5 267 168 269.3C171 271.5 169.5 275.5 165.3 276.8C160.5 278 155.5 275.5 157 271.5Z" fill={metal.glint} opacity={0.85} />
      <Path d="M159.5 272C161 269.5 164.6 269.2 166.5 270.8C168 272.5 166.5 274.7 164 275.2C161.2 275.6 158.7 274.3 159.5 272Z" fill={metal.iron} />
      <Path d="M97 194a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0ZM136 188a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0ZM112 204a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0ZM74 206a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0ZM160 199a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0Z" fill={metal.band} opacity={0.7} />
      {/* Turned wooden grip. */}
      <Path d="M76 101C74 93 80 86.5 88 83.5C107 77 130 77 149 83.5C157 86.5 162.5 93.5 160 101.5C158 107.5 151 107.5 145 105C128 98.5 109 98.5 92 104.5C85.5 107 78 107.5 76 101Z" fill={metal.wood} />
      <Path d="M83 92.5C88 88.5 104 84.5 118 84.5C131 84.5 144 87 150 90.5C140 90 130 88.8 118 89C104 89.2 94 91.5 87 94.5C83 96 80.5 95 83 92.5Z" fill={metal.woodLit} />
      <Path d="M99 95.5C111 92.8 125 92.8 137 95.5M144 99C147 100 149.5 101 152 102" fill="none" stroke={metal.woodDeep} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M76 101C75 97 76 93.5 78.5 90.5C82.5 93 86 99 86 106C81 107 77 105.5 76 101ZM160 101.5C161 97.5 160.3 94 158 91C153.5 93 150 99 150 106.4C155 107.5 158.8 105.5 160 101.5Z" fill={metal.brass} />
      <Path d="M160 101.5C161 97.5 160.3 94 158 91C155.8 92 153.8 94 152.5 96.5C155 98 156 102.5 155 106.6C157.5 106 159.2 104.2 160 101.5Z" fill={metal.brassDeep} opacity={0.75} />
    </G>
  );
}

export function KettleLid() {
  return (
    <G>
      <Path d="M83 168C85 153 100 143.5 118.5 143.5C137 143.5 152 153 154 168C144 171.5 93 171.5 83 168Z" fill={color.tomato} />
      <Path d="M126 144C142 146.5 152.3 155.5 154 168C148.5 170 134 171 118.5 171C132 168 138 156 126 144Z" fill={metal.shade} opacity={0.34} />
      <Path d="M92 162C94.5 154 101 149.5 109 148C112 147.6 112.5 149.5 110 150.7C104 153.5 100.5 157.5 98.5 163C97 166.5 91 166 92 162Z" fill={color.tomatoLight} />
      <Path d="M80.5 168.5C80.5 165.5 97 164.5 118.5 164.5C140 164.5 156.5 165.5 156.5 168.5C156.5 172.5 140 174.5 118.5 174.5C97 174.5 80.5 172.5 80.5 168.5Z" fill={metal.band} />
      <Path d="M126 164.6C144 165 156.5 166 156.5 168.5C156.5 172.5 140 174.5 118.5 174.5C130 172 134 168 126 164.6Z" fill={metal.shade} opacity={0.22} />
      <Path d="M112 146C113 142 113 139 112 136L125 136C124 139 124 142 125 146Z" fill={metal.brassDeep} />
      <Path d="M107 131C107 124.5 112 121 118.5 121C125 121 130 124.5 130 131C130 137 125 139.5 118.5 139.5C112 139.5 107 137 107 131Z" fill={metal.wood} />
      <Path d="M122 121.5C127 123 130 126.3 130 131C130 137 125 139.5 118.5 139.5C125 136 126.5 128 122 121.5Z" fill={metal.woodDeep} opacity={0.6} />
      <Path d="M110.8 130C111 126.5 113.5 124.5 116.5 124.3C118.5 124.5 117.5 126 116 126.7C114.5 127.5 113.9 129 113.6 131C113.2 132.6 110.8 132.2 110.8 130Z" fill={metal.woodLit} />
    </G>
  );
}

/** A low iron ring on three stubby feet. Its lower edge is the bottom of the drawing box. */
export function Burner() {
  return (
    <G>
      <Path d="M34 298.5C60 295.5 178 295.5 206 298.5C208 300 206 300 204 300H36C34 300 32 300 34 298.5Z" fill={metal.contact} opacity={0.28} />
      <Path d="M54 289L70 289L67 300H56ZM168 289L184 289L182 300H171ZM111 290H127L125 300H113Z" fill={metal.ironDeep} />
      <Path d="M44 287C44 282.5 77 280.5 119 280.5C161 280.5 194 282.5 194 287C194 292.5 161 295 119 295C77 295 44 292.5 44 287Z" fill={metal.iron} />
      <Path d="M50 288.5C70 292 96 292.8 112 292.8C96 291.5 70 289.5 52 285.5C49 286.3 48 287.5 50 288.5Z" fill={metal.ironLit} />
    </G>
  );
}

export function Ring() {
  return <Path d="M50 286.5C52 283 80 281.5 119 281.5C158 281.5 186 283 188 286.5C186 289.5 158 291 119 291C80 291 52 289.5 50 286.5Z" fill={metal.ember} />;
}

/** One tongue of flame, standing on the ring. */
const tongue = (x: number, h: number, w: number, lean: number) => `M${x - w} 288C${x - w * 1.25} ${288 - h * 0.42} ${x - w * 0.2 + lean} ${288 - h * 0.6} ${x + lean} ${288 - h}C${x + w * 0.7 + lean * 0.4} ${288 - h * 0.62} ${x + w * 1.3} ${288 - h * 0.4} ${x + w} 288C${x + w * 0.5} 291 ${x - w * 0.5} 291 ${x - w} 288Z`;
const FLAMES = [
  [[62, 20, 7, -3], [103, 15, 6.5, 1.5], [146, 17, 6.5, -1], [180, 18, 6.5, 3]],
  [[80, 16, 6.5, -2], [124, 18, 7, 1], [165, 20, 7, 2]],
] as const;
export function Flames({ set }: { set: 0 | 1 }) {
  return (
    <G>
      {FLAMES[set].map(([x, h, w, lean]) => (
        <G key={x}>
          <Path d={tongue(x, h, w, lean)} fill={metal.flame} />
          <Path d={tongue(x, h * 0.58, w * 0.55, lean * 0.5)} fill={metal.flameLit} />
        </G>
      ))}
    </G>
  );
}
