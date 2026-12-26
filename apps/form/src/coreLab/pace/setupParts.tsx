import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import { haptic } from '../../features/shared/motion';
import type { Plan, Profile } from '../contract';
import type { PageContent } from '../intake/Page';
import type { EditTarget } from '../intake/Preview';
import { p, Txt } from './kit';
import { plural, type PacePlan } from './model';
import { Hop, Lane, run, Tap, useStill } from './motion';
import { u } from './setup.tokens';

/** What every setup picture is given. The answers and where they lead live in the intake. */
export type Setup = {
  profile: Profile; plan: PacePlan; today: Date;
  update(changes: Partial<Profile>): void;
  /** Opens one part of the plan to change it. */
  edit(step: EditTarget): void;
};
export type Words = Pick<PageContent, 'title' | 'lead'> & { primary?: string; hint?: string; secondary?: string; note?: string };

export type Size = { width: number; height: number };
// The last size of the picture area. The next question starts from it, so its drawing does not jump on arrival.
let last: Size | undefined;

/** The space a question has left for its picture. The picture is drawn to fit it, so a page rarely needs to scroll. */
export function Room({ least, most, children, style }: { least: number; most?: number; children(size: Size): ReactNode; style?: StyleProp<ViewStyle> }) {
  const screen = useWindowDimensions();
  const [size, setSize] = useState<Size>(() => last ?? { width: Math.min(screen.width, 440), height: screen.height * u.room.wait });
  const height = Math.max(least, Math.min(most ?? size.height, size.height));
  return (
    <View style={[s.room, { minHeight: least }, style]} onLayout={({ nativeEvent: { layout } }) => {
      if (!layout.width || !layout.height || (Math.abs(layout.width - size.width) < 1 && Math.abs(layout.height - size.height) < 1)) return;
      last = { width: layout.width, height: layout.height };
      setSize(last);
    }}>
      <View style={[StyleSheet.absoluteFill, s.middle]}><View style={{ width: size.width, height }}>{children({ width: size.width, height })}</View></View>
    </View>
  );
}

/** One answer. Choosing the one that is already chosen does nothing, so it never buzzes twice. */
export function Pick({ label, checked, choose, children, style, testID, give }: {
  label: string; checked: boolean; choose(): void; children: ReactNode; style?: StyleProp<ViewStyle>; testID: string; give?: number;
}) {
  return (
    <Tap role="radio" label={label} state={{ checked }} testID={testID} give={give} style={style}
      onPress={() => { if (checked) return; haptic('selection'); choose(); }}>
      {children}
    </Tap>
  );
}

/** Lifts a little when it is chosen, and stays put when another answer takes over. */
export function HopOn({ on, height = 6, children, style }: { on: boolean; height?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const [seen, setSeen] = useState({ on, beat: 0 });
  if (seen.on !== on) setSeen({ on, beat: seen.beat + Number(on) });
  return <Hop beat={seen.beat} height={height} style={style}>{children}</Hop>;
}

export function Group({ label, children, style }: { label: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={style}>{children}</View>;
}

/** The tick beside an answer. It keeps its place when the answer is not chosen, so words never shift. */
export function Chosen({ on }: { on: boolean }) {
  return <View style={[s.tick, on && s.ticked]}>{on && <Icon name="check" size={p.size.iconS} color={p.theme.onAction} />}</View>;
}

/** A quiet line that opens something underneath it. */
export function Fold({ label, open, toggle, testID }: { label: string; open: boolean; toggle(): void; testID?: string }) {
  return (
    <Tap label={label} state={{ expanded: open }} onPress={toggle} testID={testID} style={s.fold}>
      <Txt role="strong" color={p.theme.accent}>{label}</Txt>
      <Icon name={open ? 'chevron-up' : 'chevron-down'} size={p.size.iconS} color={p.theme.accent} />
    </Tap>
  );
}

/** The athlete in front of one large sun, on one lane of track. For the pages where nothing needs doing. */
export function SunScene({ width, height, reaction }: Size & { /** The athlete nods whenever this changes. */ reaction?: number }) {
  const still = useStill();
  const up = useSharedValue(still ? 1 : 0);
  useEffect(() => { up.value = still ? 1 : withTiming(1, run(1400)); }, [still, up]);
  const figure = Math.min(height, width * u.sun.wide);
  const ground = height / 2 + figure * 0.46;
  const disc = figure * u.sun.disc;
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * figure * 0.16 }] }));
  return (
    <View style={[s.scene, { height }]} pointerEvents="none">
      <Animated.View style={[s.disc, { left: (width - disc) / 2, top: ground - figure * 0.12 - disc, width: disc, height: disc }, rise]} />
      <View style={[s.under, { top: ground, height: height - ground + p.space.xl }]} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Lane d={`M${-p.space.l} ${ground}H${width + p.space.l}`} length={width + p.space.l * 2} width={u.rise.lane} color={p.color.skyBed} duration={u.time.lane} cap="butt" />
      </Svg>
      <PaperFigure decorative movement="stand" size={figure} reaction={reaction === undefined ? undefined : { kind: 'nod', key: reaction }}
        style={{ position: 'absolute', left: (width - figure) / 2, top: ground - figure * 0.945 }} />
    </View>
  );
}

