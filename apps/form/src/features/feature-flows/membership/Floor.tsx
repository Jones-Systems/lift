// The deep lower part every membership page ends in: edge to edge, down to the foot of the page, with the page's actions standing on it.
// It is the same deep tone reporting uses, so the two flows read as one family.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GradientFill, useFlowEnv } from '../kit';
import { Arrive, On } from '../calm/Room';
import { calm, tones } from '../calm/tokens';
import { member } from './membership-tokens';

export function Floor({ children, name, low }: {
  children: ReactNode;
  /** What stands on it. When that changes, the new content arrives and the floor stays. */
  name: string;
  /** Only as tall as its content, so the words above get the room. */
  low?: boolean;
}) {
  const { height, gutter } = useFlowEnv();
  const short = height < member.stage.short;
  const c = tones.deep;
  return (
    <View style={[s.floor, !low && s.grow, { backgroundColor: c.foot }]}>
      <View style={s.light} pointerEvents="none" aria-hidden><GradientFill stops={[[0, c.top, 1], [1, c.foot, 1]]} /></View>
      <On tone="deep">
        <Arrive key={name} style={[s.stage, !low && s.grow, short && s.stageShort, { paddingHorizontal: gutter }]}>{children}</Arrive>
      </On>
    </View>
  );
}

const s = StyleSheet.create({
  grow: { flexGrow: 1 },
  floor: { borderTopLeftRadius: member.stage.radius, borderTopRightRadius: member.stage.radius, borderCurve: 'continuous', overflow: 'hidden' },
  light: { ...StyleSheet.absoluteFill },
  stage: { paddingTop: member.stage.paddingTop, paddingBottom: calm.dock.fade, gap: calm.space.near },
  stageShort: { paddingTop: calm.space.base, gap: calm.space.small },
});
