import { StyleSheet } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { t } from '../../features/shared/tokens';
import { scan } from './tokens';
import type { CaptureView } from './types';

// Drawn in a 300 × 400 frame, the shape of the camera picture. It shows where someone appears when the phone stands
// level at hip height about 3 m away: hips in the middle, feet seven tenths of the way down.
const HEAD = 'M150 114 C157 114 160 120 160 127 C160 134 156 140 150 140 C144 140 140 134 140 127 C140 120 143 114 150 114 Z';
const SHAPE: Readonly<Record<CaptureView, readonly string[]>> = {
  front: [HEAD, 'M145 140 L145 145 C141 148 135 149 128 150 L74 151 C64 151 64 160 74 160 L127 162 C131 171 133 178 134 186 '
    + 'C133 194 131 200 131 208 L137 243 L139 272 L134 280 L147 280 L148 245 L150 214 L152 245 L153 280 L166 280 L161 272 '
    + 'L163 243 L169 208 C169 200 167 194 166 186 C167 178 169 171 173 162 L226 160 C236 160 236 151 226 151 L172 150 '
    + 'C165 149 159 148 155 145 L155 140 Z'],
  side: [HEAD, 'M146 140 L145 146 C139 151 137 158 137 167 C137 177 139 184 139 191 C136 199 136 207 139 215 L142 244 L143 272 '
    + 'L142 280 L166 280 C166 276 160 274 155 272 L157 244 L161 214 C163 205 161 196 159 189 C161 179 163 171 161 161 '
    + 'C160 153 157 148 154 145 L154 140 Z', 'M148 157 L147 184 L150 209'],
};

/** Dashed until the pose is right, then solid and filled, so the change never depends on colour. */
export function ScanOutline({ view, posed }: { view: CaptureView; posed: boolean }) {
  const line = scan.outline;
  const paths = SHAPE[view];
  return (
    <Svg testID={`photo-outline-${view}${posed ? '-posed' : ''}`} style={StyleSheet.absoluteFill} viewBox="0 0 300 400"
      preserveAspectRatio="xMidYMid meet" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <G fill="none" stroke={t.color.ink} strokeOpacity={line.shadowOpacity} strokeWidth={line.shadow} strokeLinejoin="round">
        {paths.map(d => <Path key={d} d={d} />)}
      </G>
      <G fill={posed ? t.color.onAction : 'none'} fillOpacity={line.fillOpacity} stroke={t.color.onAction} strokeLinejoin="round"
        strokeLinecap="round" strokeWidth={posed ? line.posed : line.idle} strokeDasharray={posed ? undefined : '6 5'}>
        {paths.map(d => <Path key={d} d={d} />)}
      </G>
    </Svg>
  );
}
