// Explanations on demand: what the drawing shows, why a question is asked, the sources, urgent care, and starting a session.
import { useState } from 'react';
import { View } from 'react-native';
import { areaWords, choicesOf, firstSession, hasWeights, needsCheck, sessionLine, studiesFor, weightText, type Answers } from './model';
import type { ScreenName } from './flow';
import type { Change } from './Shell';
import { NOT_KNOWN, SOURCES, type SourceId } from './sources';
import { st } from './tokens';
import { Button, Chip, Notice, Sheet, SourceDetail, SourceRow, Txt } from './ui';
import { FIGURE_CREDIT } from './body/moves';

export type DrawerId = 'path' | 'why-goal' | 'why-experience' | 'why-week' | 'why-place' | 'why-care' | 'why-age' | 'why-weight' | 'why-own' | 'sources' | 'urgent' | 'start' | 'credit' | `source-${SourceId}`;

const WHY: Partial<Record<DrawerId, { title: string; text: readonly string[] }>> = {
  'why-goal': { title: 'Why we ask what it is for', text: ['Your answer decides what every session opens with, what longer sessions add, and what we suggest you notice along the way.', 'In a year-long study of new exercisers, enjoyment was the strongest predictor of who was still training. A reason of your own is a good place to begin.'] },
  'why-experience': { title: 'Why we ask about experience', text: ['It sets how many of the first weeks are for learning, how many sets you start with and which movements you are offered.', 'There is no test. You can change this at any time.'] },
  'why-week': { title: 'Why days and minutes', text: ['The World Health Organization recommends strength work on at least two days a week. If one day is what you have, one day is still a plan.', 'form starts nobody on more than four days, so that there is room to recover. That limit is our own choice.'] },
  'why-place': { title: 'Why we ask what you have', text: ['Only movements you can do with what is there will appear in your plan. If you train in both places, your first session is set up for home. Bodyweight sessions grow by repetitions, and sessions with weights grow by weight.'] },
  'why-care': { title: 'Why we ask about your body', text: ['To choose gentler versions, and to know when a clinician should look first. This is not a diagnosis.', 'You can skip these questions. Your answers are used for this plan and nothing else, and you can change or remove them later.'] },
  'why-age': { title: 'Why we ask your age', text: ['It only decides which studies you see here. It does not change your plan, and you do not have to say.'] },
  'why-weight': { title: 'Why body weight', text: ['form takes a small share of it, rounds down to a weight that exists on a rack, and suggests that as your working weight. With dumbbells, the first set is lighter still.', 'This is our own starting rule, not a finding from a study. After each set you say how many more you had left, and the next one moves with you. If you skip it, everything starts at the lightest weight.'] },
  'why-own': { title: 'Where these weights come from', text: ['form starts from its own rule: a share of an adult body weight, with a little more for someone who trains. It is a guess, and yours is better.', 'With dumbbells, the first set is a little lighter. After each set you say how many more you had left, and the next one moves with you.'] },
};
const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;

export function Drawer({ id, onClose, answers, go }: { id: DrawerId | null; onClose: () => void; answers: Answers; change: Change; go: (s: ScreenName) => void }) {
  const [last, setLast] = useState<DrawerId | null>(id), [open, setOpen] = useState<SourceId | null>(null), [cleared, setCleared] = useState(false);
  if (id && id !== last) { setLast(id); setOpen(null); }
  const shown = id ?? last; if (!shown) return null;
  const at = { open: id !== null, onClose, testID: 'on12-sheet' };
  if (shown.startsWith('source-')) { const source = shown.slice(7) as SourceId; return <Sheet {...at} title={SOURCES[source].title}><SourceDetail id={source} withFinding /></Sheet>; }
  if (shown === 'path') {
    return (
      <Sheet {...at} title="What this drawing shows">
        <Txt><Txt strong>The marks </Txt>are your sessions, one each, week by week. Longer means more work in a session. Bolder means more weight.</Txt>
        <Txt><Txt strong>The lighter ground </Txt>under the first weeks is for learning. It grows and shrinks with your answers.</Txt>
        <Txt><Txt strong>The spread that opens above them </Txt>is how far apart people end up. When 585 adults followed the same 12-week program, strength gains ranged from 0% to 250%.</Txt>
        <Txt>That study measured the start and the end. The lines between are drawn, not measured, and none of them is a forecast for you.</Txt>
        <SourceDetail id="spread" />
      </Sheet>
    );
  }
  if (shown === 'credit') return <Sheet {...at} title="About the figure"><Txt>{FIGURE_CREDIT}</Txt></Sheet>;
  if (shown === 'sources') {
    const ids = [...new Set<SourceId>(['spread', ...choicesOf(answers).map((c) => c.source), ...studiesFor(answers.age), 'layoff', 'stand', 'safety'])];
    return (
      <Sheet {...at} title="Where this comes from">
        <Txt>Some rules in your plan come from published research, and you can open all of it here. The others are form’s own, and say so. None of these studies tested form, and none of them endorses it.</Txt>
        <View style={st.stack8}>{ids.map((s) => <SourceRow sheet key={s} id={s} open={open === s} onToggle={() => setOpen(open === s ? null : s)} />)}</View>
        <Txt role="strong">What form does not know</Txt>
        {NOT_KNOWN.map((line) => <Txt key={line} tone="soft">{line}</Txt>)}
      </Sheet>
    );
  }
  if (shown === 'urgent') {
    return (
      <Sheet {...at} title="Get help now">
        <Txt>Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>
        <View style={st.stack12}>{RED_FLAGS.map((flag) => <Txt key={flag} strong>{flag}</Txt>)}</View>
        <Txt role="small" tone="soft">form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
      </Sheet>
    );
  }
  if (shown === 'start') {
    const plan = firstSession(answers), check = needsCheck(answers);
    return (
      <Sheet {...at} title={`First session: ${answers.experience === 'regular' && hasWeights(answers) ? 'find your weights' : 'learn the movements'}`} footer={<>
        <Button testID="on12-start-confirm" label="Open the session" disabled={check && !cleared} onPress={() => { onClose(); go('workout'); }} />
        <Button quiet label="Not now" onPress={onClose} />
      </>}>
        <Txt tone="soft">{`${sessionLine(plan)} The clock waits until you start a set.`}</Txt>
        <View style={st.stack12}>
          {plan.moves.map((m) => <View key={m.id} style={st.between}><Txt strong style={st.fill}>{m.name}</Txt><Txt tone="soft">{`${m.sets.length} sets, ${weightText(answers, m.sets[m.sets.length - 1].kg, m.loaded)}`}</Txt></View>)}
        </View>
        {answers.areas.length > 0 && answers.worse === null ? <Txt role="small" tone="soft">{`You skipped a question about your ${areaWords(answers.areas)}. If it is new, severe or getting worse, see a clinician first.`}</Txt> : null}
        {check ? <Notice title="A clinician comes first"><Txt>You told us about something that should be checked before you train. Your plan is kept until then.</Txt><Chip testID="on12-cleared" title="I have been told I can start" on={cleared} onPress={() => setCleared(!cleared)} /></Notice> : answers.condition === 'skipped' || answers.condition === null ? <Txt role="small" tone="soft">You skipped the health question. If you have a heart, metabolic or kidney condition, or chest pain or faintness with effort, speak with a clinician first.</Txt> : null}
      </Sheet>
    );
  }
  const why = WHY[shown]; if (!why) return null;
  return <Sheet {...at} title={why.title}>{why.text.map((line) => <Txt key={line}>{line}</Txt>)}</Sheet>;
}
