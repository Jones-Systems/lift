import { useLayoutEffect, useRef, useState } from 'react';
import { kgFromDisplay, KG_PER_LB } from '../../features/training/model';
import type { Training } from '../model';
import type { Draft, Entry, JourneyPort, Unit } from '../port';
import { cursor, nextDraft, previous, samePerformance, valid } from './progress';
import { shownLoad } from '../weight';
import { useRest } from './rest';

type Input = { draft: Draft; shown?: { unit: Unit; value: number } };
type Request =
  | { kind: 'save'; draft: Draft; known: Set<string>; back?: boolean }
  | { kind: 'remove'; entry: Entry; undo: boolean };
type Editor = {
  sessionId?: string; focus?: string; editId?: string; skipped: Set<string>;
  inputs: Map<string, Input>; pending?: Request; waiting?: boolean;
};

const fresh = (sessionId?: string): Editor => ({ sessionId, inputs: new Map(), skipped: new Set() });
const slot = (draft: Draft) => JSON.stringify([draft.key, draft.number, draft.id]);
const matches = (entry: Entry, target: Entry) =>
  entry.id === target.id && entry.key === target.key && entry.number === target.number;

export function useTraining(data: JourneyPort, notify: (text: string) => void): Training | null {
  const session = data.active;
  const [stored, setEditor] = useState(() => fresh(session?.id));
  // Changes made but not yet saved, so leaving a workout and coming back does not lose them.
  const unsaved = useRef(new Map<string, Map<string, Input>>()).current;
  const reopen = (id?: string): Editor => ({ ...fresh(id), inputs: new Map(id ? unsaved.get(id) : undefined) });
  const editor = stored.sessionId === session?.id ? stored : reopen(session?.id);
  const { pending } = editor;
  const blocked = data.busy || data.locked;
  // Invalidate callbacks synchronously on dispatch and whenever their session snapshot is replaced.
  const live = useRef<object | null>(null);
  const render = {};
  useLayoutEffect(() => {
    live.current = render;
    return () => { live.current = null; };
  });

  const submit = (request: Request) => {
    if (blocked || pending || live.current !== render) return;
    live.current = null;
    setEditor({ ...editor, pending: request });
    try {
      if (request.kind === 'save') data.save(request.draft);
      else data.remove(request.entry.id);
    } catch {
      setEditor({ ...editor });
      notify('Couldn’t confirm this change. Check your sets before trying again.');
    }
  };
  const timer = useRest(session, entry => submit({ kind: 'remove', entry, undo: true }));

  useLayoutEffect(() => {
    if (stored.sessionId) unsaved.set(stored.sessionId, new Map([...stored.inputs].filter(([, input]) => input.draft.id === undefined)));
    if (stored !== editor) { setEditor(editor); return; }
    if (!session || !pending) return;
    if (blocked) {
      if (!editor.waiting) setEditor({ ...editor, waiting: true });
      return;
    }

    // The port returns void. Only a matching confirmed change may consume the input.
    const settled = { ...editor, pending: undefined, waiting: false };
    const inputs = new Map(editor.inputs);
    if (pending.kind === 'remove') {
      const { entry, undo } = pending;
      if (!session.sets.some(set => set.id === entry.id)) {
        inputs.delete(slot(entry));
        const move = session.routine.moves.find(item => item.key === entry.key);
        if (undo && move) {
          const { draft } = nextDraft(session, move);
          const { reps, kg, reported } = entry;
          inputs.set(slot(draft), { draft: { key: draft.key, number: draft.number, reps, kg, ...(reported && { reported }) } });
          timer.skip();
          setEditor({ ...settled, focus: entry.key, editId: undefined, inputs });
        } else {
          setEditor({ ...settled, editId: editor.editId === entry.id ? undefined : editor.editId, inputs });
        }
        return;
      }
    } else {
      const { draft, known, back } = pending;
      const additions = session.sets.filter(set => set.key === draft.key && !known.has(set.id));
      const saved = draft.id === undefined
        ? additions.length === 1 && additions[0]
        : session.sets.find(set => set.id === draft.id && set.key === draft.key);
      if (saved && samePerformance(draft, saved) && (saved.number === draft.number ||
        (draft.id === undefined && data.account && saved.number > draft.number))) {
        inputs.delete(slot(draft));
        const next = { ...settled, inputs, editId: undefined };
        if (draft.id === undefined && !back) {
          const move = session.routine.moves.find(item => item.key === saved.key);
          const target = cursor(session, saved.key, editor.skipped);
          next.focus = target.move?.key;
          if (move && target.needsSet && !data.problem) timer.start(saved, move.restSeconds);
        }
        setEditor(next);
        return;
      }
      if (additions.length) { setEditor(settled); return; }
    }
    if (editor.waiting || data.problem) setEditor(settled);
  });

  if (!session || !session.routine.moves.length) return null;
  const { moves } = session.routine;
  const target = cursor(session, editor.focus, editor.skipped);
  const editing = session.sets.find(set => set.id === editor.editId) ?? null;
  const move = moves.find(item => item.key === editing?.key) ?? target.move;
  const next = nextDraft(session, move);
  const base = editing ?? next.draft;
  const key = slot(base);
  const input = editor.inputs.get(key);
  const draft = input?.draft ?? base;
  const unit = data.prefs.unit;
  const maxLoad = unit === 'lb' ? 500 / KG_PER_LB : 500;
  const load = input?.shown?.unit === unit ? input.shown.value : shownLoad(draft.kg ?? 0, unit);
  const ready = !blocked && !pending && !session.completedAt;
  const writable = ready && !timer.rest && (!!editing || target.needsSet);
  const canSave = writable && valid(move, draft);

  function change(patch: Partial<Draft>, shown?: Input['shown']) {
    if (!writable || live.current !== render) return;
    setEditor(current => {
      const inputs = new Map(current.inputs);
      const prior = inputs.get(key);
      inputs.set(key, { draft: { ...(prior?.draft ?? base), ...patch }, shown: shown ?? prior?.shown });
      return { ...current, inputs };
    });
  }

  const select = (focus: string | undefined, editId?: string, skipped = editor.skipped) => {
    if (!ready || live.current !== render) return;
    const inputs = new Map(editor.inputs);
    if (editing) inputs.delete(key);
    timer.skip();
    setEditor({ ...editor, inputs, skipped, focus, editId });
  };

  return {
    session, index: moves.indexOf(move), move, number: editing?.number ?? next.number, editing,
    previous: previous(data.history, move.id), cue: data.primary[move.id] ?? move.cues[0] ?? move.steps[0] ?? '',
    load, reps: draft.reps ?? 0, draft, canSave, needsSet: target.needsSet, rest: timer.rest,
    changeLoad(value) {
      if (move.kind !== 'weighted' || (value === load && draft.kg !== null)) return;
      if (!Number.isFinite(value) || value < 0 || value > maxLoad) { change({ kg: null }); return; }
      change({ kg: kgFromDisplay(value, unit) }, { value, unit });
    },
    changeReps(reps) { if (move.kind !== 'source-practice') change({ reps }); },
    changeReported(reported) {
      if (move.kind === 'source-reps' || move.kind === 'source-practice') change({ reported: reported ?? editing?.reported });
    },
    save() {
      if (canSave) submit({ kind: 'save', draft, known: new Set(session.sets.map(set => set.id)) });
    },
    choose(index) {
      if (!moves[index]) return;
      const skipped = new Set(editor.skipped);
      skipped.delete(moves[index].key);
      select(moves[index].key, undefined, skipped);
    },
    skipMove() {
      if (!editing && target.needsSet) select(move.key, undefined, new Set(editor.skipped).add(move.key));
    },
    edit(entry) { if (session.sets.some(set => matches(set, entry))) select(editor.focus, entry.id); },
    cancelEdit() { if (editing) select(editor.focus); },
    restore({ id, key, number, reps, kg, reported }) {
      if (!ready) return;
      const kept = session.sets.some(set => set.id === id);
      submit({ kind: 'save', back: true, known: new Set(session.sets.map(set => set.id)),
        draft: { key, number, reps, kg, ...(kept && { id }), ...(reported && { reported }) } });
    },
    remove(entry) {
      const saved = session.sets.find(set => matches(set, entry));
      if (ready && saved) submit({ kind: 'remove', entry: saved, undo: false });
    },
  };
}
