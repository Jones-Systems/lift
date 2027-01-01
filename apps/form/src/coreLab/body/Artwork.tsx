import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useContext, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Theme } from '../contract';
import { Type } from '../kit';
import { Plain } from '../plain';

// Art inks stay separate from the colors for actions and selection.
const inks = {
  dawn: { mat: '#BDE5E5', light: '#FFF0D4', sun: '#F9B453', shirt: '#FFBD49', seam: '#CF6736', pants: '#306781' },
  pace: { mat: '#B5E4EB', light: '#FFDBBF', sun: '#FFCE56', shirt: '#F57448', seam: '#AC4227', pants: '#375878' },
  grove: { mat: '#C6DCC2', light: '#F5E6BC', sun: '#F9C863', shirt: '#E98655', seam: '#A4472C', pants: '#33645B' },
};
/** Muted clothes on a quiet floor, for a design without drawn scenery. */
const quiet = { mat: '#DFE8E5', light: '#F1F5F4', sun: '#DFE8E5', shirt: '#B9C2A8', seam: '#8D977C', pants: '#6F7F8A' };
type Ink = (typeof inks)[keyof typeof inks];

function Setting({ theme }: { theme: Theme }) {
  const { mat, light, sun } = inks[theme.id];
  if (theme.id === 'pace') return (
    <G>
      <Path fill={mat} d="M28 198L157 22H287L159 198Z" />
      <Path fill={light} d="M185 210L286 72H318L217 210Z" />
      <Path fill={sun} d="M45 125L119 24H131L57 125ZM65 125L139 24H145L71 125Z" />
    </G>
  );
  if (theme.id === 'grove') return (
    <G>
      <Path fill={light} d="M69 185C44 120 77 23 174 20S286 94 260 194L153 216Z" />
      <Circle fill={sun} cx={210} cy={74} r={33} />
      <Path fill={mat} d="M96 221C36 205 26 148 26 116C81 129 104 167 96 221ZM226 212C248 129 281 116 316 113Q308 203 226 212Z" />
      <Path fill={theme.paper} d="M43 144Q85 186 95 222Q67 176 43 144ZM239 188L300 130L256 180Z" />
      <Path fill="#65927A" d="M77 211Q15 214 10 163Q50 165 77 211ZM263 206Q272 158 327 167Q315 196 263 206Z" />
    </G>
  );
  return (
    <G>
      <Path fill={light} d="M53 211L55 130C52 56 99 14 168 13C235 13 281 57 282 127L283 211Z" />
      <Path fill={mat} d="M65 200L66 126C66 72 101 24 169 24S271 72 271 125V200Z" />
      <Circle fill={sun} cx={206} cy={92} r={42} />
      <Path fill="#FFF4D9" d="M66 170Q94 140 127 148T205 145Q239 132 271 119V200H66Z" />
      <Path fill={theme.paper} d="M65 108L271 106V112L65 115ZM133 25H140V205H135ZM230 39L235 43L235 204H229Z" />
    </G>
  );
}

/** A loop of tailor's tape. The ruled edge reappears on the sample range. */
export function Tape({ theme }: { theme: Theme }) {
  const { ink, paper } = theme;
  const { mat, sun, light, seam } = inks[theme.id];
  const strip = 'M37 118C89 170 169 63 238 98Q257 107 307 83';
  return (
    <View style={s.tape} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 336 182">
        <G transform="translate(27 -3) scale(.83 .73)"><Setting theme={theme} /></G>
        <Path fill={mat} d="M10 126L188 105L327 134L322 150L124 173L10 139Z" />
        <Path fill={ink} opacity={0.13} d="M23 140Q110 104 226 125Q253 129 292 111L313 126Q263 154 208 137L65 158Z" />
        <Path d="M36 90C37 52 149 46 165 82V112C154 151 53 147 36 116Z" fill={seam} />
        <Ellipse cx={101} cy={85} rx={65} ry={34} fill={sun} />
        <Ellipse cx={101} cy={85} rx={51} ry={26} stroke={seam} strokeWidth={2} fill={light} />
        <Ellipse cx={101} cy={85} rx={38} ry={19} fill={sun} stroke={seam} strokeWidth={2} />
        <Ellipse cx={101} cy={85} rx={23} ry={11} fill={ink} />
        <Path fill={mat} d="M82 91Q102 78 121 91Q101 101 82 91Z" />
        <Path d={strip} transform="translate(0 4)" fill="none" stroke={seam} strokeWidth={36} />
        <Path d={strip} fill="none" stroke="#FFCF61" strokeWidth={35} />
        <Path d="M29 125C86 181 163 75 234 109Q258 117 311 94" fill="none"
          stroke={ink} strokeWidth={10} strokeDasharray={[1.6, 6]} />
        <Path d="M29 121C86 177 163 71 234 105Q258 113 311 90" fill="none"
          stroke={ink} strokeWidth={18} strokeDasharray={[2.2, 36]} />
        <G transform="rotate(-24 303 85)">
          <Rect x={293} y={67} width={20} height={37} rx={3} fill={ink} />
          <Circle cx={303} cy={85} r={3} fill={paper} />
        </G>
      </Svg>
    </View>
  );
}

