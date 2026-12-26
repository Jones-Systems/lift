import React, { useId, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Ellipse, G, Path } from 'react-native-svg';
import { Athlete } from '../athlete/Athlete';
import { clips } from '../athlete/poses';
import { floor } from '../athlete/render/space';
import type { Guide } from '../port';
import { play } from '../shared/alive';
import { ease } from '../shared/alive.tokens';
import type { Demo } from '../shared/demo';
import { Bay, type Light } from './Bay';
import { Copy, Symbol, useHarbor, type SymbolName } from './controls';
import { deck, ripple, wood } from './deck.tokens';
import { color, s, size } from './tokens';

const decoration = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const shoreAt = (width: number) =>
  size.shore + (size.shoreWide - size.shore) * (width - size.phone) / (size.wide - size.phone);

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
function Transport({ demo, onGuide }: { demo: Demo; onGuide?: () => void }) {
  const status = demo.pose ? demo.pose + (demo.quiet ? ' · still pose' : '') : demo.held ? 'Paused' : undefined;
  return <View style={[s.transport, s.inset]} pointerEvents="box-none">
    {!demo.quiet && <>
      <Control icon={demo.held ? 'play' : 'pause'} label={demo.held ? 'Play demonstration' : 'Pause demonstration'} onPress={demo.toggle} />
      <Control icon="replay" label="Replay demonstration" onPress={demo.replay} />
    </>}
    <View pointerEvents="none" style={[s.fill, demo.quiet ? undefined : s.middle]}>
      {status ? <View style={s.status}><Copy face="small" accessibilityLiveRegion="polite" numberOfLines={1}>{status}</Copy></View> : null}
    </View>
    <Control icon="step" label="Next key pose" value={demo.poseText} onPress={demo.step} />
    {onGuide && <Control icon="info" label="Movement guide" onPress={onGuide} />}
  </View>;
}

/** A round swim platform for the athlete to stand or lie on, seen from the same height as the figure. */
function Platform({ width, radius, top, quiet }: { width: number; radius: number; top: number; quiet: boolean }) {
  const id = 'deck' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const rx = Math.min(radius, width / 2 - deck.margin), ry = rx * deck.tilt;
  const cx = width / 2, cy = deck.ripple * ry;
  const height = cy * 2 + deck.side;
  const planks = Array.from({ length: deck.planks }, (_, i) => cy - ry + (i + 1) * ry * 2 / (deck.planks + 1));
  return <View pointerEvents="none" {...decoration} style={[s.platform, { top: top - cy, height }]}>
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: deck.still }, play(ripple, deck.pace, { quiet, loop: 'repeat', ease: ease.drift })]}>
      <Svg width={width} height={height}>
        <Ellipse cx={cx} cy={cy + deck.side} rx={rx * deck.spread} ry={ry * deck.spread} fill="none" stroke={color.white} strokeWidth={deck.line} />
      </Svg>
    </Animated.View>
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs><ClipPath id={id}><Ellipse cx={cx} cy={cy} rx={rx} ry={ry} /></ClipPath></Defs>
      <Ellipse cx={cx} cy={cy + deck.side + deck.shade} rx={rx * deck.under} ry={ry} fill={wood.shadow} opacity={deck.dim} />
      <Path d={`M${cx - rx} ${cy}V${cy + deck.side}A${rx} ${ry} 0 0 0 ${cx + rx} ${cy + deck.side}V${cy}Z`} fill={wood.side} />
      <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={wood.top} />
      <G clipPath={`url(#${id})`}>
        {planks.map(y => <Path key={y} d={`M${cx - rx} ${y}H${cx + rx}`} stroke={wood.gap} strokeWidth={deck.line} />)}
      </G>
      <Ellipse cx={cx} cy={cy} rx={rx - deck.line} ry={ry - deck.line / 2} fill="none" stroke={wood.lip} strokeWidth={deck.line} />
    </Svg>
  </View>;
}

type StageProps = { move: Guide; demo: Demo; compact?: boolean; onGuide?: () => void };
/** How far the horizon sits above the foot of the stage, so the figure stands out against the water. */
export const stageShore = (height: number) => height * deck.shore;
export function useStage(compact?: boolean) {
  const { large, wide, short, contentWidth } = useHarbor();
  const small = compact || short || contentWidth < size.compact;
  return large ? size.stageLargeText : small ? size.stageSmall : wide ? size.stageWide : size.stage;
}
/** The athlete on a platform in the bay. The bay itself belongs to the screen around it. */
export function Stage({ move, demo, compact, onGuide }: StageProps) {
  const { contentWidth } = useHarbor();
  const height = useStage(compact);
  const figure = height - deck.foot;
  const width = contentWidth * size.poseWidth;
  if (!move.movement) return null;
  const { y, metre } = floor(clips[move.movement], width / figure);
  return <View testID="workout-stage" style={[s.stage, { height }]}>
    <Platform key={move.movement} width={contentWidth} radius={metre * figure * deck.metres} top={y * figure} quiet={demo.quiet} />
    <View style={[s.figure, { height: figure, width }]}>
      <Athlete key={demo.take} movement={move.movement} variant="harbor" playing={demo.playing} phase={demo.phase}
        turnable enter label={move.name + ' demonstration' + (demo.pose ? ', ' + demo.pose.toLowerCase() + ' pose' : '')} />
    </View>
    <Transport demo={demo} onGuide={onGuide} />
  </View>;
}
