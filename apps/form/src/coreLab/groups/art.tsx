import { useContext } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import type { Theme } from '../contract';
import { Plain } from '../plain';
import type { Identity, Landscape } from './model';

const skies = {
  dawn:  { sky: '#D1F0F1', sun: '#FFBD43', far: '#F99B6D', near: '#43998D', ink: '#17524F' },
  pace:  { sky: '#B5E4EB', sun: '#FFCF52', far: '#FA7953', near: '#375878', ink: '#13243D' },
  grove: { sky: '#E2ECCE', sun: '#F6BB56', far: '#C1C576', near: '#649174', ink: '#214B3F' },
};

function MorningTrail({ theme }: { theme: Theme }) {
  if (theme.id === 'pace') return (
    <G>
      <Path d="M22 110Q60 87 132 82Q215 76 160 69Q243 76 165 85Q103 93 94 110Z" fill="#FA7953" />
      <Path d="M22 110Q60 87 132 82Q215 76 160 69Q243 76 165 85Q103 93 94 110M58 110Q83 89 148 83Q222 76 160 69"
        stroke="#FFF4D8" strokeWidth={1.5} fill="none" />
      <Path d="M254 112L293 65M270 112L309 65" fill="none" stroke="#FFF4D8" strokeWidth={5} />
    </G>
  );
  return (
    <G>
      <Path d="M161 70Q220 71 164 84Q130 93 179 108H132Q108 95 158 82Q203 73 161 70" fill="#FFF0BE" />
      {theme.id === 'grove' ? (
        <G fill="#F6BB56">
          <Path d="M50 108q-12-10-23-9q10 10 23 9M50 108q3-15 15-19q-3 13-15 19M246 106q-15-1-18-13q14 3 18 13M247 106q-1-16 11-23q2 14-11 23" />
          <Circle cx={80} cy={95} r={2} /><Circle cx={86} cy={99} r={1.5} /><Circle cx={220} cy={100} r={1.5} />
        </G>
      ) : (
        <Path d="M8 84Q41 73 93 94M13 91Q34 84 57 90M225 90Q274 68 315 84M268 88Q289 83 303 89"
          stroke="#43998D" strokeWidth={2} fill="none" strokeLinecap="round" />
      )}
    </G>
  );
}

// The square directory print is a crop of the same scene that opens the room.
export function Print({ theme, art, size }: { theme: Theme; art: Landscape; size?: number }) {
  const plain = useContext(Plain);
  const { sky, sun, far, near, ink } = skies[theme.id];
  const night = art === 'moon';
  const sea = art === 'tide';
  if (plain) return size ? (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="users-round" size={size * 0.44} color={theme.action} />
    </View>
  ) : null;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[{ overflow: 'hidden', borderRadius: size ? theme.radius * 0.65 : theme.radius },
        size ? { width: size, height: size } : { width: '100%', aspectRatio: 320 / 108 }]}>
      <Svg width="100%" height="100%" viewBox={size ? '106 0 108 108' : '0 0 320 108'}>
        <Rect width={320} height={108} fill={night ? '#233454' : sea ? '#FAD6A3' : sky} />
        {night ? (
          <>
            <Path d="M163 14a26 26 0 1 0 25 35q-31 5-25-35" fill="#FFE3A2" />
            {[ [27, 10], [119, 26], [190, 12], [214, 50], [272, 19] ].map(([x, y]) => (
              <Path key={x} transform={`translate(${x} ${y})`} fill="#FFF0C0" d="M0 0Q1 7 6 8Q1 9 0 16Q-1 9-6 8Q-1 7 0 0" />
            ))}
          </>
        ) : (
          <>
            {art === 'sunrise' && [-72, -48, -24, 0, 24, 48, 72].map(deg =>
              <Path key={deg} d="M155 21L150 -35L171 -35L165 21Z" transform={`rotate(${deg} 160 51)`} fill="#FFF6D8" />)}
            <Circle cx={art === 'summit' ? 191 : 160} cy={art === 'summit' ? 26 : 49} r={art === 'summit' ? 16 : 30} fill={sea ? '#EF7151' : sun} />
            <Path d="M-4 28Q5 18 18 21Q37 -2 54 18Q72 13 82 30ZM229 42Q238 31 252 33Q269 10 285 30Q299 25 307 37L324 40V42Z" fill="#FFFCED" />
            <Path d="M196 21q5-2 9 3q1-6 7-7M219 15q4-1 6 2q1-4 5-4" stroke={ink} strokeWidth={2} strokeLinecap="round" fill="none" />
          </>
        )}
        {sea ? (
          <>
            <Path d="M0 55H320V108H0Z" fill="#65B3B7" />
            <Path d="M140 58H181L146 62H174L150 67H164" fill="#FFF6C9" />
            <Path d="M0 60C59 98 93 99 135 81S191 28 227 58C201 47 191 83 215 88S274 63 320 69V108H0Z" fill="#286982" />
            <Path d="M68 95Q117 93 146 74T191 49Q172 64 171 78Q140 99 68 95" fill="#FFFEF1" />
            <Path d="M0 89Q50 112 134 96T252 86T320 73V108H0Z" fill={ink} />
            <Path d="M210 94Q249 103 282 86M20 71L70 78" stroke="#90D6CD" strokeWidth={3} fill="none" />
          </>
        ) : (
          <>
            {art === 'summit' ? (
              <>
                <Path d="M0 66L68 27L113 55L159 9L208 53L245 30L320 74V108H0Z" fill={near} />
                <Path d="M159 9L192 80L241 78Z" fill={ink} />
                <Path d="M130 38L159 9L190 37L170 30L162 41L151 31L142 42Z" fill="#FFF9E9" />
              </>
            ) : (
              <Path d="M0 70Q34 35 87 52Q151 78 182 61T258 50L320 62V108H0Z" fill={night ? '#7583B2' : far} />
            )}
            <Path d="M0 51Q54 43 117 68T237 70Q267 57 320 61V108H0Z" fill={night ? '#495C8C' : near} />
            <Path d="M0 75Q44 60 99 85T212 82Q262 58 320 77V108H0Z" fill={night ? '#162642' : ink} />
            {(theme.id === 'grove' || night || art === 'forest') &&
              (art === 'forest' ? [19, 43, 116, 138, 179, 211, 280, 303] : [19, 47, 279, 309]).map((x, i) =>
                <Path key={x} transform={`translate(${x} 96) scale(${i % 2 ? 0.82 : 1.15})`}
                  fill={night ? '#162642' : ink} d="M0 -62L-15 -32H-9L-20 -14H-13L-22 0H22L12 -14H19L9 -32H15Z" />)}
            {(art === 'sunrise' || art === 'summit') && <MorningTrail theme={theme} />}
          </>
        )}
      </Svg>
    </View>
  );
}

