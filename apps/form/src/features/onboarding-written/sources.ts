// The studies behind the plan: what each one was, what it found, what the plan does with it and where it stops.
export type SourceId = 'review' | 'fifty' | 'eighties' | 'who' | 'survey' | 'enjoy' | 'habit' | 'some' | 'break' | 'year' | 'reserve' | 'spread' | 'range' | 'joints' | 'harm' | 'check';

export type Source = Readonly<{
  id: SourceId; /** Plain name for the kind of study. */ kind: string; short: string; found: string; /** How it became a line in the plan. */ use: string; limit: string;
  cite: string; url: string; more?: readonly { cite: string; url: string }[];
}>;

const doi = (id: string) => `https://doi.org/${id}`;

export const SOURCES: Record<SourceId, Source> = {
  review: {
    id: 'review', kind: 'Position stand, an overview of reviews', short: 'Overview of 137 reviews, 2026',
    found: 'Across 137 systematic reviews and more than 30,000 people, resistance training improved strength, muscle size, power, balance and walking speed.',
    use: 'Your plan is built around resistance training.', limit: 'The people studied were healthy adults.',
    cite: 'Currier BS et al. 2026. Med Sci Sports Exerc.', url: doi('10.1249/MSS.0000000000003897'),
  },
  fifty: {
    id: 'fifty', kind: 'Meta-analysis, 47 studies', short: '47 studies of adults over 50, 2010',
    found: 'In pooled trials, adults 50 and over got 24 to 33% stronger with resistance training.',
    use: 'Your plan adds weight in small steps at any age, instead of holding you at the lightest dumbbells.', limit: 'Most of these programs were supervised in person. This is not a form result.',
    cite: 'Peterson MD et al. 2010. Ageing Res Rev.', url: doi('10.1016/j.arr.2010.03.004'),
  },
  eighties: {
    id: 'eighties', kind: 'Controlled trial, 12 weeks', short: '12-week trial, 2023',
    found: 'Adults over 85 gained muscle and strength as well as people aged 65 to 75.',
    use: 'Your age changes the warm-up, not whether the weights go up.', limit: 'Every session in the trial was supervised.',
    cite: 'Marzuca-Nassr GN et al. 2023. Int J Sport Nutr Exerc Metab.', url: doi('10.1123/ijsnem.2023-0087'),
  },
  who: {
    id: 'who', kind: 'Guideline, World Health Organization', short: 'WHO guideline, 2020',
    found: 'It recommends muscle-strengthening for all major muscle groups on at least two days a week.',
    use: 'We suggest two or three days, and every workout works your legs, chest, back and arms.', limit: 'A short workout leaves some muscle groups out, such as the abdomen. The guideline is general advice, and does not endorse form.',
    cite: 'Bull FC et al. 2020. Br J Sports Med.', url: doi('10.1136/bjsports-2020-102955'),
  },
  survey: {
    id: 'survey', kind: 'National survey, 2020', short: 'US national survey, 2020',
    found: 'About one in four US adults meets both the aerobic and the strength guidelines. At ages 50 to 64 it is 17.6% of women and 21.6% of men.',
    use: 'Your plan assumes nothing about what you should already be able to do.', limit: 'People reported their own activity.',
    cite: 'Elgaddal N et al. 2022. NCHS Data Brief 443.', url: 'https://www.cdc.gov/nchs/products/databriefs/db443.htm',
  },
  enjoy: {
    id: 'enjoy', kind: 'Cohort, 250 new gym members', short: 'Year-long cohort, 2021',
    found: 'In a year-long study of new exercisers, enjoyment was the strongest predictor of who was still training.',
    use: 'You can swap any movement you dislike, and the plan keeps its shape.', limit: 'It followed new gym members, not people using an app.',
    cite: 'Gjestvang C et al. 2021. Front Psychol.', url: doi('10.3389/fpsyg.2021.638928'),
  },
  habit: {
    id: 'habit', kind: 'Small cohort, and a meta-analysis of 20 studies', short: 'Habit studies, 2010 and 2024',
    found: 'New habits typically took about two months to settle, anywhere from 18 to 254 days. Missing one day didn’t set people back.',
    use: 'Your days stay the same each week, and a missed one moves without a penalty.', limit: 'There is no fixed timeline, and yours may sit anywhere in the range.',
    cite: 'Lally P et al. 2010. Eur J Soc Psychol.', url: doi('10.1002/ejsp.674'),
    more: [{ cite: 'Singh B et al. 2024. Healthcare.', url: doi('10.3390/healthcare12232488') }],
  },
  some: {
    id: 'some', kind: 'Pooled cohorts, 661,137 adults', short: 'Pooled cohorts, 2015',
    found: 'Doing some activity, even below guideline amounts, was linked to a 20% lower risk of death than doing none.',
    use: 'A one-day week is a real plan here, not a failed one.', limit: 'This is a link seen in large groups. It does not show cause.',
    cite: 'Arem H et al. 2015. JAMA Intern Med.', url: doi('10.1001/jamainternmed.2015.0533'),
  },
  break: {
    id: 'break', kind: 'Randomized trial, 55 adults around age 32', short: 'Trial with a 10-week break, 2024',
    found: 'After a 10-week break, people regained strength quickly and finished level with those who never stopped.',
    use: 'If you miss a week, the plan picks up where you left it.', limit: 'This is about weeks to months away, not years. In a smaller study, older men regained their peak strength in under eight weeks.',
    cite: 'Halonen EJ et al. 2024. Scand J Med Sci Sports.', url: doi('10.1111/sms.14739'),
    more: [{ cite: 'Blocquiaux S et al. 2020. Exp Gerontol.', url: doi('10.1016/j.exger.2020.110860') }],
  },
  year: {
    id: 'year', kind: 'Gym records of 14,690 adults, no comparison group', short: 'Gym records, 2023',
    found: 'Among adults averaging age 48, one weekly session of six single-set exercises built roughly 30 to 50% more strength in the first year.',
    use: 'We keep the number of movements small and repeat them.', limit: 'These are records, not an experiment, and not a form result or a promise.',
    cite: 'Steele J et al. 2023. Res Q Exerc Sport.', url: doi('10.1080/02701367.2022.2070592'),
  },
  reserve: {
    id: 'reserve', kind: 'Randomized trial, 18 trained adults', short: 'Eight-week trial, 2024',
    found: 'Stopping one to two repetitions short of failure grew thigh muscle about as much as going all the way.',
    use: 'Each set ends when you could still do one or two more.', limit: 'It was a small group who already trained. Going to failure is not wrong, only not required.',
    cite: 'Refalo MC et al. 2024. J Sports Sci.', url: doi('10.1080/02640414.2024.2321021'),
  },
  spread: {
    id: 'spread', kind: 'Large cohort, 585 adults', short: '585 adults, one program, 2005',
    found: 'When 585 adults followed the same 12-week program, strength gains ranged from 0% to 250%.',
    use: 'You can change the weight of any set, and nothing is set by an average.', limit: 'It shows how much people differ. It cannot say where you will land.',
    cite: 'Hubal MJ et al. 2005. Med Sci Sports Exerc.', url: 'https://pubmed.ncbi.nlm.nih.gov/15947721/',
  },
  range: {
    id: 'range', kind: 'Meta-analyses, 55 studies', short: 'Range of motion, 2021 and 2023',
    found: 'Resistance training improved range of motion about as much as stretching did.',
    use: 'Movements go as far as is comfortable for you, not halfway.', limit: 'This was loaded training through a full range, over many weeks. Stretching still has its place.',
    cite: 'Alizadeh S et al. 2023. Sports Med.', url: doi('10.1007/s40279-022-01804-x'),
    more: [{ cite: 'Afonso J et al. 2021. Healthcare.', url: doi('10.3390/healthcare9040427') }],
  },
  joints: {
    id: 'joints', kind: 'Clinical guidelines', short: 'Three osteoarthritis guidelines',
    found: 'Major guidelines name exercise and education as core care for knee and hip osteoarthritis.',
    use: 'We adjust a movement around a sore joint before we take it away.', limit: 'They recommend exercise. None of them endorses form.',
    cite: 'Bannuru RR et al. 2019. Osteoarthritis Cartilage.', url: doi('10.1016/j.joca.2019.06.011'),
    more: [{ cite: 'Kolasinski SL et al. 2020. Arthritis Care Res.', url: doi('10.1002/acr.24131') }, { cite: 'NICE 2022. NG226.', url: 'https://www.nice.org.uk/guidance/ng226' }],
  },
  harm: {
    id: 'harm', kind: 'Meta-analysis, 378 trials', short: '378 trials, 2020',
    found: 'Exercise programs did not raise the risk of serious harm. Minor complaints were somewhat more common.',
    use: 'First sessions are short and light, and we ask how you feel after each one.', limit: 'Most programs were supervised, and no exercise is free of risk.',
    cite: 'Niemeijer A et al. 2020. Br J Sports Med.', url: doi('10.1136/bjsports-2018-100461'),
  },
  check: {
    id: 'check', kind: 'Expert consensus, American College of Sports Medicine', short: 'ACSM guidance, 2015',
    found: 'The guidance no longer sends every adult to a doctor first. It looks at symptoms, how active you are, and known heart, metabolic or kidney disease.',
    use: 'We ask two questions about your health, and suggest a check when the answer calls for one.', limit: 'About half of adults over 40 would still be advised to check first.',
    cite: 'Riebe D et al. 2015. Med Sci Sports Exerc.', url: doi('10.1249/MSS.0000000000000664'),
    more: [{ cite: 'Whitfield GP et al. 2017. Med Sci Sports Exerc.', url: doi('10.1249/MSS.0000000000001331') }],
  },
};
