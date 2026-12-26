// Where the camera stands. The living figure and the still picture share this, so both show the very same shot.
import type { Light } from './looks';

/** Whole: head to foot. Close: from the head down, as large as the page allows, with the legs running out of the shot. Or in on one height of the body, in metres. */
export type ShotKind = 'whole' | 'close' | { at: number; span: number };
export type Room = { width: number; height: number; /** Kept free for words above, and for choices below. */ top: number; bottom: number };
/** What the movement needs, in metres: height, and half the width as seen. */
export type Reach = { tall: number; wide: number };

/** Pixels to a metre, the floor line and the middle of the host. */
export function frame({ width, height, top, bottom }: Room, { tall, wide }: Reach, shot: ShotKind = 'whole', side = 0): { perMetre: number; floorY: number; midX: number } {
  const room = Math.max(120, height - top - bottom), midX = width * (0.5 + side), half = Math.max(0.5, wide);
  if (typeof shot === 'object') { const perMetre = Math.min(room / shot.span, width * 1.15); return { perMetre, floorY: top + room / 2 + shot.at * perMetre, midX }; }
  const whole = Math.min(room / Math.max(1.8, tall), width * (0.47 - Math.abs(side)) / half);
  if (shot === 'whole') return { perMetre: whole, floorY: height - bottom, midX };
  const perMetre = Math.max(whole, Math.min(room / Math.max(1.15, tall - 0.62), width * 0.56 / half)); return { perMetre, floorY: top + Math.max(1.8, tall) * perMetre, midX };
}
/** The sun behind the host. Every hour has its own place for it. */
export function sunAt(light: Pick<Light, 'sunAt'>, width: number, perMetre: number, floorY: number): { x: number; y: number; r: number } {
  const [aside, up, big] = light.sunAt; return { x: width * (0.5 + aside), y: floorY - perMetre * up, r: Math.min(width * 0.4, perMetre * 0.72) * big };
}
