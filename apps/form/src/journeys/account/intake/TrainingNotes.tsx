import { useState, type ReactNode } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import type { Plan } from '../../../api/domain';
import { movementWord } from '../../../features/shared/copy';
import type { Direction } from '../../port';
import { intake } from './controls';
import { sheets } from './tokens';

const reading = {
  strength: {
    title: 'Strength across adulthood',
    intro: 'Think of carrying groceries or getting up from a low chair. These everyday movements use strength and balance.',
    detail: 'People can build strength and muscle well into older adulthood. In a small study, even adults over 85 gained leg strength and muscle during 12 weeks of supervised training. Your progress will be your own.',
    links: [{ label: 'American College of Sports Medicine · 2026 review', url: 'https://pubmed.ncbi.nlm.nih.gov/41843416/' },
      { label: 'Marzuca-Nassr and colleagues · Older adults', url: 'https://doi.org/10.1123/ijsnem.2023-0087' }],
  },
  week: {
    title: 'Short blocks can fit',
    intro: 'Five minutes on five different days gives you 25 minutes for movement. Choose times you can come back to.',
    detail: 'The CDC recommends working all major muscle groups on at least two days a week, alongside aerobic activity. In studies of healthy adults, training the whole body or splitting muscle groups across days gave similar strength gains when the total work was matched. Minutes alone don’t tell you how much strength work you’ve done.',
    links: [
      { label: 'CDC · Weekly activity for adults', url: 'https://www.cdc.gov/physical-activity-basics/adding-adults/index.html' },
      { label: 'Ramos-Campo and colleagues · 2024 review', url: 'https://pubmed.ncbi.nlm.nih.gov/38595233/' },
    ],
  },
};

export function TrainingNote({ variant, topic }: { variant: Direction; topic: keyof typeof reading }) {
  const { PlainAction } = intake[variant];
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);
  const note = reading[topic], s = sheets[variant];
  return (
    <View style={s.note}>
      <Text style={s.label}>{note.title}</Text>
      <Text style={s.meta}>{note.intro}</Text>
      <PlainAction label={expanded ? 'Hide research' : 'What does the research say?'} expanded={expanded}
        captureId="a-sources" onPress={() => setExpanded(!expanded)} />
      {expanded && <>
        <Text style={s.body}>{note.detail}</Text>
        {note.links.map(link => (
          <Pressable key={link.url} accessibilityRole="link" accessibilityLabel={link.label}
            onPress={() => { setFailed(false); void Linking.openURL(link.url).catch(() => setFailed(true)); }}
            style={({ pressed }) => [s.link, pressed && s.feedback]}>
            <Text style={[s.step, s.center]}>{link.label}</Text>
          </Pressable>
        ))}
        {failed && <Text accessibilityLiveRegion="polite" style={[s.meta, s.error]}>Couldn’t open this source. Check your browser and try again.</Text>}
      </>}
    </View>
  );
}

export function SetupSaved({ variant, name, plan, notice }: {
  variant: Direction; name: string; plan: Plan | null; notice: ReactNode;
}) {
  const { Nav, Gutter, Title } = intake[variant];
  const s = sheets[variant];
  return (
    <>
      <Nav />
      <Gutter style={s.block}>
        <Title text={name && !notice ? `You’re set up, ${name}.` : 'You’re set up.'} testID="a-ready-title" />
        <Text testID="a-ready-saved" style={s.body}>Your answers are saved to your account.</Text>
        {notice}
        {plan && <View style={s.panel} testID="a-ready-plan">
          <Text style={s.subhead}>{plan.name}</Text>
          <Text style={s.meta}>{`${plan.minutes} minutes · ${movementWord(plan.items.length)}`}</Text>
        </View>}
      </Gutter>
    </>
  );
}
