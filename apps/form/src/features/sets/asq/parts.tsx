// Building blocks that carry meaning: the follow-up to a yes, what to say, what stays open, and what someone told them.
// Each version decides where they stand and what stands beside them.
import { useState, type ReactNode } from 'react';
import { AREA_CHECK, LIMITS, noteFor, OPEN_MEANWHILE, PARTS, SAID, SAY, signName, stopWords, topic, type Action, type LimitId, type Said, type State, type TopicId } from './state';
import { Bar, Box, Btn, Enter, I, Pick, Picks, Screen, Signs, T, TALKED, Tap, YES_NO } from './kit';
import type { ColorName } from './tokens';
import type { Warning } from '../../adaptive/safety';

type Act = (a: Action) => void;

/** The one thing worth knowing after a yes. A yes that waits for someone says so instead of asking more. */
export function Follow({ id, s, act, onNow, bg }: { id: TopicId; s: State; act: Act; onNow?: (w: Warning) => void; bg?: ColorName }) {
  const x = topic(id), a = s.answers[id];
  if (s.settled.includes(id) && s.seen) return <T k="small" c="soft">{`On ${s.seen.on.slice(4)} you were told to go ahead${s.seen.limits.length ? ', with limits' : ''}. Tap No if this is over, or Yes again if it’s back.`}</T>;
  if (x.waits === 'area') return (
    <Box g={12}>
      <T k="small" c="soft">Which part? Pick more than one if you need to.</T>
      <Box row wrap g={8}>{PARTS.map((p) => <Pick key={p.id} role="checkbox" label={p.name} on={s.parts.includes(p.id)} bg={bg} onPress={() => act({ type: 'part', value: p.id })} testID={`asq-part-${p.id}`} />)}</Box>
      {s.parts.length ? <Enter><Box g={12}><T k="small" c="soft">{AREA_CHECK.title}</T><Picks name={AREA_CHECK.title} of={YES_NO} at={s.partNew} bg={bg} onPick={(v) => act({ type: 'part-new', value: v })} testID="asq-new" /></Box></Enter> : null}
    </Box>
  );
  if (a === 'unsure') return <T k="small" c="soft">{SAY.unsure}</T>;
  if (x.waits === 'always') return (
    <Box g={8}>
      <T k="small" c="soft">{id === 'supervised' ? 'Form isn’t someone in the room. Ask the person who told you before you train on your own.' : 'Someone should look into this before you train.'}</T>
      {onNow && id !== 'supervised' ? <Btn kind="quiet" small label="It’s happening now" onPress={() => onNow(id === 'chest' ? 'chest_pain_or_pressure' : 'near_fainting_now')} testID="asq-happening" /> : null}
    </Box>
  );
  return <Box g={12}><T k="small" c="soft">Have you talked to someone about strength training with this?</T><Picks name="Talked to someone" of={TALKED} at={s.talked[id]} bg={bg} onPick={(v) => act({ type: 'talked', id, value: v })} testID="asq-talked" /></Box>;
}

/** Words for the phone or the appointment, built only from what they said. */
export function SayThis({ s, k = 'body', title = 'Say something like this', about }: { s: State; k?: 'body' | 'lead'; title?: string | null; /** The same facts in the version's own words. */ about?: readonly string[] }) {
  const n = { ...noteFor(s), ...(about?.length ? { about } : {}) };
  return (
    <Box g={12} testID="asq-say">
      {title ? <T k="smallStrong" c="soft">{title}</T> : null}
      <T k={k}>{`“${n.hello}${n.about.length ? ` ${n.about.join('. ')}.` : ''}”`}</T>
      <Box g={8}>{n.questions.map((q) => <Box key={q} row g={10}><T k={k} c="accent">?</T><T k={k} style={{ flex: 1 }}>{q}</T></Box>)}</Box>
    </Box>
  );
}

