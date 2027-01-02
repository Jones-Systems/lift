// The second picture: someone's own photo, with the workout laid over one edge of it or cut out like a sticker.
import { useId } from 'react';
import { ClipPath, Defs, G, Image, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { Theme } from '../../contract';
import { out } from './outside.tokens';
import { beamsOf, SunMark } from './OutsideFan';
import { metaOf, type Place, type Shape, type Shown } from './OutsideModel';
import { SampleRoom } from './OutsideRoom';
import { fit, flow, FormMark, Lines } from './OutsideType';

export function PhotoPicture({ theme, shown, shape, place, photo }: { theme: Theme; shown: Shown; shape: Shape; place: Place; photo?: string }) {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const height = out[shape];
  return (
    <G>
      {photo ? <Image href={{ uri: photo }} x={0} y={0} width={out.wide} height={height} preserveAspectRatio="xMidYMid slice" />
        : <G transform={shape === 'square' ? 'translate(0 -190)' : undefined}><SampleRoom /></G>}
      {place === 'sticker' ? <Sticker theme={theme} shown={shown} shape={shape} /> : <Land theme={theme} shown={shown} shape={shape} top={place === 'top'} id={id} />}
    </G>
  );
}

/** Below, the photo is the sky and the workout comes up over our hill. Above, the photo is the land it rises from. */
function Land({ theme, shown, shape, top, id }: { theme: Theme; shown: Shown; shape: Shape; top: boolean; id: string }) {
  const art = out.photo[shape];
  const tall = shape === 'tall';
  const height = out[shape];
  const { wide, edge, clear } = out;
  const inner = wide - edge * 2;
  const beams = beamsOf(shown);
  // Beside the sun there is less room, so above the photo the words keep to its left.
  const reach = top ? art.reach * 0.84 : art.reach;
  const sunX = wide - (top ? 20 : edge) - reach * (top ? 1 : 0.9);
  const room = top ? sunX - reach - edge - 6 : inner;
  const title = fit(shown.title, 'display', art.title, room, top ? 3 : 2);
  const words = shown.words ? fit(shown.words, 'bold', art.words, inner, 2) : undefined;
  const meta = flow(metaOf(shown, false), 'bold', art.meta, top ? room : inner - 76);
  const titleLead = title.size * 1.06;
  const wordsTall = words ? words.lines.length * art.wordsLead + 6 : 0;
  const stack = wordsTall + title.lines.length * titleLead + meta.length * art.metaLead;
  const pad = tall ? 22 : 18;
  const foot = tall ? clear.bottom : pad;
  const head = tall ? clear.top : pad;
  // `line` is where land and sky meet: the top of our hill, or the lower edge of our sky.
  const line = top ? head + Math.max(stack + art.metaLead * 0.5, wordsTall + reach + art.sun * 0.72 - (tall ? 24 : 8)) + pad * 0.6 : height - foot - stack - pad - (tall ? 8 : 4);
  const from = top ? head : height - foot - stack;
  const titleAt = from + wordsTall + title.size * 0.82;
  const metaAt = titleAt + (title.lines.length - 1) * titleLead + art.metaLead * 1.06;
  const held = Math.min(0.96, top ? 1 - (head - 8) / line : (height - foot + 12 - line) / (height - line));
  const shore = top ? `M0 0H360V${line - 8}Q300 ${line - 20} 236 ${line + 2}T98 ${line + 2}Q40 ${line + 16} 0 ${line + 2}Z`
    : `M0 ${line + 10}Q48 ${line - 8} 112 ${line + 9}T246 ${line + 4}Q304 ${line - 14} 360 ${line - 2}V${height}H0Z`;
  const ridge = top ? `M0 0H360V${line + 2}Q296 ${line - 10} 232 ${line + 12}T96 ${line + 9}Q40 ${line + 26} 0 ${line + 12}Z`
    : `M0 ${line - 2}Q54 ${line - 24} 120 ${line - 1}T252 ${line - 8}Q306 ${line - 26} 360 ${line - 13}V${height}H0Z`;
  const mark = <SunMark theme={theme} shown={shown} beams={beams} x={sunX} y={line - art.sun * 0.66} sun={art.sun} reach={reach} count={art.count} unit={0} tip={top ? out.color.onLandWarm : out.color.ink} edge={top ? 0 : 3.5} />;
  return (
    <G>
      <Defs>
        <LinearGradient id={`photo-land${id}`} x1="0" y1={top ? '1' : '0'} x2="0" y2={top ? '0' : '1'}>
          {/* Just enough behind the words, then clearing again, so as much of the photo as possible is left. */}
          <Stop offset="0" stopColor={out.color.landLow} stopOpacity={out.photo.veil} /><Stop offset={held} stopColor={out.color.landLow} stopOpacity={out.photo.veil} />
          <Stop offset="1" stopColor={out.color.landLow} stopOpacity={tall ? out.photo.veilFar : out.photo.veil} />
        </LinearGradient>
        <ClipPath id={`photo-shore${id}`}><Path d={shore} /></ClipPath>
      </Defs>
      {!top && mark}
      {!top && <Path d={ridge} fill={out.color.hill} opacity={0.9} />}
      {top && <Path d={ridge} fill={out.color.ridge} opacity={0.9} />}
      <Path d={shore} fill={`url(#photo-land${id})`} />
      {top && <G clipPath={`url(#photo-shore${id})`}>{mark}<Rect width={0} height={0} /></G>}
      {words && <Lines theme={theme} lines={words.lines} size={words.size} lead={art.wordsLead} x={edge} y={from + words.size * 0.8} color={out.color.onLandWarm} />}
      <Lines theme={theme} lines={title.lines} cut="display" size={title.size} lead={titleLead} x={edge} y={titleAt} color={out.color.onLand} />
      <Lines theme={theme} lines={meta} size={art.meta} lead={art.metaLead} x={edge} y={metaAt} color={out.color.onLand} />
      {!top && <FormMark theme={theme} x={wide - edge} y={metaAt + (meta.length - 1) * art.metaLead} color={out.color.onLand} />}
      {top && <FormMark theme={theme} x={wide - edge} y={height - (tall ? clear.bottom : pad)} color={out.color.ink} edge={out.photo.cutWords} />}
    </G>
  );
}

/** Nothing behind it at all. A wide edge of paper around every ray and letter keeps it readable on any photo. */
function Sticker({ theme, shown, shape }: { theme: Theme; shown: Shown; shape: Shape }) {
  const art = out.photo[shape];
  const tall = shape === 'tall';
  const height = out[shape];
  const { wide, edge, clear } = out;
  const inner = wide - edge * 2 - 10;
  const title = fit(shown.title, 'display', art.title, inner, tall ? 2 : 1);
  const words = shown.words ? fit(shown.words, 'bold', art.words, inner, 2) : undefined;
  const meta = flow(metaOf(shown, false), 'bold', art.meta, inner);
  const lead = title.size * 1.1;
  const foot = height - (tall ? clear.bottom : 18);
  const wordsTall = words ? words.lines.length * (art.wordsLead + 1) + 4 : 0;
  const markAt = foot;
  const metaAt = markAt - art.metaLead * 1.25 - (meta.length - 1) * art.metaLead;
  const wordsAt = metaAt - art.metaLead * 1.1 - wordsTall + art.wordsLead;
  const titleAt = (words ? wordsAt - art.wordsLead * 1.1 : metaAt - art.metaLead * 1.2) - (title.lines.length - 1) * lead;
  const grow = tall ? 1.24 : 1.12;
  const sun = art.sun * grow;
  return (
    <G>
      <SunMark theme={theme} shown={shown} beams={beamsOf(shown)} x={wide / 2} y={titleAt - title.size - sun * 0.94} sun={sun} reach={art.reach * grow} count={art.count * grow} unit={0}
        edge={out.photo.cut} tip={out.color.ink} />
      <Lines theme={theme} lines={title.lines} cut="display" size={title.size} lead={lead} x={wide / 2} y={titleAt} color={out.color.ink} middle edge={out.photo.cutWords * 1.3} />
      {words && <Lines theme={theme} lines={words.lines} size={words.size} lead={art.wordsLead + 1} x={wide / 2} y={wordsAt} color={theme.action} middle edge={out.photo.cutWords} />}
      <Lines theme={theme} lines={meta} size={art.meta} lead={art.metaLead} x={wide / 2} y={metaAt} color={out.color.ink} middle edge={out.photo.cutWords} />
      <FormMark theme={theme} x={wide / 2 + 33} y={markAt} color={out.color.ink} edge={out.photo.cutWords} />
    </G>
  );
}
