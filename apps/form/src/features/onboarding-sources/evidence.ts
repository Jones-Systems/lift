// The published work this design points at. Each entry is one plain sentence, one picture of the finding, who took
// part, what the study cannot tell anyone, and the choice it leads to in a plan. Nothing here is a result of Form,
// no guideline named here endorses Form, and the kind of study is named without grading it.

export type Kind = 'reviews' | 'pooled' | 'trial' | 'cohort' | 'records' | 'survey' | 'guideline' | 'consensus' | 'group';
/** What each kind of study is, in one sentence. */
export const KINDS: Record<Kind, { name: string; /** On the small links that open it. */ link: string; plain: string }> = {
  reviews: { name: 'Overview of reviews', link: 'Overview', plain: 'Researchers gathered published reviews, each of which had already drawn many studies together.' },
  pooled: { name: 'Pooled studies', link: 'Pooled studies', plain: 'Researchers combined the results of separate studies to find a typical result. It is called a meta-analysis.' },
  trial: { name: 'Controlled trial', link: 'Trial', plain: 'Researchers set the training, then compared groups of people before and after.' },
  cohort: { name: 'Follow-up study', link: 'Follow-up study', plain: 'Researchers followed people over time without choosing what they did. It can show a link, not a cause.' },
  records: { name: 'Training records', link: 'Gym records', plain: 'Researchers looked back through gym records. Nobody was compared with people who did not train.' },
  survey: { name: 'National survey', link: 'Survey', plain: 'People answered questions about their own activity, and the answers were scaled to the whole country.' },
  guideline: { name: 'Guideline', link: 'Guideline', plain: 'A panel read the research and wrote down what it recommends.' },
  consensus: { name: 'Expert consensus', link: 'Guidance', plain: 'A panel of sports-medicine specialists agreed on guidance after reviewing the research.' },
  group: { name: 'Training study', link: 'Training study', plain: 'Everyone followed the same program, and researchers measured how much each person changed.' },
};

export type Chart =
  | { type: 'field'; count: number; noun: string; people?: boolean; /** Drawn as the stack from the first screen. */ edges?: boolean }
  | { type: 'range'; from: number; to: number; max: number; unit: string; base?: string; caption: string; ticks: readonly number[]; about?: { at: number; label: string } }
  | { type: 'share'; items: readonly { label: string; value: number; display: string }[]; of: string }
  | { type: 'level'; a: string; b: string; result: string; weeks?: number }
  | { type: 'week'; days: readonly number[]; caption: string }
  | { type: 'break'; caption: string }
  | { type: 'reps'; total: number; spare: number; caption: string }
  | { type: 'panel'; items: readonly { name: string; says: string }[] }
  | { type: 'checks'; items: readonly string[]; result: string };

export type SourceId = 'currier' | 'peterson' | 'marzuca' | 'who' | 'elgaddal' | 'momma' | 'gjestvang' | 'habit' | 'arem' | 'snacks' | 'halonen'
  | 'steele' | 'refalo' | 'hubal' | 'alizadeh' | 'arthritis' | 'dunlop' | 'niemeijer' | 'riebe';
export type Topic = 'Getting stronger' | 'How much, how often' | 'Moving well' | 'Starting safely' | 'Staying with it';
export type Citation = Readonly<{ text: string; url: string; link: string }>;
export type Source = Readonly<{
  id: SourceId; topic: Topic; kind: Kind; /** Shown on the small links: author and year. */ tag: string; /** Short name in the list. */ name: string; /** Replaces the usual link text where it would run long. */ link?: string;
  finding: string; who: string; limit: string; choice: string; chart: Chart; /** The one thing to see at a glance, where only the edge of the study shows. */ glance?: readonly [string, string]; cites: readonly Citation[];
}>;

const doi = (text: string, id: string): Citation => ({ text, url: `https://doi.org/${id}`, link: `doi.org/${id}` });

