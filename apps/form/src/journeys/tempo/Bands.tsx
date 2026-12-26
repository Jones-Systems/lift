import React, { memo, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { Reveal } from './Reveal';
import { band, color, fonts, motion, pigments } from './tokens';
import { tone } from './today.tokens';

const well = 'M-158 38V0C-158-25-128-44-85-44H85C128-44 158-25 158 0V38C158 14 127-4 85-4H-85C-127-4-158 14-158 38Z';
const face = 'M-158 0C-158 25-128 44-85 44H85C128 44 158 25 158 0V38C158 63 128 82 85 82H-85C-128 82-158 63-158 38Z';
const lip = 'M-158 0C-158-25-128-44-85-44H85C128-44 158-25 158 0S128 44 85 44H-85C-128 44-158 25-158 0ZM-149 0C-149 22-120 39-83 39H83C120 39 149 22 149 0S120-39 83-39H-83C-120-39-149-22-149 0Z';
const ridge = 'M-157 0C-157 24-128 44-85 44H85C128 44 157 24 157 0';
const ribs = 'M-151 23v22m3-18v22m3.5-19v22m4-19v22m4.5-19v22m5-19v22m5-19v22m5.5-20v22m6-20v22m6-21v22m6.5-21v22m6.5-21.5v22M-89 52v22m7-22v22m7-22v22m7-22v22';
const canvas = { width: '100%', height: '100%', viewBox: '0 0 380 290', fill: 'none' } as const;

/** The name is written on the top band in the headline face, followed by Form's slanted marks. */
function Lettering() {
  return <>
    <SvgText x={14} y={73} textAnchor="end" fontFamily={fonts.headline} fontSize={29} fill={color.surface} transform="skewX(-6)">form</SvgText>
    <Path d="M33 57l-4 12m11-12-4 12m11-12-4 12" stroke={band.detail} strokeWidth={3.2} strokeLinecap="round" />
  </>;
}

function stops(values: readonly (readonly [number, string, number?])[]) {
  return values.map(([offset, pigment, opacity = 1]) =>
    <Stop key={offset} offset={offset} stopColor={pigment} stopOpacity={opacity} />);
}

const place = (index: number) => [
  'translate(188 83) rotate(-17)', 'translate(190 127) rotate(-12)',
  'translate(191 177) rotate(-8)', 'translate(192 223) rotate(-6)',
][index] ?? `translate(192 ${223 + (index - 3) * 46}) rotate(-6)`;

/** A band still waiting for its day: the same loop, without colour. */
function GhostLoop({ index, assembly }: { index: number; assembly: string }) {
  return <Svg {...canvas}>
    <G transform={assembly}><G transform={place(index)}>
      <Path d={well} fill={tone.ghostWell} />
      <Path d={lip} fill={tone.ghost} fillRule="evenodd" />
      <Path d={face} fill={tone.ghost} />
    </G></G>
  </Svg>;
}

function Loop({ index, assembly, hue }: { index: number; assembly: string; hue?: number }) {
  const id = 'loop' + useId().replace(/[^a-z0-9]/gi, '');
  const name = (['blue', 'lime', 'ice'] as const)[(hue ?? index) % 3];
  const transform = place(index);
  return <Svg {...canvas}>
    <Defs>
      <LinearGradient id={id + 'body'}>{stops(pigments[name])}</LinearGradient>
      <LinearGradient id={id + 'inner'}>{stops(pigments[`${name}Well`])}</LinearGradient>
      <LinearGradient id={id + 'rim'}>{stops(pigments.rim)}</LinearGradient>
      <LinearGradient id={id + 'gloss'} x2="0%" y2="100%">{stops(pigments.shine)}</LinearGradient>
    </Defs>
    <G transform={assembly}>
      <G transform={transform}>
        <Path d={well} fill={`url(#${id}inner)`} />
        <Path d={lip} fill={`url(#${id}body)`} fillRule="evenodd" />
        <Path d={face} fill={`url(#${id}body)`} />
        <Path d={lip} fill={`url(#${id}rim)`} fillRule="evenodd" opacity={.64} />
        <Path d={ridge} stroke={`url(#${id}rim)`} strokeWidth={1.3} />
        <Path d={face} fill={`url(#${id}gloss)`} opacity={.5} />
        <G transform={index % 2 ? undefined : 'scale(-1 1)'} strokeWidth={1.5} strokeLinecap="round">
          <Path d={ribs} stroke={band.grip} opacity={.16} />
          <Path d={ribs} transform="translate(1.4 0)" stroke={color.surface} opacity={.38} />
        </G>
        {index === 0 && hue === undefined && <Lettering />}
      </G>
    </G>
  </Svg>;
}

function assemblyFor(count: number) {
  if (count <= 3) return `translate(0 ${[0, 57, 23, 0][count]})`;
  if (count === 4) return 'translate(21 -3) scale(.89)';
  const scale = 269 / (305 + (count - 4) * 46);
  return `translate(${190 * (1 - scale)} 0) scale(${scale})`;
}

export const Bands = memo(function Bands({ days, quiet, done }: {
  days: number; quiet: boolean;
  /** Stacks one coloured band per finished day, from the bottom up. Every band is coloured when left out. */
  done?: number;
}) {
  const contact = 'shadow' + useId().replace(/[^a-z0-9]/gi, '');
  const count = Math.min(7, Math.max(0, Math.round(days)));
  const assembly = assemblyFor(count);
  if (!count) return null;
  return (
    <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      aria-hidden style={StyleSheet.absoluteFill}>
      <Svg {...canvas}>
        <Defs><RadialGradient id={contact}>{stops(pigments.contact)}</RadialGradient></Defs>
        <G transform={count <= 2 ? `translate(0 ${count === 1 ? -32 : -21})` : undefined}>
          <Ellipse cx={184} cy={261} rx={171} ry={25} fill={`url(#${contact})`} transform="rotate(-5 184 261)" />
          <Ellipse cx={156} cy={264} rx={115} ry={14} fill={`url(#${contact})`} transform="rotate(-4 156 264)" />
        </G>
      </Svg>
      {Array.from({ length: count }, (_, layer) => (
        <Reveal key={count + '-' + layer + (done === undefined || layer < done)} quiet={quiet} delay={layer * motion.stagger} drop style={StyleSheet.absoluteFill}>
          {done === undefined || layer < done ? <Loop index={count - layer - 1} assembly={assembly} hue={done === undefined ? undefined : layer} />
            : <GhostLoop index={count - layer - 1} assembly={assembly} />}
        </Reveal>
      ))}
    </View>
  );
});
