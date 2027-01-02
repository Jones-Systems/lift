// Words inside a picture. They are part of the drawing, so they keep their size whatever text size the phone is set to,
// and they are fitted by the real width of every letter, so nothing is ever cut off.
import { Platform } from 'react-native';
import { G, Path, Text as Letters } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { letters, out } from './outside.tokens';

export type Cut = 'display' | 'body' | 'bold';
const space = 32;
const tight = -0.022;

export function widthOf(text: string, cut: Cut, size: number) {
  const known: readonly number[] = letters[cut];
  let sum = 0;
  for (const letter of text) {
    const code = letter.codePointAt(0)!;
    sum += letter === '’' || letter === '·' ? known[7] + 8 : known[code - space] ?? letters.other;
  }
  return (sum / 100 + (cut === 'display' ? tight * text.length : 0)) * size;
}

/** Breaks words over lines no wider than `width`. One very long word is broken too, rather than running off the picture. */
export function wrap(text: string, cut: Cut, size: number, width: number) {
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(' ')) {
    if (line && widthOf(`${line} ${word}`, cut, size) <= width) { line = `${line} ${word}`; continue; }
    if (line) lines.push(line);
    while (widthOf(word, cut, size) > width && [...word].length > 1) {
      const all = [...word];
      let end = all.length - 1;
      while (end > 1 && widthOf(all.slice(0, end).join(''), cut, size) > width) end -= 1;
      lines.push(all.slice(0, end).join(''));
      word = all.slice(end).join('');
    }
    line = word;
  }
  return line ? [...lines, line] : lines;
}

/** The same number of lines, as even as they go, so no single word is left alone at the end. */
function even(text: string, cut: Cut, size: number, width: number, lines: string[]) {
  let best = lines;
  const longest = Math.max(...text.split(' ').map(word => widthOf(word, cut, size)));
  for (let narrow = width - 4; lines.length > 1 && narrow > Math.max(width * 0.5, longest); narrow -= 4) {
    const next = wrap(text, cut, size, narrow);
    if (next.length > lines.length || next.some(line => widthOf(line, cut, size) > narrow)) break;
    best = next;
  }
  return best;
}

/** The largest size at which the words fit in so many lines, and those lines. */
export function fit(text: string, cut: Cut, size: number, width: number, most: number) {
  for (let now = size; ; now -= 1) {
    const lines = wrap(text, cut, now, width);
    const whole = text.split(' ').every(word => widthOf(word, cut, now) <= width);
    if ((lines.length <= most && whole) || now <= size * 0.45) return { size: now, lines: even(text, cut, now, width, lines) };
  }
}

/** Keeps each fact whole: a line ends between two facts and never inside one. */
export function flow(facts: readonly string[], cut: Cut, size: number, width: number) {
  const lines: string[] = [];
  for (const fact of facts) {
    const longer = lines.length ? `${lines.at(-1)} · ${fact}` : fact;
    if (lines.length && widthOf(longer, cut, size) <= width) lines[lines.length - 1] = longer; else lines.push(fact);
  }
  return lines;
}

const faces = (theme: Theme): Record<Cut, string> => ({ display: theme.display, body: theme.body, bold: theme.bold });

/** Lines of words. `cut` draws a wide edge of paper around every letter, so they read on top of anything. */
export function Lines({ theme, lines, cut = 'bold', size, lead, x, y, color, middle = false, end = false, edge = 0, opacity = 1, turn }: {
  theme: Theme; lines: readonly string[]; cut?: Cut; size: number; lead: number; x: number; y: number; color: string;
  middle?: boolean; end?: boolean; edge?: number; opacity?: number; turn?: string;
}) {
  const shared = {
    x, fontFamily: faces(theme)[cut], fontSize: size, textAnchor: middle ? 'middle' as const : end ? 'end' as const : 'start' as const,
    letterSpacing: cut === 'display' ? size * tight : 0,
    // The font file is already the weight its name says.
    ...(Platform.OS === 'web' && { fontWeight: 'normal' as const }),
  };
  return (
    <G opacity={opacity} transform={turn}>
      {edge > 0 && lines.map((line, i) => (
        <Letters key={`edge-${i}`} {...shared} y={y + i * lead} fill={out.color.cut} stroke={out.color.cut} strokeWidth={edge} strokeLinejoin="round">{line}</Letters>
      ))}
      {lines.map((line, i) => <Letters key={i} {...shared} y={y + i * lead} fill={color}>{line}</Letters>)}
    </G>
  );
}

/** The small Form mark, set from its right edge. It is the only name on a picture besides the person's own. */
export function FormMark({ theme, x, y, color, size = 19, edge = 0 }: { theme: Theme; x: number; y: number; color: string; size?: number; edge?: number }) {
  const width = widthOf('Form', 'display', size);
  const scale = size / 26;
  const left = x - width - 36 * scale - size * 0.26;
  const light = color === out.color.onLand;
  return (
    <G>
      <G transform={`translate(${left} ${y - 25.5 * scale}) scale(${scale})`}>
        {edge > 0 && <Path stroke={out.color.cut} strokeWidth={edge / scale} strokeLinejoin="round" fill={out.color.cut}
          d="M9 17C7 8 12 3 19 3Q26 4 27 12L35 12Q32 29 5 27Q2 20 1 10Z" />}
        <Path fill={v3.dawnArt.goldDeep} d="M9 17C7 8 12 3 19 3Q26 4 27 12L23 21Z" />
        <Path fill={out.color.sunTop} d="M11 9Q15 2 21 4L18 16Z" />
        <Path fill={light ? out.color.markFar : v3.dawnArt.mat} d="M1 10Q15 10 21 27Q5 29 1 10Z" />
        <Path fill={light ? out.color.markNear : theme.action} d="M5 27Q18 10 35 12Q32 29 5 27Z" />
        <Path fill={light ? out.color.markFold : theme.ink} d="M5 27L35 12Q31 29 5 27Z" />
      </G>
      <Lines theme={theme} lines={['Form']} cut="display" size={size} lead={size} x={x} y={y} color={color} end edge={edge} />
    </G>
  );
}