const portraits = {
  Acorn:     { skin: '#BD6947', hair: '#392435', shirt: '#ED7F50', sky: '#FFE5A9', style: 'bun' },
  Sunbeam:   { skin: '#FFD19D', hair: '#5D4035', shirt: '#275668', sky: '#BEDFE2', style: 'beard' },
  'Red Kite':{ skin: '#E39A64', hair: '#F8E8CF', shirt: '#C65039', sky: '#A2D2C6', style: 'glasses' },
  Otter:     { skin: '#975138', hair: '#282639', shirt: '#FFC858', sky: '#C0E9E1', style: 'beanie' },
  Bumblebee: { skin: '#F0B483', hair: '#B95B3A', shirt: '#1A5B53', sky: '#F4DF9A', style: 'bob' },
  Bluebird:  { skin: '#EEAB78', hair: '#2C3746', shirt: '#416596', sky: '#BCE6E8', style: 'bob' },
  Firefly:   { skin: '#AC6042', hair: '#332538', shirt: '#F39954', sky: '#F8D3B5', style: 'curly' },
  Pebble:    { skin: '#F1BE94', hair: '#69666C', shirt: '#358578', sky: '#F4E5AC', style: 'glasses' },
};

export function Face({ who, size = 48 }: { who: Identity; size?: number }) {
  const plain = useContext(Plain)?.theme;
  const { skin, hair, shirt, sky, style } = portraits[who];
  const line = '#30242B';
  if (plain) return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: plain.soft, alignItems: 'center', justifyContent: 'center' }}>
      <Text allowFontScaling={false} style={{ color: plain.action, fontFamily: plain.bold, fontSize: size * 0.42, lineHeight: size * 0.56 }}>{who[0]}</Text>
    </View>
  );
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: sky, overflow: 'hidden' }}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <G transform={style === 'bun' || style === 'glasses' || style === 'beanie' ? 'rotate(6 32 32)' : 'rotate(-5 32 32)'}>
          {style === 'bun' && <Circle cx={36} cy={10} r={10} fill={hair} />}
          <Path d={style === 'bob' ? 'M8 49L12 24C13 3 49 0 53 24L57 48Q35 56 8 49' : 'M13 32C8 0 57 0 51 32L46 40H19Z'} fill={hair} />
          <Path d="M1 68Q5 47 29 46H35Q59 47 63 68" fill={shirt} />
          <Path d="M26 39L24 48Q32 56 40 48L38 39Z" fill={skin} />
          <Path d="M15 30Q7 26 11 35Q13 38 16 37Q20 47 32 47Q45 46 48 37Q53 39 54 32Q54 27 49 30Q49 11 31 13Q13 13 15 30" fill={skin} />
          {style === 'curly' ? [14, 21, 29, 38, 46, 51].map((x, i) =>
            <Circle key={x} cx={x} cy={[20, 15, 12, 13, 16, 21][i]} r={7.2} fill={hair} />) :
            <Path d="M13 29Q12 8 32 8T51 29Q42 27 37 17Q28 25 13 24Z" fill={hair} />}
          {style === 'beanie' && (
            <G>
              <Path d="M12 22Q11 4 30 3Q50 2 52 22Z" fill="#154A55" />
              <Path d="M20 18Q20 8 26 5M30 18V5M41 18Q41 9 35 5" stroke="#28727B" strokeWidth={2} fill="none" />
              <Rect x={10} y={16} width={44} height={8} rx={3} fill="#237D80" />
              <Rect x={39} y={16} width={7} height={8} rx={1} fill={shirt} />
            </G>
          )}
          {style === 'beard' && <Path d="M15 30Q24 47 31 36Q40 45 49 29Q48 49 32 49Q16 49 15 30" fill={hair} />}
          <Path d="M20 28Q23 26 26 27M37 27Q41 26 43 28" fill="none" stroke={hair} strokeWidth={2} strokeLinecap="round" />
          <Circle cx={24} cy={32} r={1.7} fill={line} />
          <Circle cx={40} cy={32} r={1.7} fill={line} />
          {style === 'glasses' && <G fill="none" stroke={line} strokeWidth={1.7}>
            <Circle cx={24} cy={32} r={6} /><Circle cx={40} cy={32} r={6} /><Path d="M30 31H34" />
          </G>}
          <Path d="M31 32L29 36H32" fill="none" stroke={line} strokeOpacity={0.45} strokeWidth={1.5} strokeLinecap="round" />
          <Path d="M26 38Q32 41 38 37Q34 46 26 38" fill="#FFFAED" />
          <Path d="M23 49Q31 58 41 49" fill="none" stroke="#FFF7E5" strokeWidth={2} />
        </G>
      </Svg>
    </View>
  );
}
