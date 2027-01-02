// The first picture: the whole sky is the workout. One ray for each set, wide enough to know from across a room.
import { useId } from 'react';
import { Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Theme } from '../../contract';
import { out } from './outside.tokens';
import { beamsOf, SunMark, useEased } from './OutsideFan';
import { metaOf, type Shape, type Shown } from './OutsideModel';
import { fit, flow, FormMark, Lines } from './OutsideType';

const rad = Math.PI / 180;

export function Sunrise({ theme, shown, shape, arriving }: { theme: Theme; shown: Shown; shape: Shape; arriving: boolean }) {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const art = out.sunrise[shape];
  const tall = shape === 'tall';
  const height = out[shape];
  const beams = beamsOf(shown);
  const inner = out.wide - out.edge * 2;
  const [open] = useEased([1], arriving ? 0 : undefined, 1100);
  const title = fit(shown.title, 'display', art.title, inner, art.lines);
  const words = shown.words ? fit(shown.words, 'display', art.words, inner, 2) : undefined;
  const meta = flow(metaOf(shown, true), 'bold', art.meta, inner - 78);
  const [under] = useEased([words && !tall ? out.sunrise.under : 0]);
  const y = art.y + under * 0.35;
  // The ridge meets the sun below its words, and everything else on the land follows from there.
  const land = y + art.sun * 0.52 - 108;
  const from = art.from - (tall && title.lines.length < 2 ? -10 : 0);
  const after = from + (title.lines.length - 1) * (title.size + 1) + (tall ? 31 : 25);
  return (
    <G>
      <Defs>
        <LinearGradient id={`out-sky${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={out.color.sky} /><Stop offset="1" stopColor={out.color.skyLow} />
        </LinearGradient>
        <RadialGradient id={`out-beam${id}`} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={height * 0.72}>
          <Stop offset="0.2" stopColor={out.color.beam} stopOpacity={1} /><Stop offset="1" stopColor={out.color.beam} stopOpacity={0.35} />
        </RadialGradient>
        <LinearGradient id={`out-land${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={out.color.land} /><Stop offset="1" stopColor={out.color.landLow} />
        </LinearGradient>
      </Defs>
      <Rect width={out.wide} height={y + art.sun} fill={`url(#out-sky${id})`} />
      <G transform={`translate(${out.wide / 2} ${y})`}>
        {beams.map(beam => {
          const far = out.tall;
          const wide = Math.tan(beam.half * 0.92 * open * rad) * far;
          return <Path key={beam.key} transform={`rotate(${beam.angle})`} d={`M0 0L${-wide} ${-far}H${wide}Z`} fill={`url(#out-beam${id})`} />;
        })}
      </G>
      <SunMark theme={theme} shown={shown} beams={beams} x={art.x} y={y + (1 - open) * art.sun * 0.9} sun={art.sun} reach={art.reach - under} count={art.count} unit={art.unit}
        tip={out.color.ink} open={open} />
      <G transform={`translate(0 ${land})`}>
        <Path d="M0 112Q38 70 98 88Q168 114 206 108Q262 86 300 88T360 100V200H0Z" fill={out.color.ridge} />
        <Path d="M0 101Q62 90 132 118T266 118Q300 102 360 108V210H0Z" fill={out.color.hill} />
      </G>
      <Path transform={`translate(0 ${land})`} d={`M0 124Q50 110 112 134T238 131Q296 106 360 124V${height - land}H0Z`} fill={`url(#out-land${id})`} />
      {/* A nearer hill where a story puts its own buttons, so nothing but land is ever under them. */}
      {tall && <Path d={`M0 ${height - 44}Q70 ${height - 84} 168 ${height - 58}T360 ${height - 76}V${height}H0Z`} fill={out.color.near} />}
      {tall && <Path d={`M34 ${height - 44}Q82 ${height - 60} 128 ${height - 48}M58 ${height - 27}Q104 ${height - 42} 146 ${height - 31}M262 ${height - 50}Q300 ${height - 61} 332 ${height - 58}`} stroke={out.color.land} strokeWidth={2.4} strokeLinecap="round" fill="none" />}
      <G transform={`translate(0 ${land})`}>
        <Path d={tall ? 'M203 119Q262 116 206 130Q172 139 214 153H172Q142 139 196 127Q240 119 203 119' : 'M203 119Q258 116 208 127Q188 132 204 138H176Q164 131 198 125Q238 119 203 119'} fill={out.color.path} />
        <Path d="M288 129Q322 116 352 123M284 141Q312 131 340 137" stroke={out.color.hill} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      </G>
      {words && <Lines theme={theme} lines={words.lines} cut="display" size={words.size} lead={words.size * 1.16} x={out.wide / 2} y={tall && words.lines.length < 2 ? art.wordsAt + 14 : art.wordsAt} color={out.color.ink} middle />}
      <Lines theme={theme} lines={title.lines} cut="display" size={title.size} lead={title.size + 1} x={out.edge} y={from} color={out.color.onLand} />
      <Lines theme={theme} lines={meta} size={art.meta} lead={art.metaLead} x={out.edge} y={after} color={out.color.onLandSoft} />
      <FormMark theme={theme} x={out.wide - out.edge} y={after + (meta.length - 1) * art.metaLead} color={out.color.onLand} />
    </G>
  );
}
