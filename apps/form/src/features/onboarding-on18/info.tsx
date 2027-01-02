// Short explanations behind the question marks, and the sheet about how the plan is made.
import { StyleSheet, View } from 'react-native';
import { FIGURE_CREDIT } from './figure/BodyStage';
import { RED_FLAGS, UNKNOWN, type Answers } from './model';
import type { SourceId } from './sources';
import { space } from './tokens';
import { Act, Sheet, T } from './ui';

export type InfoId = 'made' | 'goal' | 'figure' | 'experience' | 'about' | 'place' | 'week' | 'careful' | 'privacy' | 'terms' | 'urgent';
type Info = Readonly<{ title: string; text: readonly string[]; points?: readonly string[]; sources?: readonly (readonly [SourceId, string])[] }>;
const INFO: Record<InfoId, Info> = {
  made: { title: 'How the plan is made', text: ['form’s rules are built from published research: guidelines, pooled trials and long-running studies. Each rule keeps its source, and you can open it wherever it is used.', 'One example. A World Health Organization guideline asks for all major muscle groups on two days a week. So your plan spreads the whole body over the week.'], points: UNKNOWN, sources: [['strength', 'What strength training changes'], ['twoDays', 'Why at least two days'], ['effort', 'Why you stop before your limit']] },
  goal: { title: 'Why we ask', text: ['Everyone’s first plan covers the whole body. What you choose decides which movements come first and how we explain them.', 'You can change it later without starting over.'] },
  figure: { title: 'What the light means', text: ['Warm light marks the muscles that do most of the work. Pale light marks the ones that help.', 'It shows which muscles take part. It does not measure yours, and it does not compare one muscle with another.', FIGURE_CREDIT] },
  experience: { title: 'Why we ask', text: ['It sets how many sets you begin with, and whether you start with the simpler or the fuller version of a movement.', 'If you are between two answers, take the lighter one. Moving up is quick.'] },
  about: { title: 'Why we ask', text: ['Results differ between age groups in studies, so your age decides which ones we show. It does not make the plan harder or easier.', 'We do not ask for your name, sex, height or weight. Nothing in the first plan uses them.'] },
  place: { title: 'How equipment changes the plan', text: ['Each part of the plan has several versions. We pick one you can do with what you have, and you can swap any of them later.'] },
  week: { title: 'How the week shares the work', text: ['A and B are two workouts that take turns. A begins with the legs, B begins with the hips.', 'Between them they share out the whole body, so no single day has to do everything.'] },
  careful: { title: 'Why we ask', text: ['It lets us choose gentler versions and leave some movements out. You can skip it, and change it at any time.', 'It is used for your plan only. form does not diagnose or treat, and does not replace a clinician.'] },
  privacy: { title: 'What is saved', text: ['With your consent: your answers, your plan and the workouts you log.', 'What you go easy on is saved only if you tick it separately. Without it the plan still works, and you can mark areas again on this device.', 'You can change or delete all of it in Account.'] },
  terms: { title: 'Terms and Privacy Policy', text: ['In the app, both documents open from here before you agree to anything. They are not part of this preview, and nothing you type in it is sent.'] },
  urgent: { title: 'Get help now', text: ['Stop exercising and call 911 or go to an emergency department if you have any one of these:'], points: RED_FLAGS },
};
export function InfoSheet({ id, onClose, onSource }: { id: InfoId; answers: Answers; onClose: () => void; onSource: (id: SourceId) => void }) {
  const x = INFO[id];
  return (
    <Sheet title={x.title} onClose={onClose} testID={`on18-info-${id}`}>
      {x.text.map((t) => <T key={t} role="body">{t}</T>)}
      {id === 'made' ? <T role="heading">What form does not know</T> : null}
      {x.points ? <View style={i.points}>{x.points.map((t) => <T key={t} role="body">{t}</T>)}</View> : null}
      {id === 'urgent' ? <T role="body" tone="soft">form can’t assess symptoms. If you’re unsure, contact a clinician.</T> : null}
      {x.sources ? <View><T role="heading">Three to open</T>{x.sources.map(([source, label]) => <Act key={source} label={label} onPress={() => onSource(source)} />)}</View> : null}
      {id === 'made' ? <T role="small" tone="soft">Figure: {FIGURE_CREDIT}</T> : null}
    </Sheet>
  );
}
const i = StyleSheet.create({ points: { gap: space.m } });
