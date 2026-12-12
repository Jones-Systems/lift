// Luminous Open Mat light layers built from `light` tokens: a page backdrop (warm sun + aqua mat-light over
// paper), a raised surface with layered elevation and a top sheen, and a soft glow. Decorative layers are
// hidden from assistive tech and never take touches. Text on these layers uses `lightTextPairs` colours.
// Elevation is a hierarchy: grouped panels sit flat, cards rest at e2, floating toasts at e3; dark themes add a
// faint top highlight inside each shadow so depth still reads where a drop shadow cannot. Under Reduce
// Transparency the translucent glows and sheens drop away and the opaque paper and surfaces remain.
import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { usePrefs } from '../../variants/a/theme';
import { light, t, variantTheme, type GradientStop, type RadialLayer } from './tokens';

function stops(list: readonly GradientStop[]) {
  return list.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />);
}

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

/**
 * Full-bleed page light behind screen content (place it first inside a relative container). Static: depth
 * comes from layered tokens, not motion, so it is the same under Reduce Motion.
 */
export function LightBackdrop({ style, testID }: { style?: StyleProp<ViewStyle>; testID?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const glows = !usePrefs().reduceTransparency;
  const sun = light.gradient.pageSun;
  const aqua = light.gradient.pageAqua;
  const page = variantTheme?.layers.gradient.page;
  const ledger = variantTheme?.native.ledger;
  return (
    <View testID={testID} style={[StyleSheet.absoluteFill, { backgroundColor: light.color.paper }, style]} {...hidden}>
      <Svg width="100%" height="100%">
        <Defs>
          {page ? <LinearGradient id={`${id}-page`} x1="0" y1="0" x2="0" y2="1">{stops(page)}</LinearGradient> : null}
          <RadialGradient id={`${id}-sun`} cx={sun.cx} cy={sun.cy} rx={sun.rx} ry={sun.ry} fx={sun.cx} fy={sun.cy} gradientUnits="objectBoundingBox">
            {stops(sun.stops)}
          </RadialGradient>
          <RadialGradient id={`${id}-aqua`} cx={aqua.cx} cy={aqua.cy} rx={aqua.rx} ry={aqua.ry} fx={aqua.cx} fy={aqua.cy} gradientUnits="objectBoundingBox">
            {stops(aqua.stops)}
          </RadialGradient>
        </Defs>
        {page ? <Rect width="100%" height="100%" fill={`url(#${id}-page)`} /> : null}
        {glows ? <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}-sun)`} /> : null}
        {glows ? <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}-aqua)`} /> : null}
        {ledger ? <Rect x={ledger.inset} width={ledger.width} height="100%" fill={ledger.color} /> : null}
      </Svg>
    </View>
  );
}

/** Top-lit sheen overlay for a raised surface (absolute; clip with the parent's radius + overflow hidden). */
export function Sheen({ style }: { style?: StyleProp<ViewStyle> }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <View style={[StyleSheet.absoluteFill, style]} {...hidden}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`${id}-sheen`} x1="0" y1="0" x2="0" y2="1">{stops(light.gradient.sheen)}</LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}-sheen)`} />
      </Svg>
    </View>
  );
}

export function SurfaceWash({ gradient, radial, radius }: {
  gradient?: readonly GradientStop[]; radial?: RadialLayer; radius?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <View style={[s.clip, { borderRadius: radius }]} {...hidden}>
      <Svg width="100%" height="100%">
        <Defs>
          {gradient ? <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">{stops(gradient)}</LinearGradient> : null}
          {radial ? <RadialGradient id={id} cx={radial.cx} cy={radial.cy} rx={radial.rx} ry={radial.ry}
            fx={radial.cx} fy={radial.cy} gradientUnits="objectBoundingBox">{stops(radial.stops)}</RadialGradient> : null}
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

type SurfaceRole = keyof NonNullable<typeof variantTheme>['surfaces'];

export function surfaceStyle(role: SurfaceRole): ViewStyle | undefined {
  const surface = variantTheme?.surfaces[role];
  if (!surface) return undefined;
  return {
    backgroundColor: surface.fill, borderColor: surface.borderColor, borderWidth: surface.borderWidth,
    borderRadius: surface.radius, boxShadow: surface.boxShadow,
  };
}

export type Elevation = keyof typeof light.elevation;

/**
 * Style for a raised surface at `level`: the theme's card (fill, edge, radius) with that level's shadow, or on Open
 * Mat luminous white with a hairline edge, a layered ink-tinted shadow and the inset sheen.
 */
export function elevationStyle(level: Exclude<Elevation, 'sheenInset' | 'sheet'> = 'e1'): ViewStyle {
  const card = surfaceStyle('card');
  if (card) return { ...card, boxShadow: light.elevation[level] };
  return { backgroundColor: light.color.surface, boxShadow: `${light.elevation[level]}, ${light.elevation.sheenInset}` };
}

/** A raised, top-lit card on the light page. `glow` adds a warm or success halo for one highlighted card. */
export function LightSurface({ children, level, glow, sheen = true, radius = light.radius.card, style, testID }: {
  children: ReactNode; level?: Exclude<Elevation, 'sheenInset' | 'sheet'>; glow?: keyof typeof light.glow; sheen?: boolean;
  radius?: number; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const card = surfaceStyle('card');
  const showSheen = sheen && !usePrefs().reduceTransparency;
  const elevation = level ? light.elevation[level] : card?.boxShadow ?? light.elevation.e1;
  const shadow = glow ? `${light.glow[glow]}, ${elevation}` : elevation;
  // The shadow lives on the outer view; only the inner view clips, so the sheen follows the radius.
  return (
    <View testID={testID} style={[s.surface, card, { borderRadius: radius, boxShadow: shadow }, style]}>
      {variantTheme ? <SurfaceWash gradient={light.gradient.surface} radius={radius} /> : null}
      <View style={[s.clip, { borderRadius: radius }]} {...hidden}>{showSheen ? <Sheen /> : null}</View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  surface: { backgroundColor: light.color.surface, borderCurve: 'continuous', padding: t.space.s20 },
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderCurve: 'continuous' },
});
