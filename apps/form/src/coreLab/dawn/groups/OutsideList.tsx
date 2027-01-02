// The third picture: the workout set by set, for people who like to see what was in it. Words and circles on warm paper.
import { useId } from 'react';
import { View } from 'react-native';
import { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { Theme } from '../../contract';
import { out } from './outside.tokens';
import { useEased, warmth } from './OutsideFan';
import { metaOf, setsText, type Shape, type Shown, type ShownMove } from './OutsideModel';
import { fit, flow, FormMark, Lines, widthOf } from './OutsideType';
import { WorkoutDisc } from './WorkoutMarks';

const tally = (move: ShownMove) => {
  const loads = [...new Set(move.sets.map(set => set.load))];
  return { same: loads.length === 1, load: loads.length === 1 ? loads[0] : undefined };
};

/** Where everything in the list goes. The words and the small drawings beside them both follow it. */
function layOut(shown: Shown, shape: Shape) {
  const art = out.list[shape];
  const tall = shape === 'tall';
  const height = out[shape];
  const { wide, edge, clear } = out;
  const inner = wide - edge * 2;
  const title = fit(shown.title, 'display', art.title, inner, tall ? 2 : 1);
  const meta = flow(metaOf(shown, false), 'bold', art.meta, inner);
  const words = shown.words ? fit(shown.words, 'bold', art.words, inner, 2) : undefined;
  const metaAt = art.top + (title.lines.length - 1) * (title.size + 1) + art.metaLead * 1.16;
  const wordsAt = metaAt + (meta.length - 1) * art.metaLead + art.wordsLead * 1.12;
  const top = (words ? wordsAt + (words.lines.length - 1) * art.wordsLead : metaAt + (meta.length - 1) * art.metaLead) + (tall ? 20 : 10);
  const rows = shown.moves.slice(0, out.list.most);
  const more = shown.moves.length - rows.length;
  const foot = height - (tall ? clear.bottom + 34 : 42) - (more > 0 ? art.metaLead : 0);
  const row = Math.min(art.row, (foot - top) / rows.length);
  const size = Math.min(1, row / (tall ? 70 : 52));
  // Where there is no height for two lines, the circles sit beside the name.
  const beside = row < (tall ? 58 : 46);
  const figure = beside ? 0 : Math.min(art.figure, row * 0.84);
  return { art, tall, height, wide, edge, clear, inner, title, meta, words, metaAt, wordsAt, top, rows, more, foot, row, size, beside, figure };
}

/** A still figure beside each exercise, laid over the words at the same scale. */
export function ListFigures({ theme, shown, shape, scale }: { theme: Theme; shown: Shown; shape: Shape; scale: number }) {
  const { rows, top, row, figure, wide, edge } = layOut(shown, shape);
  if (!figure) return null;
  return rows.map((move, i) => move.movement && (
    <View key={i} style={{ position: 'absolute', left: (wide - edge - figure) * scale, top: (top + row * i + (row - figure) / 2) * scale }}>
      <WorkoutDisc theme={theme} movement={move.movement} size={figure * scale} />
    </View>
  ));
}

export function ListPicture({ theme, shown, shape }: { theme: Theme; shown: Shown; shape: Shape }) {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const { art, tall, height, wide, edge, clear, inner, title, meta, words, metaAt, wordsAt, top, rows, more, foot, row, size, beside, figure } = layOut(shown, shape);
  const counted = shown.moves.some(move => move.sets.some(set => set.reps !== undefined));
  const [grown] = useEased([counted ? 1 : 0]);
  let set = 0;
  return (
    <G>
      <Defs>
        <LinearGradient id={`list-paper${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={out.color.paper} /><Stop offset="0.72" stopColor={out.color.paper} /><Stop offset="1" stopColor={out.color.sunTop} />
        </LinearGradient>
      </Defs>
      <Rect width={wide} height={height} fill={`url(#list-paper${id})`} />
      <Lines theme={theme} lines={title.lines} cut="display" size={title.size} lead={title.size + 1} x={edge} y={art.top} color={out.color.ink} />
      <Lines theme={theme} lines={meta} size={art.meta} lead={art.metaLead} x={edge} y={metaAt} color={out.color.soft} />
      {words && <Lines theme={theme} lines={words.lines} size={words.size} lead={art.wordsLead} x={edge} y={wordsAt} color={theme.action} />}
      {rows.map((move, i) => {
        const at = top + row * i;
        const most = Math.max(...move.sets.map(one => widthOf(one.load ?? '', 'body', art.load * 0.84)));
        const { same, load } = tally(move);
        const r = (art.dot + (art.disc - art.dot) * grown) * size;
        const slot = Math.max(r * 2 + 7 * size, same ? 0 : most + 8);
        const tail = [...(counted ? ['reps'] : [setsText(move.sets.length)]), ...(load ? [load] : [])].join(' · ');
        const nameSize = art.name * Math.max(0.78, size);
        const squeeze = Math.min(1, (beside ? inner * 0.5 : inner - figure - 10 - widthOf(tail, 'body', art.load) - 10) / (slot * move.sets.length));
        const name = fit(move.name ?? '', 'bold', nameSize, beside ? inner * 0.46 : inner - figure - 8, 1);
        const left = beside ? edge + inner * 0.5 : edge;
        const y = beside ? at + row * 0.5 : at + row * 0.5 + (tall ? 18 : 13) * size;
        return (
          <G key={i}>
            <Lines theme={theme} lines={name.lines} size={name.size} lead={0} x={edge} y={beside ? y + name.size * 0.34 : at + row * 0.5 - (tall ? 11 : 8) * size} color={out.color.ink} />
            {move.sets.map((one, n) => {
              const colors = warmth(set, shown.sets);
              set += 1;
              const x = left + (same ? r : slot / 2) * squeeze + n * slot * squeeze;
              return (
                <G key={n}>
                  <Circle cx={x} cy={y} r={r * squeeze} fill={colors[0]} />
                  {one.reps !== undefined && <Lines theme={theme} lines={[String(one.reps)]} cut="display" size={art.number * size * squeeze} lead={0} x={x} y={y + art.number * size * squeeze * 0.35} color={out.color.ink} middle opacity={grown} />}
                  {!same && one.load && !beside && <Lines theme={theme} lines={[one.load]} cut="body" size={art.load * 0.84 * squeeze} lead={0} x={x} y={y + r + art.load} color={out.color.soft} middle />}
                </G>
              );
            })}
            {!beside && <Lines theme={theme} lines={[tail]} cut="body" size={art.load} lead={0} x={left + move.sets.length * slot * squeeze + 5} y={y + art.load * 0.34} color={out.color.soft} />}
          </G>
        );
      })}
      {more > 0 && <Lines theme={theme} lines={[`and ${more} more`]} cut="body" size={art.load} lead={0} x={edge} y={foot + art.load} color={out.color.soft} />}
      <G transform={`translate(0 ${height - (tall ? 78 : 30)})`}>
        {tall && <Circle cx={92} cy={4} r={26} fill={out.color.sun} />}
        {tall && <Path d="M0 18Q58 -14 128 10T256 2Q312 -14 360 4V90H0Z" fill={out.color.ridge} />}
        <Path d={tall ? 'M0 30Q62 12 132 33T268 28Q306 12 360 22V90H0Z' : 'M0 16Q62 2 132 17T268 13Q306 2 360 8V90H0Z'} fill={out.color.hill} />
        <Path d={tall ? 'M0 50Q60 34 118 52T240 48Q300 32 360 46V90H0Z' : 'M0 27Q60 15 118 27T240 25Q300 14 360 21V90H0Z'} fill={out.color.land} />
      </G>
      <FormMark theme={theme} x={wide - edge} y={tall ? height - clear.bottom - 14 : height - 38} color={out.color.ink} />
    </G>
  );
}