export const SOURCES: readonly Source[] = [
  {
    id: 'currier', topic: 'Getting stronger', kind: 'reviews', tag: 'Currier 2026', name: 'What strength training changes',
    finding: 'In healthy adults, across 137 systematic reviews, resistance training improved strength, muscle size, power, balance and walking speed.',
    who: 'More than 30,000 people.',
    limit: 'It covers healthy adults, so it says less about people living with a condition.',
    choice: 'Your plan is built around strength work.',
    glance: ['137 reviews', 'more than 30,000 healthy adults'],
    chart: { type: 'field', count: 137, noun: 'systematic reviews', edges: true },
    cites: [doi('Currier BS et al. 2026. Medicine & Science in Sports & Exercise.', '10.1249/MSS.0000000000003897')],
  },
  {
    id: 'peterson', topic: 'Getting stronger', kind: 'pooled', tag: 'Peterson 2010', name: 'Strength after 50',
    finding: 'In 47 pooled studies, most of them supervised, adults aged 50 and over got 24 to 33% stronger with resistance training.',
    who: 'Adults aged 50 and over.',
    limit: 'Training on your own may turn out differently. This is not a result from Form.',
    choice: 'The plan asks for a little more over time instead of repeating the same easy workout.',
    glance: ['24–33%', 'stronger, at 50 and over'],
    chart: { type: 'range', from: 24, to: 33, max: 50, unit: '%', caption: 'Typical gain in strength', ticks: [0, 25, 50] },
    cites: [doi('Peterson MD et al. 2010. Ageing Research Reviews.', '10.1016/j.arr.2010.03.004')],
  },
  {
    id: 'marzuca', topic: 'Getting stronger', kind: 'group', tag: 'Marzuca-Nassr 2023', name: 'Gains after 85',
    finding: 'Over 12 supervised weeks, people past 85 and people aged 65 to 75 all gained muscle and strength.',
    who: 'Two groups: adults aged 65 to 75, and adults over 85.',
    limit: 'Every session was supervised, and nobody was compared with people who did not train.',
    choice: 'Your age does not limit your plan. Your last workout decides the next one.',
    glance: ['Past 85', 'people still gained muscle'],
    chart: { type: 'level', a: 'Aged 65 to 75', b: 'Over 85', result: 'Both groups gained muscle and strength', weeks: 12 },
    cites: [doi('Marzuca-Nassr GN et al. 2023. International Journal of Sport Nutrition and Exercise Metabolism.', '10.1123/ijsnem.2023-0087')],
  },
  {
    id: 'who', topic: 'How much, how often', kind: 'guideline', tag: 'WHO 2020', name: 'Two days a week',
    finding: 'The World Health Organization recommends strengthening all major muscle groups on at least two days a week.',
    who: 'Written for adults everywhere.',
    limit: 'It is a recommendation for everyone, not a prescription for you. It does not endorse Form.',
    choice: 'Two days is where the plan begins, and every workout covers legs, hips, chest and back.',
    chart: { type: 'week', days: [0, 3], caption: 'At least two days, all major muscle groups' },
    cites: [doi('Bull FC et al. 2020. British Journal of Sports Medicine.', '10.1136/bjsports-2020-102955')],
  },
  {
    id: 'elgaddal', topic: 'How much, how often', kind: 'survey', tag: 'CDC 2022', name: 'Where most people are',
    finding: 'About one in four US adults meets both the aerobic and the strength guidelines.',
    who: 'US adults, surveyed in 2020. At ages 50 to 64 it was 17.6% of women and 21.6% of men.',
    limit: 'People reported their own activity.',
    choice: 'The plan assumes you are starting from ordinary life, because most people are.',
    glance: ['1 in 4', 'US adults meets both guidelines'],
    chart: { type: 'share', items: [{ label: 'Meet both guidelines', value: 25, display: 'About 1 in 4' }], of: 'US adults' },
    cites: [{ text: 'Elgaddal N et al. 2022. NCHS Data Brief 443.', url: 'https://www.cdc.gov/nchs/products/databriefs/db443.htm', link: 'cdc.gov, Data Brief 443' }],
  },
  {
    id: 'momma', topic: 'How much, how often', kind: 'cohort', tag: 'Momma 2022', name: 'Minutes that add up',
    finding: 'About 30 to 60 minutes of strengthening a week was linked to a 10 to 20% lower risk of early death.',
    who: '16 follow-up studies, combined.',
    limit: 'This is a link. People who train may differ in other ways, so it cannot show that the training was the cause.',
    choice: 'We show your weekly minutes beside that range, so you can see that a modest week counts.',
    chart: { type: 'range', from: 30, to: 60, max: 120, unit: ' min', caption: 'Strengthening a week in the studied range', ticks: [0, 30, 60, 90, 120] },
    cites: [doi('Momma H et al. 2022. British Journal of Sports Medicine.', '10.1136/bjsports-2021-105061')],
  },
  {
    id: 'steele', topic: 'How much, how often', kind: 'records', tag: 'Steele 2023', name: 'One session a week',
    finding: 'In gym records, people who did six single-set exercises once a week got roughly 30 to 50% stronger in their first year.',
    who: '14,690 adults, 48 years old on average.',
    limit: 'These are gym records with no comparison group. They are not a promise, and not a result from Form.',
    choice: 'You begin with two sets of each movement. There is no need to start with more.',
    glance: ['30–50%', 'stronger after a first year, in gym records'],
    chart: { type: 'range', from: 30, to: 50, max: 60, unit: '%', caption: 'Gain in strength over the first year', ticks: [0, 20, 40, 60] },
    cites: [doi('Steele J et al. 2023. Research Quarterly for Exercise and Sport.', '10.1080/02701367.2022.2070592')],
  },
  {
    id: 'arem', topic: 'How much, how often', kind: 'cohort', tag: 'Arem 2015', name: 'Something beats nothing',
    finding: 'Doing some activity, even below guideline amounts, was linked to a 20% lower risk of death than doing none.',
    who: '661,137 adults, from several long follow-up studies.',
    limit: 'This is a link, not proof of cause.',
    choice: 'If one day is what you have, the plan is written for one day.',
    chart: { type: 'share', items: [{ label: 'No activity', value: 100, display: 'Starting point' }, { label: 'Some activity', value: 80, display: '20% lower' }], of: 'the risk in people who did no activity' },
    cites: [doi('Arem H et al. 2015. JAMA Internal Medicine.', '10.1001/jamainternmed.2015.0533')],
  },
  {
    id: 'snacks', topic: 'How much, how often', kind: 'pooled', tag: 'Rodríguez 2026', name: 'Five minutes at a time',
    finding: 'Exercise “snacks” of five minutes or less improved fitness in inactive adults, who completed 91% of them.',
    who: '414 people in 11 trials.',
    limit: 'They did not make legs stronger, so they sit beside your strength days and do not take their place.',
    choice: 'You can add optional five-minute walks or stairs on your other days.',
    chart: { type: 'share', items: [{ label: 'Short sessions completed', value: 91, display: '91%' }], of: 'sessions planned' },
    cites: [doi('Rodríguez MÁ et al. 2026. British Journal of Sports Medicine.', '10.1136/bjsports-2025-110027')],
  },
  {
    id: 'refalo', topic: 'How much, how often', kind: 'trial', tag: 'Refalo 2024', name: 'Stopping a little short',
    finding: 'In 18 trained adults, stopping one or two reps short of the limit grew thigh muscle about as much as going all the way.',
    who: '18 trained adults, over eight weeks.',
    limit: 'It was small, and everyone already trained. It does not mean hard sets are wrong.',
    choice: 'We ask you to finish each set feeling you could do one or two more.',
    glance: ['18 people', 'stopped a little short, and gained about as much thigh muscle'],
    chart: { type: 'reps', total: 10, spare: 2, caption: 'Stop with one or two still in you' },
    cites: [doi('Refalo MC et al. 2024. Journal of Sports Sciences.', '10.1080/02640414.2024.2321021')],
  },
  {
    id: 'alizadeh', topic: 'Moving well', kind: 'pooled', tag: 'Alizadeh 2023', name: 'Strength and flexibility',
    finding: 'Across 55 studies, resistance training improved range of motion about as much as stretching did.',
    who: 'People in 55 separate studies.',
    limit: 'It held for weeks of loaded training through a full range. Lifting is not a replacement for stretching you enjoy.',
    choice: 'We ask for the fullest range that feels comfortable before we ask for more weight.',
    chart: { type: 'level', a: 'Resistance training', b: 'Stretching', result: 'Range of motion improved about as much' },
    cites: [doi('Alizadeh S et al. 2023. Sports Medicine.', '10.1007/s40279-022-01804-x'), doi('Afonso J et al. 2021. Healthcare.', '10.3390/healthcare9040427')],
  },
  {
    id: 'dunlop', topic: 'Moving well', kind: 'cohort', tag: 'Dunlop 2019', name: 'Keeping your mobility',
    finding: 'About an hour of moderate activity a week was linked to keeping mobility over four years.',
    who: 'Adults with symptoms in the joints of their legs.',
    limit: 'This is a link, and everyone in it had joint symptoms in their legs.',
    choice: 'On your other days, your plan suggests a walk.',
    chart: { type: 'share', items: [{ label: 'Active about an hour a week', value: 3, display: '3% lost mobility' }, { label: 'Less active', value: 24, display: '24% lost mobility' }], of: 'people in each group' },
    cites: [doi('Dunlop DD et al. 2019. American Journal of Preventive Medicine.', '10.1016/j.amepre.2018.12.017')],
  },
  {
    id: 'arthritis', topic: 'Moving well', kind: 'guideline', tag: 'Three guidelines', link: 'Three guidelines', name: 'Knees and hips with osteoarthritis',
    finding: 'Major guidelines name exercise and education as core care for knee and hip osteoarthritis.',
    who: 'Written for people with knee or hip osteoarthritis.',
    limit: 'They recommend exercise in general. None of them endorses Form.',
    choice: 'When you tell us a knee or hip needs care, we change the movement and keep you moving.',
    glance: ['3 guidelines', 'name exercise for knee and hip osteoarthritis'],
    chart: { type: 'panel', items: [
      { name: 'OARSI, 2019', says: 'Exercise and education are core care' },
      { name: 'American College of Rheumatology, 2020', says: 'Exercise and education are core care' },
      { name: 'NICE, 2022', says: 'Exercise and education are core care' },
    ] },
    cites: [
      doi('Bannuru RR et al. 2019. Osteoarthritis and Cartilage.', '10.1016/j.joca.2019.06.011'),
      doi('Kolasinski SL et al. 2020. Arthritis Care & Research.', '10.1002/acr.24131'),
      { text: 'NICE. 2022. Guideline NG226.', url: 'https://www.nice.org.uk/guidance/ng226', link: 'nice.org.uk/guidance/ng226' },
    ],
  },
  {
    id: 'riebe', topic: 'Starting safely', kind: 'consensus', tag: 'ACSM 2015', name: 'Who should check first',
    finding: 'People without symptoms or known heart, metabolic or kidney disease can usually start gently without seeing a doctor first.',
    who: 'Sports-medicine guidance for adults who want to begin exercising.',
    limit: 'About half of adults over 40 would still be advised to check first. Form cannot assess you.',
    choice: 'Two safety questions come before your first workout, and your answer can hold it back.',
    glance: ['Before you start', 'who should speak to a doctor first'],
    chart: { type: 'checks', items: ['Do you have symptoms with effort?', 'Do you have a known heart, metabolic or kidney disease?', 'Will you start gently?'], result: 'No to the first two and yes to the third: most people can begin.' },
    cites: [doi('Riebe D et al. 2015. Medicine & Science in Sports & Exercise.', '10.1249/MSS.0000000000000664'), doi('Whitfield GP et al. 2017. Medicine & Science in Sports & Exercise.', '10.1249/MSS.0000000000001331')],
  },
  {
    id: 'niemeijer', topic: 'Starting safely', kind: 'pooled', tag: 'Niemeijer 2020', name: 'What can go wrong',
    finding: 'Across 378 trials, exercise programs did not raise the risk of serious harm. Minor complaints were somewhat more common.',
    who: '378 trials of exercise programs.',
    limit: 'Most programs were supervised, and exercise is never free of risk.',
    choice: 'The first workouts are deliberately light, and we say plainly when to stop.',
    chart: { type: 'field', count: 378, noun: 'trials' },
    cites: [doi('Niemeijer A et al. 2020. British Journal of Sports Medicine.', '10.1136/bjsports-2018-100461')],
  },
  {
    id: 'hubal', topic: 'Staying with it', kind: 'group', tag: 'Hubal 2005', name: 'How much people differ',
    finding: 'When 585 adults followed the same 12-week program, strength gains ranged from 0 to 250%.',
    who: '585 adults on one identical program.',
    limit: 'It shows how widely people vary. It cannot tell you where you will land.',
    choice: 'The plan follows your own log, and never compares you with a timetable.',
    chart: { type: 'range', from: 0, to: 250, max: 300, unit: '%', caption: 'Gain in strength, same program', ticks: [0, 100, 200, 300] },
    cites: [{ text: 'Hubal MJ et al. 2005. Medicine & Science in Sports & Exercise.', url: 'https://pubmed.ncbi.nlm.nih.gov/15947721/', link: 'PubMed 15947721' }],
  },
  {
    id: 'habit', topic: 'Staying with it', kind: 'cohort', tag: 'Lally 2010, Singh 2024', link: 'Habit studies, 2010 and 2024', name: 'How long a habit takes',
    finding: 'New habits typically took about two months to settle, anywhere from 18 to 254 days.',
    who: 'One small follow-up study, and 20 studies combined.',
    limit: 'There is no fixed timeline. Missing one day did not set people back.',
    choice: 'There are no streaks to lose. A missed day simply moves to the next one that suits you.',
    chart: { type: 'range', from: 18, to: 254, max: 270, unit: ' days', caption: 'Time for a new habit to settle', ticks: [0, 90, 180, 270], about: { at: 60, label: 'About two months' } },
    cites: [doi('Lally P et al. 2010. European Journal of Social Psychology.', '10.1002/ejsp.674'), doi('Singh B et al. 2024. Healthcare.', '10.3390/healthcare12232488')],
  },
  {
    id: 'halonen', topic: 'Staying with it', kind: 'trial', tag: 'Halonen 2024', name: 'After a break',
    finding: 'After a 10-week break, people regained strength quickly and finished level with those who never stopped.',
    who: '55 adults, about 32 years old. In a separate study, older men regained their peak strength in under eight weeks.',
    limit: 'The breaks lasted weeks to months, not years.',
    choice: 'After time away, the plan starts you a little lighter and picks up from there.',
    glance: ['10 weeks off', 'and strength came back quickly'],
    chart: { type: 'break', caption: 'Both groups finished level' },
    cites: [doi('Halonen EJ et al. 2024. Scandinavian Journal of Medicine & Science in Sports.', '10.1111/sms.14739'), doi('Blocquiaux S et al. 2020. Experimental Gerontology.', '10.1016/j.exger.2020.110860')],
  },
  {
    id: 'gjestvang', topic: 'Staying with it', kind: 'cohort', tag: 'Gjestvang 2021', name: 'Why people stay',
    finding: 'Over a year, enjoyment was the strongest predictor of who was still training.',
    who: '250 people who had just joined a gym.',
    limit: 'It followed new gym members, so people training at home may differ.',
    choice: 'You can swap most movements you dislike, and leave any of them out.',
    chart: { type: 'field', count: 250, noun: 'new gym members', people: true },
    cites: [doi('Gjestvang C et al. 2021. Frontiers in Psychology.', '10.3389/fpsyg.2021.638928')],
  },
];

export const TOPICS: readonly Topic[] = ['Getting stronger', 'How much, how often', 'Moving well', 'Starting safely', 'Staying with it'];
const BY_ID = new Map(SOURCES.map((source) => [source.id, source]));
export function sourceOf(id: SourceId): Source {
  const source = BY_ID.get(id);
  if (!source) throw new Error(`Unknown source ${id}`);
  return source;
}
/** "Trial, Halonen 2024": what it is, then who and when. */
export const linkText = (source: Source): string => (source.link ?? `${KINDS[source.kind].link}, ${source.tag}`);
export const isSourceId = (value: string): value is SourceId => BY_ID.has(value as SourceId);

/** Said out loud in the flow, so nobody has to go looking for it. */
export const LIMITS: readonly string[] = [
  'Form does not diagnose or treat anything, and it does not replace a doctor.',
  'None of these studies tested Form, and none of these guidelines endorses it.',
  'We cannot tell you how much stronger you will get, or by when.',
  'The number of reps, the rest between sets and the warm-up are our own judgment. Your log corrects the reps.',
];
