import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { DRAFT_ERROR_COPY } from '../../body/copy';
import { CONSTRUCTS, parseLength, type DraftError } from '../../body/session';
import { Icon } from '../../features/shared/icons';
import type { Theme } from '../contract';
import { Action, Type } from '../kit';
import { Comparison, Exercise } from './Comparison';
import { Finish, Page, type Navigation } from './Page';

const pairs = {
  reach: {
    name: 'Reach', first: CONSTRUCTS.stature, second: CONSTRUCTS.armSpan,
    sample: ['168', '172'],
  },
  arm: {
    name: 'Right arm', first: CONSTRUCTS.upperArm, second: CONSTRUCTS.forearm,
    sample: ['32', '26'],
  },
} as const;
type Pair = keyof typeof pairs;
type Draft = { first: string; second: string };
type Lengths = { pair: Pair; first: number; second: number };
const blank: Draft = { first: '', second: '' };

function errorText(error: DraftError) {
  return error === 'value_too_precise' ? 'Use at most one decimal place.' : DRAFT_ERROR_COPY[error];
}

function Length({ theme, label, detail, value, change, error, id }: {
  theme: Theme; label: string; detail: string; value: string; change(text: string): void; error?: string; id: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={s.field}>
      <Type theme={theme} role="strong">{label}</Type>
      <Type theme={theme} role="caption" color={theme.muted}>{detail}</Type>
      <View style={[s.inputRow, {
        backgroundColor: theme.card, borderRadius: Math.min(theme.radius, 18),
        borderColor: focused || error ? theme.ink : theme.line,
      }]}>
        <TextInput testID={`body-${id}`} accessibilityLabel={`${label} in centimeters`}
          accessibilityHint={error || detail} value={value} keyboardType="decimal-pad"
          autoCorrect={false} autoComplete="off" autoCapitalize="none"
          onChangeText={change} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          onSubmitEditing={Keyboard.dismiss}
          style={[s.input, { color: theme.ink, fontFamily: theme.bold }]} />
        <Type theme={theme} color={theme.muted} style={{ flexShrink: 0 }}>cm</Type>
      </View>
      {error && <View style={s.error} accessibilityRole="alert">
        <Icon name="circle-alert" color={theme.ink} size={20} />
        <Type theme={theme} style={s.flex}>{error}</Type>
      </View>}
    </View>
  );
}

