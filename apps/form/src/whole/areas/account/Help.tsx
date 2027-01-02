// Help: the quickest answer first, then a person to write to. Getting medical help is always one tap away.
import { useForm } from '../../core/store';
import { Page, Row, Rows, Section, Stack, Txt } from '../../kit';
import { bodyCredit, figureCredit } from '../../person';
import { ReportRow, useReport } from '../../report/in-place/start';
import { Questions } from './parts';

export function Help() {
  const { s, go, coach } = useForm(), report = useReport();
  return <Page testID="help" title="Help">
    <Rows><Row icon="shield-check" tone="stop" testID="help-medical" title="Pain, faint or short of breath" sub="When to stop and get medical help" onPress={() => go('get-help')} /></Rows>
    <Section title="Common questions"><Questions list={[
      { id: 'heavy', q: 'How heavy should I go?', a: 'Pick a weight you could lift two or three more times when the set ends.', action: 'Read more', onAction: () => go('article', { id: 'start' }) },
      { id: 'move', q: 'Can I move a workout to another day?', a: 'Yes. Open it in Plan and choose another day. Undo puts it back.', action: 'Open Plan', onAction: () => go('plan') },
      { id: 'cues', q: 'Can I change the cues?', a: 'Yes. Open a movement and edit its cues. Your words show in every workout after that.', action: 'Movements', onAction: () => go('library') },
      { id: 'net', q: 'Does it work without internet?', a: 'Yes. You can do and log a whole workout. It goes to your account when you’re back online.' },
      { id: 'pay', q: 'What is free, and what is not?', a: 'Your plan, logging and past workouts are free. Plus adds to them.', action: 'Membership', onAction: () => go('membership') },
    ]} /></Section>
    <Section title="Still need a hand?"><Rows>
      <Row icon="message-circle" testID="help-coach" title="Ask Coach" sub={s.live ? 'About this workout, or anything else' : 'About your plan or a movement'} onPress={() => coach(true)} />
      <Row icon="bug" testID="help-trouble" title="Something isn’t working" sub="And whether your workouts are safe" onPress={() => go('trouble')} />
      <Row icon="mail" testID="help-tell" title="Write to us" sub="A problem, a question or an idea" onPress={() => go('tell-us', { about: 'confusing' })} />
      {report ? <ReportRow from="elsewhere" sub="Go to the page and point at it" /> : null}
    </Rows></Section>
    <Section title="About Form"><Stack gap="s8"><Txt role="meta" tone="soft">Form 1.0, sample version</Txt><Txt role="meta" tone="soft">{bodyCredit}</Txt><Txt role="meta" tone="soft">{figureCredit}</Txt></Stack></Section>
  </Page>;
}