/** What stays open while they wait, opening in place. */
export function Meanwhile({ title = 'Open meanwhile', only }: { title?: string | null; only?: number }) {
  const [at, setAt] = useState<string | null>(null);
  return (
    <Box g={4} testID="asq-meanwhile">
      {title ? <T k="smallStrong" c="soft">{title}</T> : null}
      {OPEN_MEANWHILE.slice(0, only).map((x) => <Tap key={x.id} open={at === x.id} onPress={() => setAt(at === x.id ? null : x.id)} py={8}><Box row al="center" g={12}><Box f><T k="strong">{x.name}</T>{at === x.id ? <T k="small" c="soft">{x.line}</T> : null}</Box><I n={at === x.id ? 'chevron-up' : 'chevron-down'} c="soft" size={20} /></Box></Tap>)}
    </Box>
  );
}

/** What someone who can examine them said. Only this opens workouts again. */
export function SeenForm({ onSave, save = 'Save', bg = 'tint' }: { onSave: (said: Said, limits: readonly LimitId[]) => void; save?: string; bg?: ColorName }) {
  const [said, setSaid] = useState<Said | null>(null), [limits, setLimits] = useState<readonly LimitId[]>([]), x = SAID.find((o) => o.id === said);
  return (
    <Box g={12} testID="asq-seen">
      <Box g={8}>{SAID.map((o) => <Tap key={o.id} role="radio" on={said === o.id} onPress={() => setSaid(o.id)} testID={`asq-said-${o.id}`} row al="center" g={12} px={20} py={12} min={56} r={28} bg={said === o.id ? 'accent' : bg}><T k="strong" c={said === o.id ? 'onAccent' : 'ink'} style={{ flex: 1 }}>{o.name}</T>{said === o.id ? <I n="check" c="onAccent" size={20} /> : null}</Tap>)}</Box>
      {said === 'limits' ? <Enter><Box g={8}><T k="small" c="soft">Which limits?</T><LimitPicks at={limits} onChange={setLimits} bg={bg} /></Box></Enter> : null}
      {x ? <Enter key={x.id}><Box g={12}><T k="small" c="soft">{said === 'limits' && limits.length ? limits.map((id) => LIMITS.find((l) => l.id === id)!.effect).join(' ') : x.line}</T><Btn label={save} off={said === 'limits' && !limits.length} onPress={() => onSave(x.id, limits)} testID="asq-seen-save" /></Box></Enter> : null}
    </Box>
  );
}
export function LimitPicks({ at, onChange, bg }: { at: readonly LimitId[]; onChange: (x: readonly LimitId[]) => void; bg?: ColorName }) {
  return <Box row wrap g={8}>{LIMITS.map((l) => <Pick key={l.id} role="checkbox" label={l.name} on={at.includes(l.id)} bg={bg} onPress={() => onChange(at.includes(l.id) ? at.filter((x) => x !== l.id) : [...at, l.id])} testID={`asq-limit-${l.id}`} />)}</Box>;
}

/** The list of signs after someone stops. The workout is already held; only "nothing is wrong" goes back to it. */
export function SignsPage({ title = 'What do you notice?', lead, onPick, onBack, backLabel = 'Nothing’s wrong, go back' }: { title?: string; lead?: ReactNode; onPick: (w: Warning) => void; onBack: () => void; backLabel?: string }) {
  return <Screen name="signs" bg="stopWash" top={<Bar />} foot={<Btn kind="quiet" label={backLabel} onPress={onBack} testID="asq-signs-back" />}><Box g={8}><T k="title" header>{title}</T>{typeof lead === 'string' ? <T c="soft">{lead}</T> : lead ?? <T c="soft">The workout is on hold.</T>}</Box><Signs onPick={onPick} /></Screen>;
}
/** After a stop, in a few words. */
export const stoppedLine = (s: State): string => (s.reports.length ? `You stopped a workout: ${signName(s.reports[s.reports.length - 1]).toLowerCase()}.` : '');
export const stoppedWho = (s: State): string => (s.reports.length && stopWords(s).route !== 'clinical_review' ? 'Get care first.' : 'See someone first.');
