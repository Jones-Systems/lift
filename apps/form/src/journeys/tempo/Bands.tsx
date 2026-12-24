import React, { memo, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { Reveal } from './Reveal';
import { band, color, motion, pigments } from './tokens';

const well = 'M-158 38V0C-158-25-128-44-85-44H85C128-44 158-25 158 0V38C158 14 127-4 85-4H-85C-127-4-158 14-158 38Z';
const face = 'M-158 0C-158 25-128 44-85 44H85C128 44 158 25 158 0V38C158 63 128 82 85 82H-85C-128 82-158 63-158 38Z';
const lip = 'M-158 0C-158-25-128-44-85-44H85C128-44 158-25 158 0S128 44 85 44H-85C-128 44-158 25-158 0ZM-149 0C-149 22-120 39-83 39H83C120 39 149 22 149 0S120-39 83-39H-83C-120-39-149-22-149 0Z';
const ridge = 'M-157 0C-157 24-128 44-85 44H85C128 44 157 24 157 0';
const ribs = 'M-151 23v22m3-18v22m3.5-19v22m4-19v22m4.5-19v22m5-19v22m5-19v22m5.5-20v22m6-20v22m6-21v22m6.5-21v22m6.5-21.5v22M-89 52v22m7-22v22m7-22v22m7-22v22';
const canvas = { width: '100%', height: '100%', viewBox: '0 0 380 290', fill: 'none' } as const;

function Lettering() {
  return <>
    <G transform="translate(-54 53) scale(1.16) skewX(-9)" fill={color.surface} fillRule="evenodd">
      <Path d="M0 17V0H13V3.8H4.4V7H12V10.6H4.4V17Z" />
      <Path d="M19.5 4C28.6 4 28.6 17.4 19.5 17.4C10.4 17.4 10.4 4 19.5 4ZM19.5 7.2C16 7.2 16 14.1 19.5 14.1C23 14.1 23 7.2 19.5 7.2Z" />
      <Path d="M27.6 17V4.4H31.5V6.6Q32.7 3.9 36 4.2L35.9 8C33 7.6 31.8 9 31.8 11V17Z" />
      <Path d="M37 17V4.4H40.9V6Q43.5 2.4 47.6 5.7C50.4 2.5 56.8 3.7 56.8 8.5V17H52.7V9.5C52.7 6.6 49 6.7 49 9.7V17H45V9.5C45 6.6 41.1 6.7 41.1 9.7V17Z" />
    </G>
    <Path d="M41 58l-4 10m9-10-4 10m9-10-4 10" stroke={band.detail} strokeWidth={2.8} strokeLinecap="round" />
  </>;
}

function stops(values: readonly (readonly [number, string, number?])[]) {
  return values.map(([offset, pigment, opacity = 1]) =>
    <Stop key={offset} offset={offset} stopColor={pigment} stopOpacity={opacity} />);
}

function Loop({ index, assembly }: { index: number; assembly: string }) {
  const id = 'loop' + useId().replace(/[^a-z0-9]/gi, '');
  const name = (['blue', 'lime', 'ice'] as const)[index % 3];
  const transform = [
    'translate(188 83) rotate(-17)', 'translate(190 127) rotate(-12)',
    'translate(191 177) rotate(-8)', 'translate(192 223) rotate(-6)',
  ][index] ?? `translate(192 ${223 + (index - 3) * 46}) rotate(-6)`;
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
        {index === 0 && <Lettering />}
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

export const Bands = memo(function Bands({ days, quiet }: { days: number; quiet: boolean }) {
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
        <Reveal key={count + '-' + layer} quiet={quiet} delay={layer * motion.stagger} drop style={StyleSheet.absoluteFill}>
          <Loop index={count - layer - 1} assembly={assembly} />
        </Reveal>
      ))}
    </View>
  );
});
