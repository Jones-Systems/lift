import { useEffect, useState } from 'react';
import { Animated, Platform } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import type { Theme } from '../contract';

function Setting({ theme }: { theme: Theme }) {
  if (theme.id === 'pace') {
    return (
      <G>
        <Path fill="#B5E4EB" d="M7 139 74 24H332L265 139Z" />
        <Path fill="#FFCE56" d="M9 106 69 3H209L149 106Z" />
        <Path d="M20 144 52 91Q76 54 126 54H325M31 150 64 98Q84 65 130 65H318M44 152 75 104Q93 76 134 76H312"
          stroke={theme.paper} strokeWidth={3} fill="none" />
        <Path fill="#F15839" d="M283 144 315 89H327L295 144ZM302 144 323 108H332L311 144Z" />
      </G>
    );
  }
  if (theme.id === 'grove') {
    return (
      <G>
        <Path fill="#E2ECCA" d="M17 129Q51 110 57 69C73 -6 148 0 185 17S239 1 276 48Q294 66 292 110L325 136Q190 170 17 129Z" />
        <Circle fill="#FFCC76" cx={202} cy={50} r={43} />
        <Path fill="#9BC38F" d="M6 129C41 111 70 68 114 85S151 105 227 68Q274 46 327 91L301 137Q130 163 6 129Z" />
        <Path fill="#498969" d="M75 148Q33 147 8 116Q40 112 60 133Q19 98 26 57Q64 69 72 122Q60 74 80 53Q98 89 75 148Z" />
        <Path fill="#327765" d="M274 143Q274 93 306 67Q316 89 293 123Q308 101 336 105Q330 132 274 143Z" />
        <Path d="M40 83Q46 107 69 139M280 140 299 94M280 141 321 114" stroke="#BCD79B" strokeWidth={2} fill="none" />
      </G>
    );
  }
  return (
    <G>
      <Path fill="#F9E6BC" d="M20 129 34 93Q51 64 76 65C135 64 85 1 180 5Q264 9 278 92L328 134Z" />
      <Path fill="#B6DEDE" d="M77 142V92Q85 8 171 8T265 91V143Z" />
      <Circle cx={151} cy={69} r={52} fill="#FFCF61" />
      <Path fill="#FFF6D7" d="M77 75C118 54 136 89 184 66S244 64 264 71V141L77 140Z" />
      <Path fill="#F2BA88" d="M77 104Q141 65 167 92T265 80V140H77Z" />
      <Path stroke="#FFFDF6" strokeWidth={6} d="M80 64H262M132 11V116M212 12V94" />
      <Path fill="#62A18A" d="M74 142Q42 136 23 108Q47 105 60 123Q30 80 47 56Q81 78 74 142Z" />
      <Path fill="#337960" d="M286 144Q258 106 301 71Q304 95 290 116Q310 89 331 105Q320 125 286 144Z" />
    </G>
  );
}

