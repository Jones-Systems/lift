import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import type { Journey } from '../model';
import { aims, rationale } from '../sample/routine';
import { reasonFor } from './reasons';
import { Icon } from './Icon';
import { Action, Copy, Link, Screen, useColors, Well } from './ui';
import { s } from './tokens';

export const reading = [
  {
    title: 'Strength can grow with you',
    insight: 'You can build strength and muscle well into older adulthood.',
    context: 'In a small study, healthy people aged 65 to 75 and over 85 built leg strength and muscle with 12 weeks of supervised training. Your progress depends on your starting point, the work you do and your recovery.',
    sources: [
      ['ACSM · Resistance training overview', 'https://pubmed.ncbi.nlm.nih.gov/41843416/'],
      ['Marzuca-Nassr et al. · Older adults', 'https://doi.org/10.1123/ijsnem.2023-0087'],
    ],
  },
  {
    title: 'Short sessions still count',
    insight: 'A few minutes of brisk walking can count toward your weekly aerobic activity.',
    context: 'For adults, the CDC describes 150 minutes of moderate aerobic activity a week and muscle strengthening on two or more days as separate goals. You can build toward them gradually.',
    sources: [['CDC · Adding activity to your week', 'https://www.cdc.gov/physical-activity-basics/adding-adults/index.html']],
  },
  {
    title: 'What matters across a week',
    insight: 'A short block can be a practical way to fit in some of your strength work.',
    context: 'Studies comparing split and full-body routines found similar strength and muscle gains when the amount of training was matched. Which muscles you work, how many sets you do and how hard you work all matter. Equal minutes alone don’t guarantee equal results.',
    sources: [['Ramos-Campo et al. · Split routines', 'https://pubmed.ncbi.nlm.nih.gov/38595233/']],
  },
  {
    title: 'Returning after an injury',
    insight: 'Use the movements, pace and limits agreed with your care team.',
    context: 'Rehabilitation is individual. A calendar can help you remember approved activities. A general workout cannot determine when an injury is ready for more load. If you’re unsure, pause and check with your clinician.',
    sources: [['NICE · Rehabilitation after injury', 'https://www.nice.org.uk/guidance/ng211/chapter/Recommendations']],
  },
  {
    title: 'Learn the movement first',
    insight: 'Watch the demonstration, choose one cue and use a comfortable range.',
    context: 'The model shows an example. Your build and your equipment may change how it looks. Stop if a movement hurts. Ask a qualified professional for help if you’re unsure about technique.',
    sources: [['Mayo Clinic · Strength training videos', 'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/strength-training/art-20046031']],
  },
] as const;

export function Evidence({ j }: { j: Journey }) {
  const p = useColors();
  const [blocks, setBlocks] = useState(5);
  const linking = j.route.origin === 'setup' && !!j.data.sample;
  const reason = reasonFor(j.setup);
  const [expanded, setExpanded] = useState<number | null>(linking ? reason.article : null);
  const aim = j.data.sample ? j.setup.aim : null;
  return <Screen title="A week that fits" onBack={j.back} kicker="Why it works"
    footer={<Action label="Got it" onPress={j.back} />}>
    <View style={s.close}>
      {aim && <Copy variant="heading">{linking ? reason.title : aims[aim]}</Copy>}
      {linking && <Copy>{reason.line}</Copy>}
      <Copy>{aim ? rationale[aim] : 'Choose a little time you can reliably make room for. You can adjust as you go.'}</Copy>
    </View>
    <Well tint style={s.section}>
      <Copy variant="note">Try a week of five-minute blocks</Copy>
      <View style={s.days}>
        {[1, 2, 3, 4, 5].map(n => <Pressable key={n} accessibilityRole="button" accessibilityLabel={n + (n === 1 ? ' block' : ' blocks')}
          accessibilityState={{ selected: blocks === n }} onPress={() => setBlocks(n)}
          style={({ pressed }) => [s.journalDay, s.center, { backgroundColor: n <= blocks ? p.action : p.paper }, pressed && s.pressed]}>
          <Copy color={n <= blocks ? p.white : p.muted} variant="digit">5</Copy>
          <Copy color={n <= blocks ? p.white : p.muted} variant="micro">min</Copy>
        </Pressable>)}
      </View>
      <Copy variant="title" live>{blocks * 5} minutes in all</Copy>
      <Copy>Try a block before breakfast or between calls. Each one adds time to your week.</Copy>
      <Copy variant="note" muted>Benefits depend on the exercises, amount of work and effort. These blocks are an example.</Copy>
      {linking && j.setup.minutes !== 5 && <Action tint label="Try 5 min on my selected days"
        onPress={() => { j.setSetup({ minutes: 5 }); j.back(); }} />}
    </Well>
    <View>
      {reading.map((article, i) => <View key={article.title}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: expanded === i }}
          onPress={() => setExpanded(expanded === i ? null : i)}
          style={({ pressed }) => [s.list, { borderBottomColor: p.rule }, pressed && s.pressed]}>
          <View style={[s.fill, s.close]}>
            <Copy variant="action">{article.title}</Copy>
            <Copy muted>{article.insight}</Copy>
          </View>
          <Icon name={expanded === i ? 'minus' : 'plus'} color={p.action} />
        </Pressable>
        {expanded === i && <View style={s.read}>
          <Copy>{article.context}</Copy>
          {article.sources.map(([title, url]) => <Link key={url} label={title} icon="link"
            onPress={() => void Linking.openURL(url).catch(() => j.notify('The source couldn’t open. Check your connection.'))} />)}
        </View>}
      </View>)}
    </View>
    <Copy variant="note" muted>Form provides general fitness education. If you’re following a treatment plan, follow your care team’s guidance.</Copy>
  </Screen>;
}
