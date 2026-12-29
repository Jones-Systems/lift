// A picture of the body in the same room: while the live one loads, where a browser cannot draw 3D, and on a phone app.
import { useState } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { JOINTS_AT, LIGHTS, SIZES, STILLS, type Standing, type StillId } from '../stills';
import { gearOf } from './gear';
import { LOOKS, WALLS } from './looks';
import type { BodyStageProps, PoseId } from './stageProps';

type Props = Pick<BodyStageProps, 'pose' | 'mode' | 'at' | 'gear' | 'main' | 'help' | 'strength' | 'joints' | 'look' | 'wall' | 'shot' | 'top' | 'bottom' | 'left' | 'right' | 'label' | 'testID'>;
/** Width of the ring round a marked joint, and how far a body beside words may reach over their edge. */
const LINE = 1.5, OVER = 1.35, /** How much of its light lies over the joint. */ GLOW = 0.32;
/** Whether the camera stands behind the body. */
const behind = (turn: number): boolean => Math.cos(turn * Math.PI / 180) < -0.3;
/** Movements without equipment begin in a plain stand, so its picture serves for their first moment. */
const FROM_STANDING: readonly PoseId[] = ['stand', 'sit-to-stand', 'bodyweight-hinge', 'step-back-lunge', 'bodyweight-calf-raise', 'reach-up'];
function stillOf(pose: PoseId, at: number, turn: number, gear: Props['gear']): StillId {
  const fit = gearOf(pose, gear); if (pose === 'stand' || (!fit && at < 0.25 && FROM_STANDING.includes(pose))) return behind(turn) ? 'stand-back' : 'stand';
  const id = pose === 'push-up' && at < 0.25 ? 'push-up-top' : pose, geared = `${id}+${fit}`; return geared in SIZES ? geared as StillId : id as StillId;
}

export function Stills({ pose, mode, at = 0, gear, main, help, strength = 1, joints = [], look, wall = 'green', shot, top, bottom, left = 0, right = 0, label, testID }: Props) {
  const screen = useWindowDimensions(), [own, setOwn] = useState<{ w: number; h: number } | null>(null), W = own?.w ?? screen.width, H = own?.h ?? screen.height;
  const id = stillOf(pose, mode === 'hold' ? at : 1, shot.turn, gear), standing: Standing | null = id === 'stand' || id === 'stand-back' ? id : null, [w, h] = SIZES[id];
  // The picture fits the part of the screen that no words cover, and stands in the middle of it.
  const roomW = Math.max(1, W - left - right), roomH = Math.max(1, H - top - bottom), k = Math.min(roomW * (left + right > 0 ? OVER : 1) / w, roomH / h), wide = w * k, tall = h * k, art = { width: wide, height: tall };
  const lights = standing ? [...help.filter((g) => !main.includes(g)).map((g) => LIGHTS[look][standing].help[g]), ...main.map((g) => LIGHTS[look][standing].main[g])].filter((x) => !!x) : [], { ring, joint } = LOOKS[look];
  return (
    <View testID={testID} accessible={!!label} accessibilityRole="image" accessibilityLabel={label} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; if (width && (width !== own?.w || height !== own.h)) setOwn({ w: width, h: height }); }} style={[StyleSheet.absoluteFill, s.room, { backgroundColor: WALLS[look][wall].edge }]}>
      <View style={[s.art, art, { left: left + (roomW - wide) / 2, top: top + (roomH - tall) / 2 }]}>
        <Image source={STILLS[look][id]} style={[s.art, art]} accessible={false} />
        {lights.map((source, i) => <Image key={i} source={source} style={[s.art, art, { opacity: strength }]} accessible={false} />)}
        {standing ? joints.flatMap((j) => JOINTS_AT[standing][j].map(([x, y, r], i) => { const R = Math.max(9, r * tall), place = { left: x * wide - R, top: y * tall - R, width: R * 2, height: R * 2, borderRadius: R }; return (
          <View key={`${j}${i}`} style={[s.art, place, { borderWidth: LINE, borderColor: ring }]}><View style={[StyleSheet.absoluteFill, { borderRadius: R, backgroundColor: joint, opacity: GLOW }]} /></View>
        ); })) : null}
      </View>
    </View>
  );
}
const s = StyleSheet.create({ room: { overflow: 'hidden' }, art: { position: 'absolute' } });
