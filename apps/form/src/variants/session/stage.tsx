// The room a design has to work with: size, safe areas, text size and motion settings, plus the status bar that a web
// preview has to draw for itself. Colours always come from the design.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusGlyph } from '../a/art';
import { useAccessibilityPrefs, useTextScale } from '../a/theme';
import { stageTokens as T } from './stage.tokens';

export type Stage = {
  width: number; height: number;
  /** A short phone: tighten spacing and shrink pictures, never text or targets. */
  compact: boolean;
  /** Text is much larger than usual: let rows stack and pictures give way. */
  large: boolean;
  fontScale: number; top: number; bottom: number; reduceMotion: boolean;
};
const StageContext = createContext<Stage | null>(null);
export function useStage(): Stage {
  const stage = useContext(StageContext);
  if (!stage) throw new Error('useStage needs a StageProvider');
  return stage;
}
const IS_WEB = Platform.OS === 'web';

export function StageProvider({ children }: { children: ReactNode }) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { fontScale, large } = useTextScale();
  const { reduceMotion } = useAccessibilityPrefs();
  const width = IS_WEB ? Math.min(window.width, T.maxWidth) : window.width;
  const height = IS_WEB ? Math.min(window.height, T.maxHeight) : window.height;
  const compact = height < T.compactHeight;
  const top = IS_WEB ? (compact ? T.compactTop : T.top) : insets.top;
  const bottom = IS_WEB ? (compact ? 0 : T.bottom) : insets.bottom;
  const value = useMemo<Stage>(() => ({ width, height, compact, large, fontScale, top, bottom, reduceMotion }),
    [width, height, compact, large, fontScale, top, bottom, reduceMotion]);
  return <StageContext.Provider value={value}>{children}</StageContext.Provider>;
}

/** Web only: the phone draws its own. Clear, so a full-bleed colour can run up behind it. */
export function PreviewChrome({ ink, home = ink }: { ink: string; home?: string }) {
  const { compact } = useStage();
  if (!IS_WEB) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <View style={[s.status, compact && s.statusCompact]}>
        <Text allowFontScaling={false} style={[s.time, compact && s.timeCompact, { color: ink }]}>9:41</Text>
        <View style={s.glyphs}>
          <StatusGlyph name="signal" color={ink} /><StatusGlyph name="wifi" color={ink} /><StatusGlyph name="battery" color={ink} />
        </View>
      </View>
      {compact ? null : <View style={s.islandRow}><View style={s.island} /></View>}
      {compact ? null : <View style={[s.home, { backgroundColor: home }]} />}
    </View>
  );
}

const s = StyleSheet.create({
  status: { height: T.top, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: T.sideInset },
  statusCompact: { height: T.compactTop, paddingHorizontal: T.compactInset },
  time: { fontFamily: T.font, fontSize: T.timeSize, lineHeight: T.timeLine },
  timeCompact: { fontSize: T.timeCompact, lineHeight: T.timeCompactLine },
  glyphs: { flexDirection: 'row', gap: T.glyphGap, alignItems: 'center' },
  islandRow: { position: 'absolute', top: T.islandTop, left: 0, right: 0, alignItems: 'center' },
  island: { width: T.islandWidth, height: T.islandHeight, borderRadius: T.islandHeight, backgroundColor: T.islandColor },
  home: { position: 'absolute', bottom: T.homeBottom, alignSelf: 'center', width: T.homeWidth, height: T.homeHeight, borderRadius: T.homeHeight },
});
