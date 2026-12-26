import React, { useId, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Athlete } from '../athlete/Athlete';
import type { Guide } from '../port';
import type { Demo } from '../shared/demo';
import { Bay } from './Bay';
import { Copy, Symbol, useHarbor, type SymbolName } from './controls';
import { color, haze, s, size } from './tokens';

const decoration = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const shoreAt = (width: number) =>
  size.shore + (size.shoreWide - size.shore) * (width - size.phone) / (size.wide - size.phone);

type Light = { light?: number; from?: number; sunrise?: boolean };
function Panorama({ inset, ...light }: Light & { inset: boolean }) {
  const { contentWidth } = useHarbor();
  const width = inset ? contentWidth - size.gutter * 2 : contentWidth;
  const height = width / size.ratio;
  return <View pointerEvents="none" {...decoration} style={StyleSheet.absoluteFill}>
    <View style={[s.image, inset ? { top: -height * size.cropStart }
      : { bottom: shoreAt(contentWidth) + size.arc - size.artTop - height }]}>
      <Bay width={width} alive {...light} />
    </View>
  </View>;
}

type HeroProps = {
  heading: string; header: ReactNode; children: ReactNode; inset?: boolean; testID: string;
} & Light;

export function Hero({ heading, header, children, inset, testID, ...light }: HeroProps) {
  const { contentWidth, wide, top, large, fontScale } = useHarbor();
  const crop = inset || large || fontScale > size.scaleUp || contentWidth < size.compact;
  const copy = <View style={[s.heroCopy, wide && s.heroWide, { paddingTop: top }]}>
    <View style={s.topBar}>{header}</View>
    <Copy testID={testID + '-greeting'} accessibilityRole="header" face="greeting">{heading}</Copy>
  </View>;
  const art = <Panorama {...light} inset={crop} />;
  if (crop) return <>
    {copy}
    <View style={s.inset}><View testID={testID + '-hero'} style={s.crop}>{art}</View></View>
    <View style={s.sheetInset}>{children}</View>
  </>;

  const shore = shoreAt(contentWidth);
  return <>
    <View testID={testID + '-hero'} style={[s.hero, { minHeight: shore + size.arc }]}>
      {art}
      {copy}
      <View style={{ minHeight: size.arc + contentWidth * size.clearSky }} />
    </View>
    <View style={[s.sheet, wide && s.sheetWide]}>{children}</View>
  </>;
}

function Control({ icon, label, value, onPress }: { icon: SymbolName; label: string; value?: string; onPress(): void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    accessibilityValue={value ? { text: value } : undefined}
    style={({ pressed }) => [s.control, pressed && s.press]}>
    <Symbol name={icon} width={size.small} />
  </Pressable>;
}

/** Demonstration transport: frequent controls act at once; reduced motion keeps a still that steps by hand. */
export function Transport({ demo, onGuide }: { demo: Demo; onGuide?: () => void }) {
  const status = demo.pose ? demo.pose + (demo.quiet ? ' · still pose' : '') : demo.held ? 'Paused' : undefined;
  return <View style={[s.transport, s.inset]}>
    {!demo.quiet && <>
      <Control icon={demo.held ? 'play' : 'pause'} label={demo.held ? 'Play demonstration' : 'Pause demonstration'} onPress={demo.toggle} />
      <Control icon="replay" label="Replay demonstration" onPress={demo.replay} />
    </>}
    <Copy face="small" accessibilityLiveRegion="polite" numberOfLines={1} style={[s.fill, s.muted, demo.quiet ? undefined : s.center]}>{status ?? ''}</Copy>
    <Control icon="step" label="Next key pose" value={demo.poseText} onPress={demo.step} />
    {onGuide && <Control icon="info" label="Movement guide" onPress={onGuide} />}
  </View>;
}

type StageProps = { move: Guide; demo: Demo; compact?: boolean; light?: number; onGuide?: () => void };
export function Stage({ move, demo, compact, light, onGuide }: StageProps) {
  const { large, wide, short, contentWidth } = useHarbor();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const small = compact || short || contentWidth < size.compact;
  const height = large ? size.stageLargeText : small ? size.stageSmall : wide ? size.stageWide : size.stage;
  const figure = large ? size.figureLargeText : small ? size.figureSmall : wide ? size.figureWide : size.figure;
  const top = small ? size.stageSmallOffset : wide ? size.stageWideOffset : size.stageOffset;
  return <><View testID="workout-stage" style={[s.stage, { height }]}>
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.centered]} {...decoration}>
      {!large && <View style={[s.stageArt, { top }]}><Bay width={size.wide} light={light} alive={!demo.quiet} /></View>}
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            {haze.map(stop => <Stop key={stop.at} offset={stop.at} stopColor={stop.tint} stopOpacity={stop.opacity} />)}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={'url(#' + id + ')'} />
      </Svg>
    </View>
    {move.movement ? <View style={[s.figure, { height: figure, width: contentWidth * size.poseWidth }]}>
      <Athlete key={demo.take} movement={move.movement} variant="harbor" playing={demo.playing} phase={demo.phase}
        turnable enter label={move.name + ' demonstration' + (demo.pose ? ', ' + demo.pose.toLowerCase() + ' pose' : '')} />
    </View> : null}
  </View>
    {move.movement ? <Transport demo={demo} onGuide={onGuide} /> : null}
  </>;
}