function Editor({ theme, back, done, previous, editing, submit }: Navigation & {
  previous?: Lengths; editing: boolean; submit(lengths: Lengths): void;
}) {
  const [pair, choose] = useState<Pair>(previous?.pair ?? 'reach');
  const [drafts, setDrafts] = useState<Record<Pair, Draft>>(() => {
    const initial = { reach: blank, arm: blank };
    if (previous) initial[previous.pair] = { first: String(previous.first), second: String(previous.second) };
    return initial;
  });
  const [attempted, setAttempted] = useState(false);
  const large = useWindowDimensions().fontScale > 1.25;
  const draft = drafts[pair];
  const update = (patch: Partial<Draft>) => setDrafts(old => ({ ...old, [pair]: { ...old[pair], ...patch } }));
  const fields = pairs[pair];
  const first = parseLength(draft.first, 'cm');
  const second = parseLength(draft.second, 'cm');

  function review() {
    Keyboard.dismiss();
    if (!first.ok || !second.ok) {
      setAttempted(true);
      return;
    }
    submit({ pair, first: first.value, second: second.value });
  }

  return (
    <Page theme={theme} back={back} done={done} title={editing ? pair === 'arm' ? 'Edit right arm lengths' : 'Edit reach' : 'Enter lengths'}
      context="Session only" id="entry" detail="Use sample numbers in centimeters, with up to one decimal place."
      actions={
        <>
          {attempted && (!first.ok || !second.ok) && (
            <Type theme={theme} role="strong">Check the marked entries above.</Type>
          )}
          <Action theme={theme} label={editing ? 'Update comparison' : 'Compare lengths'} testID="body-compare" onPress={review} />
          {editing && <Action theme={theme} label="Cancel edit" kind="quiet" onPress={back} />}
        </>
      }>
      {!editing && (
        <View style={[s.segment, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
          {(['reach', 'arm'] as const).map(key => {
            const selected = pair === key;
            return (
              <Pressable key={key} accessibilityRole="radio" accessibilityLabel={pairs[key].name}
                accessibilityState={{ checked: selected }} onPress={() => { choose(key); setAttempted(false); }}
                style={({ pressed }) => [s.tab, large && s.full, {
                  borderRadius: theme.radius - 4, backgroundColor: selected ? theme.card : 'transparent',
                  borderColor: selected ? theme.ink : 'transparent', opacity: pressed ? 0.7 : 1,
                }]}>
                <Type theme={theme} role="strong" style={s.center}>{pairs[key].name}</Type>
              </Pressable>
            );
          })}
        </View>
      )}
      <Length theme={theme} id="first" label={fields.first.label} detail={fields.first.endpoints}
        value={draft.first} change={text => update({ first: text })}
        error={attempted && !first.ok ? errorText(first.error) : undefined} />
      <Length theme={theme} id="second" label={fields.second.label} detail={fields.second.endpoints}
        value={draft.second} change={text => update({ second: text })}
        error={attempted && !second.ok ? errorText(second.error) : undefined} />
      {!draft.first && !draft.second && (
        <Action theme={theme} kind="quiet" label="Fill with sample numbers" testID="body-fill"
          onPress={() => {
            Keyboard.dismiss();
            update({ first: fields.sample[0], second: fields.sample[1] });
          }} />
      )}
    </Page>
  );
}

export function Manual({ theme, back, done }: Navigation) {
  const [current, setCurrent] = useState<Lengths>();
  const [undo, setUndo] = useState<Lengths>();
  const [step, show] = useState<'entry' | 'edit' | 'review' | 'exercise'>('entry');

  if (step === 'exercise') return <Exercise theme={theme} done={done} back={() => show('review')} />;
  if (!current || step !== 'review') return (
    <Editor theme={theme} done={done} back={step === 'edit' ? () => show('review') : back}
      previous={current} editing={step === 'edit'}
      submit={next => {
        if (!current || current.pair !== next.pair || current.first !== next.first || current.second !== next.second) {
          setUndo(current?.pair === next.pair ? current : undefined);
          setCurrent(next);
        }
        show('review');
      }} />
  );

  const pair = pairs[current.pair];
  const difference = Math.abs(Math.round(current.first * 10) - Math.round(current.second * 10)) / 10;
  return (
    <Page theme={theme} back={() => show('entry')} done={done} exitLabel="Done" id="manual-results" context="Session only"
      title={current.pair === 'arm' ? 'Right arm lengths' : 'Height and reach'}
      detail={difference ? `The two entries differ by ${difference} cm.` : 'The two entries are the same length.'}
      actions={<Finish theme={theme} done={done} showExercise={() => show('exercise')} />}>
      <Comparison theme={theme} readings={[
        { label: pair.first.label, to: current.first }, { label: pair.second.label, to: current.second },
      ]} />
      <Type theme={theme} color={theme.muted}>
        The bars compare only the numbers you entered. Form can’t check how accurate they are.
      </Type>
      <View style={s.field}>
        <Action theme={theme} kind="outline" label="Edit lengths" testID="body-edit" onPress={() => show('edit')} />
        {undo && <Action theme={theme} kind="quiet" label="Undo edit" testID="body-undo"
          onPress={() => { setCurrent(undo); setUndo(undefined); }} />}
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  segment: { padding: v3.space.s4, gap: v3.space.s4, flexDirection: 'row', flexWrap: 'wrap' },
  tab: { flexBasis: 116, flexGrow: 1, minHeight: v3.size.pt48, borderWidth: v3.stroke.outline, padding: v3.space.s8, justifyContent: 'center' },
  full: { flexBasis: '100%' },
  field: { gap: v3.space.s6 },
  inputRow: { minHeight: v3.size.pt56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: v3.space.s16, gap: v3.space.s8, borderWidth: v3.stroke.focus },
  input: { flex: 1, minWidth: 0, minHeight: v3.size.pt52, fontSize: v3.typeSize.pt24, paddingVertical: v3.space.s8, fontVariant: ['tabular-nums'] },
  error: { flexDirection: 'row', gap: v3.space.s8, alignItems: 'center' },
});
