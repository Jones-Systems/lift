// One exercise in the list. A row that changed says what it was and why, and carries its own Undo.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Figure, hasFigure } from './Figure';
import type { Action } from './flow';
import { isChanged, moveOf, nameInText, nextFor, nowOf, rowWords, shortName, type Limits, type Line, weightWords } from './model';
import { Chip, RowAction, T } from './parts';
import { c, look, s } from './tokens';

/** What was different, in one short line. */
export function changeWords(l: Line): string {
  if (l.back) return 'Back as it was';
  const was = l.from && l.kind === 'swap' ? `Was ${nameInText(l.from)}` : '';
  return l.kind === 'swap' && l.why ? `${was}. ${l.why}` : was || l.why;
}

export function WorkoutRow({ line, pending, dim, soon, open, busy, act, reduceMotion, lines, limits, compact, status }: {
  line: Line; /** About to change. */ pending: boolean; /** Still only words: nothing is changing yet. */ soon: boolean; /** Not touched by what is being said. */ dim: boolean; open: boolean; busy: boolean; act: (a: Action) => void; reduceMotion: boolean; lines: readonly Line[]; limits: Limits; /** A short phone: rows stand closer. */ compact: boolean; /** Where this exercise is in a workout that has begun. */ status?: string;
}) {
  const row = nowOf(line), was = line.from, name = moveOf((row ?? was ?? line.to)!.move).name, changed = isChanged(line), marked = changed || line.back;
  const action: ReactNode = pending ? <View style={st.pending}><T as="chip" color={c.green}>{soon ? 'Will change' : 'Changing'}</T></View>
    : marked && !busy ? <RowAction kind={line.back ? 'redo' : 'undo'} name={name} testID={`ed3-${line.back ? 'redo' : 'undo'}-${line.key}`} onPress={() => act({ type: line.back ? 'again' : 'back', key: line.key })} />
      : null;
  if (!row) {
    return (
      <View style={[st.row, st.out, dim && st.dim]} testID={`ed3-row-${line.key}`}>
        <View style={st.words}><T as="body" color={c.soft}><T as="body" color={c.soft} style={st.struck}>{name}</T>{line.back ? '  not added' : /^To fit/.test(line.why) ? `  out ${line.why.toLowerCase()}` : line.why ? `  out. ${line.why}` : '  out'}</T></View>
        {action}
      </View>
    );
  }
  const move = moveOf(row.move), next = nextFor(line, lines, limits);
  return (
    <View style={[st.row, compact && st.compact, changed && st.changed, pending && st.lit, dim && st.dim, open && st.open]} testID={`ed3-row-${line.key}`}>
      <View style={st.top}>
        <Pressable testID={`ed3-open-${line.key}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${name}, ${rowWords(row)}${marked ? `. ${changeWords(line)}` : ''}`} accessibilityHint={open ? 'Closes the details' : 'Shows how it goes'}
          disabled={busy} onPress={() => act({ type: 'open', key: line.key })} style={({ pressed }) => [st.words, pressed && st.pressed]}>
          <T as="name">{name}</T>
          <T as="body" color={c.soft}>{status ? `${status} · ${weightWords(row)}` : rowWords(row)}</T>
        </Pressable>
        {action ?? (busy ? null : <View style={st.chevron} pointerEvents="none"><Icon name={open ? 'chevron-up' : 'chevron-down'} size={s.icon} color={c.soft} /></View>)}
      </View>
      {marked ? <T as="chip" color={c.green} accessible={false}>{changeWords(line)}</T> : null}
      {open ? (
        <View style={st.detail} testID={`ed3-detail-${line.key}`}>
          {hasFigure(move.id) ? <View style={st.stage}><Figure move={move.id} reduceMotion={reduceMotion} label={`${name}, shown by a person`} testID={`ed3-figure-${line.key}`} /></View> : null}
          <View style={st.cues}><T>{move.cues[0]}</T><T>{move.cues[1]}</T></View>
          <View style={st.chips}>
            {next ? <Chip testID={`ed3-swap-${line.key}`} label="Swap it" onPress={() => act({ type: 'wish', said: `Swap the ${shortName(row)}`, asks: [{ ask: { kind: 'swap', key: line.key, to: next.id }, label: `Swap ${shortName(line.from ?? row)}` }] })} /> : null}
            <Chip testID={`ed3-lighter-${line.key}`} label={row.kg === null ? 'Fewer sets' : 'Lighter'} onPress={() => act({ type: 'wish', said: `${row.kg === null ? 'Fewer sets of' : 'Lighter'} ${shortName(row)}`, asks: [{ ask: { kind: row.kg === null ? 'sets' : 'weight', by: -1, key: line.key }, label: `${row.kg === null ? 'Fewer sets,' : 'Lighter'} ${shortName(row)}` }] })} />
            {line.from ? <Chip testID={`ed3-remove-${line.key}`} label="Take it out" onPress={() => act({ type: 'wish', said: `Take out the ${shortName(row)}`, asks: [{ ask: { kind: 'remove', key: line.key }, label: `No ${shortName(row)}` }] })} /> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  row: { borderRadius: s.cardRadius, borderCurve: 'continuous', paddingHorizontal: s.s12, paddingVertical: s.s8 },
  compact: { paddingVertical: s.s4 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: s.s4 },
  words: { flex: 1, minWidth: 0, minHeight: s.target, justifyContent: 'center' },
  pressed: { opacity: s.pressed },
  changed: { backgroundColor: c.card },
  lit: { backgroundColor: c.card },
  out: { flexDirection: 'row', alignItems: 'center', gap: s.s4, paddingVertical: 0 },
  struck: { textDecorationLine: 'line-through' },
  dim: { opacity: s.aside },
  open: { backgroundColor: c.card },
  pending: { minWidth: s.undoWidth, minHeight: s.target, alignItems: 'center', justifyContent: 'center' },
  chevron: { width: s.target, minHeight: s.target, alignItems: 'center', justifyContent: 'center' },
  detail: { gap: s.s12, paddingTop: s.s8, paddingBottom: s.s4 },
  stage: { height: s.stage, borderRadius: s.s16, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: look.sky[0] },
  cues: { gap: s.s2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: s.s8 },
});
