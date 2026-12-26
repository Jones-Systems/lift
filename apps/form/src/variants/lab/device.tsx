// Safe areas and the preview's stand-in status bar. On a real phone the system draws its own and only the insets are used.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Platform, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTextScale } from '../a/theme';
import { device, deviceStyles as s } from './device.tokens';

export type Device = {
  top: number; bottom: number; width: number; height: number;
  /** A small phone: tighten imagery first, never text or targets. */
  short: boolean;
  /** Multiply font sizes and line heights by this (the preview's larger-text setting; a real phone scales by itself). */
  textScale: number;
  /** True at the accessibility text sizes: stack side-by-side things, drop decoration, keep every word. */
  large: boolean;
};
const DeviceContext = createContext<Device>({ top: 0, bottom: 0, ...device.column, short: false, textScale: 1, large: false });
export const useDevice = (): Device => useContext(DeviceContext);

const WEB = Platform.OS === 'web';

export function DeviceProvider({ children }: { children: ReactNode }) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { fontScale } = useTextScale();
  const width = WEB ? Math.min(window.width, device.column.width) : window.width;
  const height = WEB ? Math.min(window.height, device.column.height) : window.height;
  const value = useMemo<Device>(() => {
    const short = height < device.shortBelow;
    const web = short ? device.short : device.tall;
    return {
      width, height, short, top: WEB ? web.top : insets.top, bottom: WEB ? web.bottom : insets.bottom,
      textScale: WEB ? fontScale : 1, large: fontScale >= 1.5,
    };
  }, [width, height, fontScale, insets.top, insets.bottom]);
  return <DeviceContext.Provider value={value}>{children}</DeviceContext.Provider>;
}

/** Drawn last, above everything, web only. */
export function DeviceChrome({ ink }: { ink: string }) {
  const { short } = useDevice();
  if (!WEB) return null;
  return (
    <>
      <View pointerEvents="none" aria-hidden style={[s.layer, short ? s.short : s.tall]}>
        <Text style={[s.time, short && s.timeShort, { color: ink }]}>9:41</Text>
        <View style={s.glyphs}>
          <Svg width={17} height={11} viewBox="0 0 17 11"><Rect x={0} y={7} width={3} height={4} rx={1} fill={ink} /><Rect x={4.6} y={5} width={3} height={6} rx={1} fill={ink} /><Rect x={9.2} y={2.5} width={3} height={8.5} rx={1} fill={ink} /><Rect x={13.8} y={0} width={3} height={11} rx={1} fill={ink} /></Svg>
          <Svg width={25} height={12} viewBox="0 0 25 12"><Rect x={0.5} y={0.5} width={21} height={11} rx={3.4} stroke={ink} strokeOpacity={0.45} fill="none" /><Rect x={2} y={2} width={18} height={8} rx={2} fill={ink} /><Path d="M23 4v4c.9-.3 1.5-1.100 1.500-2s-.6-1.700-1.500-2Z" fill={ink} fillOpacity={0.5} /></Svg>
        </View>
      </View>
      {short ? null : (
        <>
          <View pointerEvents="none" aria-hidden style={[s.island, s.above]} />
          <View pointerEvents="none" aria-hidden style={s.homeRow}><View style={[s.home, { backgroundColor: ink }]} /></View>
        </>
      )}
    </>
  );
}
