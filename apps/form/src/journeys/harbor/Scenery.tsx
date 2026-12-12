import React, { useEffect, useId, useState, type ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Athlete } from '../athlete/Athlete';
import type { Guide } from '../port';
import { Button, Copy, Round, useHarbor } from './controls';
import { haze, motion, s, size } from './tokens';

const dawn = require('../../../assets/journeys/dawn.jpg');
const day = require('../../../assets/journeys/day.jpg');
const decoration = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const shoreAt = (width: number) =>
  size.shore + (size.shoreWide - size.shore) * (width - size.phone) / (size.wide - size.phone);

function Panorama({ finished, quiet, inset }: { finished: boolean; quiet: boolean; inset: boolean }) {
  const { contentWidth } = useHarbor();
  const [ready, setReady] = useState(false);
  const light = useSharedValue(quiet ? 1 : 0);
  useEffect(() => {
    if (quiet) light.value = 1;
    else if (ready) light.value = withTiming(1, { duration: motion.light, easing: Easing.bezier(...motion.out) });
  }, [light, quiet, ready]);
  const style = useAnimatedStyle(() => ({ opacity: light.value }));
  const height = (inset ? contentWidth - size.gutter * 2 : contentWidth) / size.ratio;
  const dimensions = inset
    ? [s.image, { height, top: -height * size.cropStart }]
    : [s.image, { height, bottom: shoreAt(contentWidth) + size.arc - size.artTop - height }];
  return <View pointerEvents="none" {...decoration} style={StyleSheet.absoluteFill}>
    <Image source={dawn} style={dimensions} accessible={false} fadeDuration={0} />
    {finished && <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Image source={day} style={dimensions} accessible={false} onLoad={() => setReady(true)} fadeDuration={0} />
    </Animated.View>}
  </View>;
}

type HeroProps = {
  heading: string; header: ReactNode; children: ReactNode; finished?: boolean; quiet: boolean;
  inset?: boolean; testID: string;
};

export function Hero({ heading, header, children, finished = false, quiet, inset, testID }: HeroProps) {
  const { contentWidth, wide, top, large, fontScale } = useHarbor();
  const crop = inset || large || fontScale > size.scaleUp || contentWidth < size.compact;
  const copy = <View style={[s.heroCopy, wide && s.heroWide, { paddingTop: top }]}>
    <View style={s.topBar}>{header}</View>
    <Copy testID={testID + '-greeting'} accessibilityRole="header" face="greeting">{heading}</Copy>
  </View>;
  const art = <Panorama finished={finished} quiet={quiet} inset={crop} />;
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

export function usePlayback(quiet: boolean) {
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState(size.still);
  return {
    playing: !quiet && !paused, phase: quiet ? phase : undefined,
    control: <Round icon={quiet ? 'step' : paused ? 'play' : 'pause'}
      label={quiet ? 'Next demonstration pose' : paused ? 'Play demonstration' : 'Pause demonstration'}
      onPress={() => quiet ? setPhase(p => (p + size.phaseStep) % 1) : setPaused(p => !p)} />,
  };
}

type StageProps = {
  move: Guide; playback: ReturnType<typeof usePlayback>; compact?: boolean;
  onGuide?: () => void; onCues?: () => void;
};
export function Stage({ move, playback, compact, onGuide, onCues }: StageProps) {
  const { large, wide, short, contentWidth } = useHarbor();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const small = compact || short || contentWidth < size.compact;
  const height = large ? size.stageLargeText : small ? size.stageSmall : wide ? size.stageWide : size.stage;
  const figure = large ? size.figureLargeText : small ? size.figureSmall : wide ? size.figureWide : size.figure;
  const top = small ? size.stageSmallOffset : wide ? size.stageWideOffset : size.stageOffset;
  return <><View testID="workout-stage" style={[s.stage, { height }]}>
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.centered]} {...decoration}>
      {!large && <Image source={dawn} style={[s.stageArt, { top }]} accessible={false} fadeDuration={0} />}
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
      <Athlete movement={move.movement} variant="harbor" playing={playback.playing} phase={playback.phase}
        label={move.name + ' demonstration'} />
    </View> : null}
  </View>
    {(onCues || onGuide) && <View style={[s.between, s.inset]}>
      {onCues && <Button kind="link" icon="cues" label="Choose cues" onPress={onCues} />}
      {onGuide && <Button kind="link" icon="play" label="Watch demo" onPress={onGuide} />}
    </View>}
  </>;
}
