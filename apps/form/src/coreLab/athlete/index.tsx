import { createContext, memo, useContext } from 'react';
import { View } from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, type Joint } from '../../features/shared/figure/rig';
import type { FigureMovement, FigureRendererProps, IllustrationRenderer } from '../../features/shared/illustration';
import { t } from '../../features/shared/tokens';
import type { Edition } from '../contract';
import { launchOptions } from '../launch';
import { Forearm, Hand, Sleeve } from './Arms';
import { Calf, Head, Jersey, Shoe, Thigh, Waist } from './Body';
import { CALF_RAIL } from './calf';
import { AthleteGrip, AthleteMat, type Grip } from './grip';
import { cut, inks } from './inks';
import { usePose } from './pose';

// Edition belongs to the enclosing studio, never to a shared clip or global theme.
export const AthleteEdition = createContext<Edition>(launchOptions(null)?.edition ?? 'dawn');

type ArtProps = { move: FigureMovement; edition: Edition; grip: Grip; testID?: string };

function Artwork({ joint, far, move, edition, grip, testID }: ArtProps & { joint: Joint; far: boolean }) {
  const p = inks[edition];
  switch (joint) {
    case 'neck':
      return <Head p={p} edition={edition} supine={move === 'bridge' || move === 'deadbug' || move === 'press'} />;
    case 'spine': return <Jersey p={p} edition={edition} />;
    case 'pelvis': return <Waist p={p} />;
    case 'shoulderNear': case 'shoulderFar': return <Sleeve p={p} far={far} />;
    case 'elbowNear': case 'elbowFar': return <Forearm p={p} far={far} />;
    case 'wristNear': case 'wristFar': return <Hand p={p} far={far} move={move} grip={grip} testID={testID} />;
    case 'hipNear': case 'hipFar': return <Thigh p={p} far={far} />;
    case 'kneeNear': case 'kneeFar': return <Calf p={p} far={far} />;
    case 'ankleNear': case 'ankleFar': return <Shoe p={p} far={far} />;
  }
}

// Give coincident limbs a little perspective. A constant horizontal offset
// for the entire far chain keeps the soles level and all joint angles intact.
// Keep the actual braced contacts and staggered stances in the clip plane.
function depth(joint: Joint, move: FigureMovement) {
  switch (joint) {
    case 'hipFar': case 'kneeFar': case 'ankleFar':
      return move === 'row' || move === 'split' || move === 'deadbug' ? 0 : 8;
    case 'shoulderFar': case 'elbowFar': case 'wristFar':
      return move === 'wallpush' || move === 'row' || move === 'deadbug' ? 0 : 6;
    default: return 0;
  }
}

type CardProps = ArtProps & { index: number; solved: SharedValue<number[]>; scale: number };

const Card = memo(function Card({ index, solved, scale, edition, move, grip, testID }: CardProps) {
  const { joint, reach, side, id } = RIG_PARTS[index];
  const cardID = testID && `${testID}-${id}`;
  const offset = depth(joint, move);
  const motion = useAnimatedStyle(() => {
    const frame = solved.value;
    return {
      transform: [
        { translateX: (frame[index * 3] + offset) * scale },
        { translateY: frame[index * 3 + 1] * scale },
        { rotate: `${frame[index * 3 + 2]}deg` },
      ],
    };
  });

  // Extra paper around the hair, kneecaps and bells. The pivot is the origin.
  const r = joint === 'neck' ? 40 : joint === 'wristFar' && grip === 'goblet' ? 34 : reach + 4;
  const box = 2 * r * scale;
  return (
    <Reanimated.View testID={cardID} pointerEvents="none"
      style={[{ position: 'absolute', left: -box / 2, top: -box / 2, width: box, height: box }, motion]}>
      <Svg width={box} height={box} viewBox={`${-r} ${-r} ${2 * r} ${2 * r}`}>
        <Artwork joint={joint} far={side === 'far'} move={move} edition={edition} grip={grip} testID={cardID} />
      </Svg>
    </Reanimated.View>
  );
});

