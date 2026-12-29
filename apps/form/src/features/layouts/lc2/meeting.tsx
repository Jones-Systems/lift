// Meeting people one at a time: who comes next, setting someone aside, and writing the first hello.
import { useState } from 'react';
import { people, person, type Person, type PersonId } from './data';
import { Ready } from './shared';
import { Box, Button, Field, useStoreNow, W } from './ui';

export function useMeeting(first: PersonId = 'ruth') {
  const s = useStoreNow(), [at, setAt] = useState<PersonId>(first);
  const waiting = people.filter((p) => !s.passed.includes(p.id) && !s.said[p.id] && !s.quiet.includes(p.id));
  const now: Person | null = waiting.find((p) => p.id === at) ?? waiting[0] ?? null, seen = people.length - waiting.length;
  return {
    now, seen, total: people.length, left: waiting.length,
    pass: (where: string) => { if (now) s.set({ passed: [...s.passed, now.id] }, { where, text: `${now.name} is set aside.` }); },
    hello: (id: PersonId, text: string, where: string) => { setAt(id); s.set({ said: { ...s.said, [id]: text } }, { where, text: `Your hello is with ${person(id).name}.` }); },
    again: () => s.set({ passed: [] }),
  };
}
/** Two ready openings and room for your own words. `Send` waits until there is something to send. */
export function HelloForm({ who, onSend }: { who: PersonId; onSend: (text: string) => void }) {
  const p = person(who), [text, setText] = useState('');
  return <Box gap={14}><Ready id="opener" lines={p.openers} value={text} onPick={setText} />
    <Field id="hello-text" value={text} onChange={setText} hint="Or write it in your own words" high={96} />
    <W k="small" soft>{p.name} sees your first name, your age and this message. Nothing else.</W><Button id="send-hello" text={`Send to ${p.name}`} off={!text.trim()} onPress={() => onSend(text.trim())} /></Box>;
}