function Partners({ theme }: { theme: Theme }) {
  const ink = theme.ink;
  const pace = theme.id === 'pace';
  const grove = theme.id === 'grove';
  return (
    <G>
      <Path fill="#90492F" d="M88 63 111 71 115 95 95 114 75 85Q91 84 88 63Z" />
      <Path fill="#B76641" d="M87 51Q92 27 119 37Q135 42 132 55L139 66Q139 69 133 69Q133 87 121 86C101 85 83 70 87 51Z" />
      <Path fill={ink} d="M84 79Q68 67 73 47Q80 19 109 25Q130 22 134 47Q118 48 110 42Q111 56 102 62L99 62L98 76Z" />
      <Circle cx={98} cy={62} r={6} fill="#CA7953" />
      <Circle cx={95} cy={68} r={3} fill="#FFD163" />
      <Path stroke="#F4A868" strokeWidth={5} strokeLinecap="round" d="M67 37Q80 29 85 21" />
      <Path fill={ink} d="M74 37C46 48 47 13 59 14C60 0 85 0 86 18Q91 30 74 37Z" />
      <Path fill="#FFCF61" d="M72 53Q95 36 132 42L133 48Q98 43 72 60Z" />
      <Path fill="none" stroke={ink} strokeWidth={2} strokeLinecap="round" d="M119 55Q123 53 126 55M122 74Q127 76 131 73" />
      <Path fill={grove ? '#376B59' : '#326688'} d="M37 142Q53 93 78 81Q93 82 110 92L121 107L134 155Q69 153 37 142Z" />
      <Path fill={pace ? '#5CA4B4' : '#78B9B2'} d="M43 144Q58 99 77 89Q102 127 85 151Z" />
      <Path fill="#F9F8DE" d="M77 80Q97 75 112 90L124 116L115 118L104 97Q99 89 77 87Z" />
      <Path fill="#B76641" d="M77 110C78 94 96 91 102 104L125 152L94 152Z" />
      <Path fill="#F8AB77" d="M224 72 252 59Q246 76 266 86L239 108L220 102Z" />
      <Path fill="#CC6947" d="M224 74 249 65Q245 85 223 93Z" />
      <Path fill="#F8AB77" d="M250 55C250 29 221 23 208 41L204 57L197 66Q196 70 203 70C203 81 208 86 215 86Q243 82 250 55Z" />
      <Path fill={ink} d="M205 46C195 43 196 30 207 29C208 20 219 18 226 22C231 10 248 17 250 24C267 23 270 35 266 42C277 51 260 69 250 72L239 62L231 58L228 43Q213 50 205 46Z" />
      <Circle cx={235} cy={59} r={6} fill="#FFB784" />
      <Path d="M210 55Q214 52 218 54M205 73Q210 77 215 73" fill="none" stroke={ink} strokeWidth={2} strokeLinecap="round" />
      <Path fill={pace ? '#F15839' : grove ? '#DE7244' : '#FFB638'} d="M187 154L203 105Q207 96 221 92Q226 104 255 80Q283 83 289 103L308 140Q268 153 187 154Z" />
      <Path fill={pace ? '#AD3023' : grove ? '#BC4D30' : '#DD722F'} d="M250 151L259 111L274 148Z" />
      <Path fill={theme.card} d="M218 93Q229 106 257 79L264 82Q231 115 214 95ZM273 112L291 107L294 114L275 118Z" />
      <Path stroke={ink} strokeWidth={2} fill="none" d="M227 103Q222 115 227 132Q244 107 252 94" />
      <Rect x={220} y={128} width={11} height={14} rx={3} transform="rotate(12 225 135)" fill={ink} />
    </G>
  );
}

function Notebook({ theme }: { theme: Theme }) {
  return (
    <G>
      <G transform="rotate(-10 164 122)">
        <Rect x={134} y={90} width={63} height={65} rx={5} fill={theme.ink} />
        <Rect x={139} y={95} width={53} height={55} rx={2} fill="#FFFDF2" />
        <Rect x={151} y={87} width={27} height={11} rx={3} fill="#86B7B2" />
        {[109, 121, 133].map(y => (
          <G key={y} strokeLinecap="round" fill="none" strokeWidth={2.5}>
            <Path d={`M146 ${y}l2 2 5 -6`} stroke="#236556" />
            <Path d={`M160 ${y}h22`} stroke="#83A9A2" />
          </G>
        ))}
      </G>
      <Path fill="#B76641" d="M102 145L127 130L128 117Q130 113 133 117L134 123L152 111Q157 109 157 114L144 126Q155 131 145 141Q139 147 133 146L121 155L95 152Z" />
      <Path fill="#F8AB77" d="M270 151L215 134L204 115Q200 108 196 114L198 124L185 119Q180 118 181 125L186 136Q188 143 202 143L225 155Z" />
    </G>
  );
}

export function OnTheBench({ theme, reduced, applied, height }: {
  theme: Theme; reduced: boolean; applied?: boolean; height: number;
}) {
  const [arrival] = useState(() => new Animated.Value(applied && !reduced ? 0 : 1));
  useEffect(() => {
    if (!applied || reduced) {
      arrival.setValue(1);
      return;
    }
    const motion = Animated.timing(arrival, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' });
    motion.start();
    return () => motion.stop();
  }, [applied, reduced, arrival]);

  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ height, transform: [{ translateY: arrival.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
      <Svg width="100%" height="100%" viewBox="0 0 340 162">
        <Setting theme={theme} />
        <Partners theme={theme} />
        <Notebook theme={theme} />
        <Path d={applied ? 'M150 53L163 66L187 36' : 'M148 52L153 59M165 41L166 54M183 47L178 57'}
          fill="none" stroke={theme.ink} strokeWidth={applied ? 7 : 4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}