export type Pose = 'front' | 'right';

const skin = '#B96846';
const shadow = '#8F432C';
const hair = '#3E4144';
const silver = '#A4A69E';

function Front({ palette, ink }: { palette: Ink; ink: string }) {
  return (
    <G>
      <Path fill={skin} d="M153 240L152 265L139 270H162V240ZM174 241L175 268L197 269L184 262L184 240Z" />
      <Path fill={ink} d="M150 261Q155 265 162 261L163 272H134Q132 268 136 267ZM175 261Q180 265 186 260L200 267Q204 269 202 272H174Z" />
      <Path fill={palette.pants} d="M141 133Q134 159 142 201L149 254H164L168 170L173 254L188 253L195 172Q197 151 192 132Z" />
      <Path fill={ink} opacity={0.34} d="M167 159L177 202L185 253H173L168 171L164 254L159 254L159 199ZM142 148L145 199L137 161Z" />
      <Path fill={skin} d="M132 83L149 90L135 121L124 159Q122 165 117 166L119 158Q113 167 111 164Q108 162 114 152L122 115ZM205 83L215 115L223 152Q229 162 226 165Q222 167 218 158L219 166Q214 165 213 158L202 120L188 90Z" />
      <Path fill={shadow} d="M131 86L147 94L140 105L126 100ZM205 87L209 98L195 104L189 90Z" />
      <Path fill={palette.shirt} d="M156 58Q145 60 137 65L126 91L143 98L146 89L138 140Q165 148 197 139L190 87L194 97L211 91L200 65Q194 61 180 58Z" />
      <Path fill={palette.seam} d="M145 82L147 115L141 135L175 144L138 140ZM189 82L193 110L185 102ZM200 66L211 91L194 97L196 91L205 88Z" />
      <Path fill={skin} d="M160 46L158 59Q168 74 178 59L176 46Z" />
      <Path fill={shadow} d="M160 48L175 45L177 53Q170 62 159 56Z" />
      <Path fill={skin} d="M152 33C149 8 187 10 184 33Q191 32 186 41L183 42Q180 55 168 55Q156 54 153 42Q146 40 148 34Z" />
      <Path fill={hair} d="M152 38Q145 33 148 24Q145 15 154 14Q159 7 169 11Q181 7 184 17Q193 22 183 37L180 25Q171 31 157 26Z" />
      <Path fill={silver} d="M148 25L156 25L152 38ZM180 25L188 22L183 37ZM151 18Q161 9 170 14L161 15Z" />
    </G>
  );
}

function Right({ palette, ink }: { palette: Ink; ink: string }) {
  return (
    <G>
      <Path fill={shadow} d="M163 141L188 207L192 258L202 268L184 267L169 211L151 158Z" />
      <Path fill={ink} d="M158 139H181L194 199L197 252L180 253L169 206L148 170ZM181 261L193 260L213 267L214 271H181Z" />
      <Path fill={skin} d="M150 241L151 266L177 269L161 260L162 241Z" />
      <Path fill={ink} d="M150 261Q155 265 163 260L182 267Q185 269 184 272H148Z" />
      <Path fill={palette.pants} d="M146 131Q134 145 141 174L155 201Q145 213 146 253L165 254L177 201L183 140Z" />
      <Path fill={ink} opacity={0.35} d="M141 148Q139 167 163 201L153 253H146Q143 230 154 201Q134 162 141 148Z" />
      <Path fill={skin} d="M160 44L154 66L178 72L175 49Z" />
      <Path fill={shadow} d="M161 43L175 50L176 62L160 54Z" />
      <Path fill={palette.shirt} d="M154 58Q143 62 143 76L148 106L138 141L188 144L185 109Q196 91 180 71L176 61Q166 66 154 58Z" />
      <Path fill={palette.seam} d="M150 85L165 88L174 117L152 139L143 140L151 109ZM183 116L188 143L168 142L183 138Z" />
      <Path fill={skin} d="M145 85L146 116L159 156Q164 168 168 165L166 157Q170 161 172 159L168 151L160 115L165 89Z" />
      <Path fill={shadow} d="M145 85L146 105L161 100L164 89Z" />
      <Path fill={palette.shirt} d="M141 94L143 71Q151 54 164 68L167 94L143 98Z" />
      <Path fill={palette.seam} d="M143 94L160 90L161 70L165 74L167 94L144 98Z" />
      <Path fill={skin} d="M157 38Q150 12 177 15Q188 17 187 31L193 39L188 41L186 52Q179 56 164 50Z" />
      <Path fill={hair} d="M152 36Q143 30 149 20Q149 12 159 12Q167 6 178 11Q191 10 191 23L182 26L174 24L170 37Q161 29 166 41L162 49Q154 48 152 36Z" />
      <Path fill={silver} d="M170 26L174 24L170 38L166 34ZM149 30L160 45L156 44ZM158 15Q167 9 176 14Z" />
    </G>
  );
}

