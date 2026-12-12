import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { stepPosition, type OnboardingScreenV2 } from '../../../features/onboarding/flow';
import { visibleRows, type BuildRow } from '../../../features/onboarding/v3/BuildingRows';
import type { OnboardingFeatures } from '../../../features/onboarding/v3/flags';
import type { StageDrive, StageMovement, StageRibbon, StageSize } from '../../../features/onboarding/v3/Stage';
import { useAppActive } from '../../../features/onboarding/v3/useAppActive';
import { WeekRibbon } from '../../../features/onboarding/v3/WeekRibbon';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { Entrance } from '../../../features/shared/motionPrimitives';
import { Gutter } from '../../../features/shared/ui';
import { useTextScale } from '../../../variants/a/theme';
import type { Direction, SceneProps } from '../../contract';

type Props = {
  design: Direction; screen: OnboardingScreenV2; drive: StageDrive; movement: StageMovement; size: StageSize;
  ribbon: StageRibbon | null; features: OnboardingFeatures; rows: readonly BuildRow[]; paused: boolean;
};

function sceneFor({ screen, drive, movement, features, rows }: Props): Omit<SceneProps, 'height'> {
  if (screen === 'welcome') return { kind: 'welcome', reduced: !features.stageFigureDemos };
  if (screen === 'week') return { kind: 'today', movement: 'squat', reduced: true };
  if (screen === 'commit') return { kind: 'community', reduced: true };
  if (screen === 'try') {
    return drive.kind === 'celebrate' ? { kind: 'recap', count: 1, total: 1, reduced: !features.tryRepFigure }
      : { kind: 'practice', movement, count: 0, total: 1, reduced: !features.tryRepFigure };
  }
  if (screen === 'building' || drive.kind === 'celebrate') {
    const visible = visibleRows(rows);
    const count = visible.filter(row => row.status === 'done' || row.status === 'skipped').length;
    if (drive.kind === 'celebrate') return { kind: 'ready', count, total: visible.length, reduced: false };
    return { kind: 'plan', count, total: visible.length, movement: 'stand', reduced: true };
  }
  const position = stepPosition(screen);
  return {
    kind: 'plan', movement, count: position?.question, total: position?.total,
    reduced: drive.kind !== 'once' || !features.stageFigureDemos,
  };
}

export function LiveStage(props: Props) {
  const { design: { Scene, theme }, screen, size, ribbon, paused } = props;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { large, fontScale } = useTextScale();
  const reduce = useReduceMotion();
  const active = useAppActive();
  if (size === 'hidden') return null;
  const scene = sceneFor(props);
  const welcome = screen === 'welcome';
  const tall = welcome || screen === 'try';
  const compact = large || height < 700;
  const available = height - insets.top - insets.bottom;
  let artHeight = compact ? 64 : ribbon ? 100 : 120;
  if (tall) {
    const room = compact ? available * 0.26 : Math.max(164, available - (welcome ? 454 : 506));
    artHeight = Math.round(Math.min(width * (theme.id === 'grove' ? 0.84 : 0.78), room));
  } else if (screen === 'goals') {
    // Reserve space for the question, five full-size choices and the disabled footer.
    // Keep this independent of selection so a tap doesn't shift the next target.
    const roomForArt = available - 728 * Math.max(1, fontScale);
    if (roomForArt < 48) return null;
    artHeight = Math.min(112, Math.round(roomForArt));
  } else if (screen === 'week' || screen === 'commit') {
    const share = screen === 'week' ? 0.36 : 0.32;
    artHeight = Math.round(Math.min(width * 0.78, available * (compact ? 0.23 : share)));
  } else if (scene.kind === 'ready') {
    // Leave room for the plan, its weekly schedule and both actions on phones with larger safe areas.
    artHeight = compact ? 126 : Math.round(Math.min(width * 0.78, available * 0.31, Math.max(126, available - 570)));
  } else if (size === 'hero') {
    artHeight = compact ? 126 : 206;
  } else if (size === 'building') {
    artHeight = compact ? 96 : 160;
  }
  return (
    <View testID="a-stage" style={{ gap: v3.space.s8, paddingVertical: welcome && !compact ? 16 : 6 }}>
      <View testID="a-figure" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Entrance testID={`live-${theme.id}-${scene.kind}`} play={scene.kind === 'ready'} from="up" distance={12}>
          <Scene {...scene} height={artHeight} reduced={scene.reduced || paused || reduce || !active} />
        </Entrance>
      </View>
      {ribbon && <Gutter><WeekRibbon {...ribbon} /></Gutter>}
    </View>
  );
}
