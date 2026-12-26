import { tokens as v3 } from '../../features/shared/editions.tokens';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { Theme } from '../contract';

export type Sets = { count: number; total: number };
const dawn = v3.dawnArt;
const grove = v3.groveArt;
const pace = v3.paceArt;
const rays = [[dawn.ember, dawn.emberDeep], [dawn.gold, dawn.horizon], [dawn.sun, dawn.goldDeep], [dawn.horizon, dawn.emberDeep], [dawn.gold, dawn.goldDeep]];

// The backdrop keeps count with the workout: a ray, a lane mark or a blossom for every set logged so far.
export function Backdrop({ theme, count, total }: Sets & { theme: Theme }) {
  const slots = Math.max(1, Math.min(theme.id === 'dawn' ? 16 : 12, total));
  const lit = total > slots ? Math.floor(count / total * slots) : count;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="xMidYMax meet">
        {theme.id === 'pace' ? (
          <G>
            <Path d="M11 171 62 46 347 23 292 163Z" fill={pace.pool} />
            <Path d="M22 178 304 154 293 177 12 201Z" fill={pace.mustard} />
            <Path d="M306 182 354 72M317 182 354 98M328 182 354 123"
              stroke={pace.tomato} strokeWidth={6} fill="none" />
            <Path d="M38 107 79 13M26 107 67 13" stroke={theme.ink} strokeWidth={3} fill="none" />
            <Path d="M262 37 249 66M278 36 265 65M294 35 281 64" stroke={theme.paper} strokeWidth={9} fill="none" />
            {Array.from({ length: slots }, (_, i) => {
              const x = 44 + (i + 0.5) * 236 / slots;
              const top = 178 - (x - 22) * 24 / 282;
              return i < lit
                ? <Path key={i} d={`M${x + 3} ${top + 4}L${x - 5} ${top + 20}`} stroke={theme.ink} strokeWidth={4} />
                : <Path key={i} d={`M${x + 2} ${top + 6}L${x - 4} ${top + 18}`} stroke={theme.paper} strokeWidth={2} opacity={0.8} />;
            })}
          </G>
        ) : theme.id === 'grove' ? (
          <G>
            <Path d="M48 192C6 106 87 33 179 25S338 79 313 192Z" fill={theme.soft} />
            <Circle cx={239} cy={62} r={29} fill={grove.sun} />
            <Path d="M23 194Q55 139 100 151T205 149Q286 117 330 192Z" fill={grove.meadow} />
            <Path d="M4 186Q44 166 83 171T194 179Q278 154 355 184Q338 214 184 207T4 186" fill={grove.moss} />
            <Path d="M46 189Q23 150 39 114Q65 149 46 189M56 190Q47 161 84 142Q83 179 56 190M46 193Q12 189 8 156Q38 159 46 193"
              fill="#32715B" />
            <Path d="M310 188Q296 129 333 96Q348 131 310 188M303 191Q267 184 274 136Q305 143 303 191M313 189Q326 155 355 153Q348 183 313 189"
              fill="#51854E" />
            <Path d="M64 146Q58 124 74 118Q91 135 64 146M307 136Q279 129 289 108Q309 114 307 136" fill={grove.berry} />
            <Path d="M70 204Q124 190 180 199T292 196" fill="none" stroke={grove.path} strokeWidth={9} strokeLinecap="round" />
            <Path d="M70 204Q124 190 180 199T292 196" fill="none" stroke={grove.pathEdge} strokeWidth={1.25} strokeDasharray="2 7" strokeLinecap="round" />
            {Array.from({ length: slots }, (_, i) => {
              const x = 78 + (i + 0.5) * 208 / slots;
              const y = 199 - Math.sin((x - 70) / 222 * Math.PI * 2) * 3.5;
              return i < lit ? (
                <G key={i}>
                  {[0, 72, 144, 216, 288].map(turn => (
                    <Circle key={turn} cx={x + Math.sin(turn * Math.PI / 180) * 3.4} cy={y - Math.cos(turn * Math.PI / 180) * 3.4} r={2.6} fill={grove.blossom} />
                  ))}
                  <Circle cx={x} cy={y} r={2} fill={grove.berry} />
                </G>
              ) : <Circle key={i} cx={x} cy={y} r={2.4} fill={grove.stone} />;
            })}
          </G>
        ) : (
          <G>
            <Circle cx={182} cy={116} r={104} fill={dawn.halo} />
            {Array.from({ length: slots }, (_, i) => {
              const [light, shade] = rays[i % rays.length];
              const breadth = Math.min(11, 150 / slots);
              const ray = `M${-breadth * 0.4} 0L${-breadth} -21Q${-breadth * 0.6} -27 ${breadth} -26L${breadth * 0.36} 0Z`;
              return (
                <G key={i} transform={`translate(182 116) rotate(${(i + 0.5) * 164 / slots - 82}) translate(0 -78)`}>
                  {i < lit ? (
                    <>
                      <Path d={ray} fill={light} />
                      <Path d={`M0 0L0 -25L${breadth} -26L${breadth * 0.36} 0Z`} fill={shade} />
                    </>
                  ) : <Path d={ray} fill={dawn.unlit} stroke={dawn.unlitEdge} strokeWidth={1.25} strokeDasharray="3 3" />}
                </G>
              );
            })}
            <Circle cx={182} cy={116} r={74} fill="#FFE5AA" />
            <Path d="M47 150Q84 114 149 144T252 138Q282 120 317 150L287 183H71Z" fill="#F8BE90" />
            <Path d="M12 184Q85 151 148 169T242 164Q318 141 350 179Q318 200 173 199T12 184" fill={dawn.water} />
            <Path d="M7 120Q9 110 32 111Q45 88 62 110Q89 110 92 120ZM239 92Q244 82 258 83Q274 57 294 82Q315 83 321 92Z"
              fill={dawn.mist} />
          </G>
        )}
      </Svg>
    </View>
  );
}
