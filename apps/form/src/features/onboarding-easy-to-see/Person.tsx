// The app's one person, shown in the very movement the words beside it are about. Large and moving it is the live 3D
// person; small and moving, the library's moving picture; otherwise a still of the clearest moment, or of the start.
import { Image, View } from 'react-native';
import { bodyCredit, figureCredit } from '../../movements/figure/body/credits';
import { stills } from '../../movements/figure/body/stills';
import { Mover } from '../../movements/figure/Mover';
import { Moving } from '../../movements/figure/Moving';
import { movementById } from '../../movements/data/movements';
import { Say, useLook } from './look';
import type { PoseId } from './model';
import { credit as CREDIT, person as P } from './tokens';

export function Person({ pose, size, play, start, label }: { pose: PoseId; size: number; play?: boolean; /** Shows the start of the movement. */ start?: boolean; /** Said by a screen reader; without it the picture is decoration for the words beside it. */ label?: string }) {
  const { still } = useLook();
  const moving = !!play && !still, box = { width: size, height: size };
  return (
    <View style={box} pointerEvents="none" accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} aria-hidden={!label} accessibilityElementsHidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}>
      {moving && size >= P.live ? <Mover item={movementById[pose]} playing label={label ?? ''} /> : moving ? <Moving id={pose} size={size} playing /> : <Image accessible={false} source={stills[pose][start ? 1 : 0]} style={box} resizeMode="contain" />}
    </View>
  );
}

/** Who made the person. Shown once, at the end; the app keeps it under Help. */
export const Credit = () => <Say role="small" soft style={{ fontSize: CREDIT.size, lineHeight: CREDIT.line }}>{`${bodyCredit} ${figureCredit}`}</Say>;