// The V3 mat silhouette, ground line and brace face stay in the shared rig's coordinates.
const mat = 'M14 229C10 222 42 218.5 120 218C190 217.5 227 217.5 229.5 223.5C232 231 199 235.5 130 236C61 236.5 18 235.5 14 229Z';
const viewBox = `0 0 ${RIG_BOX.width} ${RIG_BOX.height}`;

function BalanceRail({ edition, testID }: { edition: Edition; testID?: string }) {
  const p = inks[edition];
  const height = RIG_BOX.ground - CALF_RAIL.top;
  return (
    <G transform={`translate(${CALF_RAIL.left} ${CALF_RAIL.top})`}>
      {[9, 43].map(x => (
        <G key={x} transform={`translate(${x} 0)`}>
          <Path fill={p.seam} opacity={0.3} d={`M-10 ${height}q9-2 23-1l4 2q-22 2-27-1Z`} />
          <Path fill={p.back} {...cut}
            d={`M-3 6H3V${height - 5}l5 2v3H-8v-3l5-2Z`} />
          <Path fill={p.seam} d={`M-2 11L1 12V${height - 6}h-3Z`} />
          <Path fill={p.stripe} d={`M-6 ${height - 3}l4-2h4l3 2Z`} />
        </G>
      ))}
      <Path testID={testID && `${testID}-rail`} fill={p.ink} {...cut}
        d="M3 0H49Q52 0 52 4Q52 9 49 9H3Q0 9 0 5Q0 1 3 0Z" />
      <Path fill={p.seam} d="M1 4Q1 1 4 1H48L50 3Z" />
      <Path fill={p.stripe} d="M38 1H41L39 5H36ZM43 1H46L44 5H41Z" />
    </G>
  );
}

const Figure = memo(function Figure(props: FigureRendererProps) {
  const { size, testID } = props;
  const edition = useContext(AthleteEdition);
  const grip = useContext(AthleteGrip);
  const hasMat = useContext(AthleteMat);
  const { solved, base, at, move } = usePose(props, grip === 'goblet');
  const scale = size / RIG_BOX.width;
  const height = RIG_BOX.height * scale;
  const wall = base.prop?.x;
  const shadow = Math.max(36, base.anchor === 'nearAnkle' ? at[0] + 11 : at[0]);
  return (
    <View testID={testID} pointerEvents="none" style={{ width: size, height }}>
      {/* Resize the assembled figure once so the moving joints and their
          artwork stay in the same coordinate system during rotation. */}
      <View style={{ width: RIG_BOX.width, height: RIG_BOX.height, transformOrigin: 'top left', transform: [{ scale }] }}>
      <Svg width={RIG_BOX.width} height={RIG_BOX.height} viewBox={viewBox}>
        {wall !== undefined && (
          <>
            <Path testID={testID && `${testID}-wall`} {...cut} fill={t.color.art.mat}
              d={`M${wall} 228V30q4-4 11-2v200Z`} />
            <Path fill={inks[edition].seam} d={`M${wall} 228V30l3-1v199Z`} />
          </>
        )}
        {hasMat && <Path fill={t.color.art.mat} d={mat} />}
        <Path fill={inks[edition].seam} opacity={0.3}
          d={`M${shadow - 20} 226q12-3 44-1l5 2q-37 4-49-1Z`} />
        {move === 'calf' && <BalanceRail edition={edition} testID={testID} />}
      </Svg>
      {RIG_PAINT_ORDER.map(index => (
        <Card key={RIG_PARTS[index].id} index={index} solved={solved} scale={1} move={move} edition={edition}
          grip={grip} testID={testID} />
      ))}
      </View>
    </View>
  );
});

export const studioAthlete: IllustrationRenderer = {
  id: 'studio-athlete',
  supports: () => true,
  Figure,
};