/** A dumbbell stand, or a rack with a bar and a bench, cut from the same paper as the athlete. */
export function Kit({ kind, height }: { kind: 'dumbbells' | 'gym'; height: number }) {
  const { denim, coral, lilac } = p.color;
  const { ink } = p.theme;
  const frame = { stroke: denim, strokeLinecap: 'round', fill: 'none' } as const;
  return (
    <Svg width={height * u.kit.shape} height={height} viewBox="0 0 104 200">
      {kind === 'dumbbells' ? <>
        <Path d="M42 40 28 197M62 40 76 197M42 40H62M16 197H40M64 197H88" {...frame} strokeWidth={6} />
        {([[68, 15, 11], [115, 20, 13], [163, 25, 16]] as const).map(([y, half, tall]) => (
          <G key={y}>
            <Path d={`M${52 - half} ${y}H${52 + half}`} stroke={lilac} strokeWidth={7} />
            <Path d={`M${52 - half - 6} ${y - tall + 4}v${tall * 2 - 8}M${52 + half + 6} ${y - tall + 4}v${tall * 2 - 8}`} stroke={ink} strokeWidth={13} strokeLinecap="round" />
            <Path d={`M${52 - half + 3} ${y - tall + 7}v${tall * 2 - 14}M${52 + half - 3} ${y - tall + 7}v${tall * 2 - 14}`} stroke={coral} strokeWidth={5} strokeLinecap="round" />
          </G>
        ))}
      </> : <>
        <Path d="M27 26V197M77 26V197M27 26H77M16 197H38M66 197H88" {...frame} strokeWidth={6} />
        <Path d="M3 78H101" stroke={lilac} strokeWidth={5} strokeLinecap="round" />
        <Path d="M10 52v52M94 52v52" stroke={ink} strokeWidth={8} strokeLinecap="round" /><Path d="M18 62v32M86 62v32" stroke={coral} strokeWidth={6} strokeLinecap="round" />
        <Path d="M41 156H63" stroke={ink} strokeWidth={13} strokeLinecap="round" /><Path d="M43 165V196M61 165V196" {...frame} strokeWidth={5} />
      </>}
    </Svg>
  );
}

/* ---------- words ---------- */

export const sizeWords = (plan: Plan) => `${plural(plan.moves.length, 'exercise')} and ${plural(plan.total, 'set')}`;
/** "Mon, Wed and Fri" */
export const listWords = (words: readonly string[]) => words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0] ?? '';

const s = StyleSheet.create({
  room: { flexGrow: 1, marginHorizontal: -p.space.l },
  middle: { justifyContent: 'center' },
  scene: { overflow: 'hidden' },
  disc: { position: 'absolute', borderRadius: p.radius.pill, backgroundColor: p.color.sun },
  under: { position: 'absolute', left: 0, right: 0, backgroundColor: p.theme.paper },
  tick: { width: p.space.xxl - 2, height: p.space.xxl - 2, borderRadius: p.radius.pill, borderWidth: p.size.ring, borderColor: p.color.sky, alignItems: 'center', justifyContent: 'center' },
  ticked: { backgroundColor: p.theme.action, borderColor: p.theme.action },
  fold: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs, minHeight: p.size.touch, alignSelf: 'center' },
});
