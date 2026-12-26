// The things a movement needs around it, drawn thin and true to size in the person's own space.
import type { SceneId } from './poses';
import type { ArtTones } from './arttokens';

export type Piece = Readonly<{
  d: string;
  tone: keyof ArtTones;
  /** Stroke weight; a filled shape when missing. */
  line?: number;
  /** Left out of the easier-to-see look. */
  detail?: boolean;
}>;

type Scene = Readonly<{ shadow: readonly [number, number]; pieces: readonly Piece[] }>;

// Heights that hands, seats and feet rely on: seats 189, worktops 128, chair backs and rails 125.5,
// benches 179.4, steps 201.3, floor 229.
export const SCENES: Readonly<Record<SceneId, Scene>> = {
  none: { shadow: [122, 40], pieces: [] },
  chair: {
    shadow: [100, 54],
    pieces: [
      { d: 'M63 227L68.5 194L60.5 119M118 227L115.5 194M65.5 211L117 211', tone: 'propDeep', line: 3 },
      { d: 'M68 194L118 194', tone: 'prop', line: 3.6 },
      { d: 'M71 190.7L116 190.7', tone: 'propTop', line: 3.4 },
      { d: 'M68.5 172L62.5 124', tone: 'propTop', line: 3.4 },
    ],
  },
  'chair-back': {
    shadow: [150, 62],
    pieces: [
      { d: 'M147.5 227L153 194L145 128M203 227L200.5 194M150 211L202 211', tone: 'propDeep', line: 3 },
      { d: 'M152.5 194L203 194', tone: 'prop', line: 3.6 },
      { d: 'M155.5 190.7L201 190.7', tone: 'propTop', line: 3.4 },
      { d: 'M153 172L147.5 133', tone: 'propTop', line: 3.4 },
      { d: 'M142.5 127.3L149 127.3', tone: 'propDeep', line: 3.6 },
    ],
  },
  counter: {
    shadow: [134, 88],
    pieces: [
      { d: 'M183 222L220 222L220 228L183 228Z', tone: 'iron' },
      { d: 'M180 132L222 132L222 222L180 222Z', tone: 'cabinet' },
      { d: 'M180.5 151L221.5 151M201 151L201 222', tone: 'stoneDeep', line: 0.9, detail: true },
      { d: 'M196 141.5L206 141.5M197.5 158L197.5 170M204.5 158L204.5 170', tone: 'iron', line: 1.5, detail: true },
      { d: 'M177 130.2L224 130.2', tone: 'propDeep', line: 4.4 },
    ],
  },
  bench: {
    shadow: [140, 74],
    pieces: [
      { d: 'M160 188L157 226.5M198 188L201 226.5M151.5 227.4L163 227.4M195 227.4L206.5 227.4M159 212L199.5 212', tone: 'iron', line: 2.8 },
      { d: 'M151 187.6L207 187.6', tone: 'metal', line: 2.4 },
      { d: 'M151 182.6L207 182.6', tone: 'propDeep', line: 6.4 },
    ],
  },
  step: {
    shadow: [148, 72],
    pieces: [
      { d: 'M134 208L200 208L205 228.5L129 228.5Z', tone: 'iron' },
      { d: 'M133.5 214.5L200.5 214.5M132 221L202 221', tone: 'metal', line: 1, detail: true },
      { d: 'M130 204.4L204 204.4', tone: 'metal', line: 6 },
    ],
  },
  post: {
    shadow: [146, 84],
    pieces: [
      { d: 'M199 227.4L225 227.4', tone: 'metal', line: 3 },
      { d: 'M212 226L212 86', tone: 'iron', line: 4 },
      { d: 'M212 108.5L212 115.5', tone: 'metal', line: 6.4 },
    ],
  },
  mat: {
    shadow: [122, 88],
    pieces: [
      { d: 'M36.5 227.3C34.5 224.8 30.5 226 30.8 228.6C31.100 231 34 231 38 231L211 231', tone: 'mat', line: 3.2 },
    ],
  },
  // Outdoors. Seats, rails and steps keep the height of the indoor ones, so hands and feet land the same.
  'park-bench': {
    shadow: [100, 56],
    pieces: [
      { d: 'M76 196C75 210 70 220 64 227M111 196C112 210 116 220 121 227M68 196L118 196M71 196C69 172 64 146 57 120', tone: 'iron', line: 3 },
      { d: 'M67.5 168C84 163 104 164 110 170C113.5 174 113 185 112.5 195', tone: 'iron', line: 2.6 },
      { d: 'M72 191.2L82 191.2M87 191.2L97 191.2M102 191.2L117 191.2', tone: 'propDeep', line: 4 },
      { d: 'M73.5 180L71.3 167M70 160L67.3 147M65.6 140L62 126', tone: 'propDeep', line: 4 },
    ],
  },
  railing: {
    shadow: [152, 66],
    pieces: [
      { d: 'M154 130L154 227M208 130L208 227', tone: 'iron', line: 3.4 },
      { d: 'M163 140L163 216M181 140L181 216M199 140L199 216', tone: 'iron', line: 1.4 },
      { d: 'M172 140L172 216M190 140L190 216', tone: 'iron', line: 1.4, detail: true },
      { d: 'M154 139L216 139M154 217L216 217', tone: 'iron', line: 2 },
      { d: 'M143 128L217 128', tone: 'propDeep', line: 5 },
    ],
  },
  wall: {
    shadow: [136, 90],
    pieces: [
      { d: 'M182 133L221 133L222 228.5L181 228.5Z', tone: 'stone' },
      { d: 'M182 152L221 152M182 171L221 171M181.5 190L221.5 190M181.5 209L221.5 209M203 134L203 152M193 152L193 171M212 152L212 171M202 171L202 190M192 190L192 209M211 190L211 209M203 209L203 228', tone: 'stoneDeep', line: 0.9, detail: true },
      { d: 'M178.5 131.2L224.5 131.2', tone: 'stoneTop', line: 6 },
    ],
  },
  'flat-bench': {
    shadow: [140, 74],
    pieces: [
      { d: 'M160 189C160 206 158 218 153 227M198 189C198 206 200 218 205 227M160 208L198 208', tone: 'iron', line: 3 },
      { d: 'M149 181.6L209 181.6', tone: 'prop', line: 4 },
      { d: 'M150 187.2L208 187.2', tone: 'propDeep', line: 3.4 },
    ],
  },
  'stone-step': {
    shadow: [150, 76],
    pieces: [
      { d: 'M129 206L210 206L210 228.5L129 228.5Z', tone: 'stone' },
      { d: 'M156 207L156 228M184 207L184 228', tone: 'stoneDeep', line: 0.9, detail: true },
      { d: 'M128.5 203.900L210.5 203.900', tone: 'stoneTop', line: 5 },
    ],
  },
};

/** What stands in for each piece of furniture outdoors. */
export const OUTDOORS: Readonly<Partial<Record<SceneId, SceneId>>> = {
  chair: 'park-bench', 'chair-back': 'railing', counter: 'wall', bench: 'flat-bench', step: 'stone-step',
};