const points = {
  front: [[141, 72], [129, 117], [119, 153]],
  right: [[153, 72], [153, 116], [163, 152]],
} as const;
const labels = ['Shoulder', 'Elbow', 'Wrist'];

export function PoseArt({ theme, pose, marks = false, cropped = false, lowerElbow = false }: {
  theme: Theme; pose: Pose; marks?: boolean; cropped?: boolean; lowerElbow?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  const labelFits = (width || 288) >= 265 * fontScale;
  const plain = !!useContext(Plain);
  const palette = plain ? quiet : inks[theme.id];
  const Person = pose === 'front' ? Front : Right;
  const offset = marks && labelFits ? 46 : 0;
  return (
    <View style={s.pose} onLayout={event => setWidth(event.nativeEvent.layout.width)}
      accessible accessibilityRole="image" accessibilityLabel={[
        pose === 'front' ? 'Illustration facing forward' : 'Illustration in right profile',
        cropped ? 'Feet outside the frame' : 'Head and feet visible',
        marks ? 'Dots on the right shoulder, elbow and wrist' : '',
        lowerElbow ? 'Elbow dot moved lower' : '',
      ].filter(Boolean).join('. ')}>
      <Svg width="100%" height="100%" viewBox="0 0 336 292">
        <G transform={`translate(${offset} 0)`}>
          {!plain && <G transform="translate(35 20) scale(.79 1.12)"><Setting theme={theme} /></G>}
          <Path fill={palette.mat} d="M44 258L235 246L291 270L99 288Z" />
          <Ellipse fill={theme.ink} opacity={0.17} cx={172} cy={269} rx={61} ry={5} />
          <Person palette={palette} ink={theme.ink} />
        </G>
        {marks && points[pose].map(([x, y], i) => (
          <G key={labels[i]} transform={i === 1 && lowerElbow ? 'translate(2 8)' : undefined}>
            {labelFits && <Path d={`M105 ${60 + 58 * i}H128L${x + offset} ${y}`}
              fill="none" stroke={theme.ink} strokeWidth={1.75} />}
            <Circle cx={x + offset} cy={y} r={7} fill={theme.ink} stroke={theme.card} strokeWidth={2.5} />
            <Circle cx={x + offset} cy={y} r={2.5} fill={theme.card} />
          </G>
        ))}
        {cropped && (
          <G>
            <Rect x={0} y={239} width={336} height={53} fill={theme.paper} />
            <Path d="M64 239H272" stroke={theme.accent} strokeWidth={3} strokeDasharray={[8, 4]} />
          </G>
        )}
      </Svg>
      {marks && labelFits && labels.map((label, i) => (
        <View key={label} style={[s.label, { top: `${(60 + i * 58) / 292 * 100}%` }]}>
          <Type theme={theme} role="caption" style={{ fontFamily: theme.bold }}>{label}</Type>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  tape: { width: '100%', aspectRatio: 336 / 182, maxWidth: v3.size.pt396, alignSelf: 'center' },
  pose: { width: '100%', aspectRatio: 336 / 292, maxWidth: v3.size.pt352, alignSelf: 'center' },
  label: { position: 'absolute', marginTop: -v3.space.s16, height: v3.size.pt32, right: `${v3.percent.p71}%` as const, justifyContent: 'center' },
});
