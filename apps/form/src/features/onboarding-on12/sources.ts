// The published findings this onboarding may state, each with its kind of study, its people and its limit.
// None of these are results of Form, and no guideline endorses Form. How strong the evidence is, is never rated here.

export type SourceId =
  | 'stand' | 'older' | 'oldest' | 'who' | 'survey' | 'enjoy' | 'habit' | 'layoff' | 'once' | 'failure' | 'spread'
  | 'range' | 'joints' | 'safety' | 'clearance' | 'snacks';

export type Source = Readonly<{
  id: SourceId;
  /** Short name for lists. */ title: string;
  finding: string;
  /** Kind of study in plain words. */ kind: string;
  /** What to keep in mind when reading it. */ limit: string;
  cites: readonly { text: string; url: string }[];
}>;

const doi = (id: string) => `https://doi.org/${id}`;

export const SOURCES: Record<SourceId, Source> = {
  stand: {
    id: 'stand', title: 'What strength training changes',
    finding: 'Across 137 systematic reviews and more than 30,000 people, resistance training improved strength, muscle size, power, balance and walking speed.',
    kind: 'Position stand that gathers earlier reviews', limit: 'The people studied were healthy adults.',
    cites: [{ text: 'Currier BS and others, 2026. Medicine & Science in Sports & Exercise', url: doi('10.1249/MSS.0000000000003897') }],
  },
  older: {
    id: 'older', title: 'Strength after 50',
    finding: 'In pooled trials, adults 50 and over got 24–33% stronger with resistance training.',
    kind: 'Meta-analysis of 47 studies', limit: 'Mostly supervised programs. Not a result of form.',
    cites: [{ text: 'Peterson MD and others, 2010. Ageing Research Reviews', url: doi('10.1016/j.arr.2010.03.004') }],
  },
  oldest: {
    id: 'oldest', title: 'Strength after 85',
    finding: 'Adults over 85 gained muscle and strength as well as 65–75-year-olds in a 12-week program.',
    kind: 'Controlled trial', limit: 'The sessions were supervised.',
    cites: [{ text: 'Marzuca-Nassr GN and others, 2023. International Journal of Sport Nutrition and Exercise Metabolism', url: doi('10.1123/ijsnem.2023-0087') }],
  },
  who: {
    id: 'who', title: 'How many days a week',
    finding: 'The World Health Organization recommends muscle-strengthening for all major muscle groups on at least two days a week.',
    kind: 'Guideline', limit: 'A general recommendation for adults. It does not endorse form.',
    cites: [{ text: 'Bull FC and others, 2020. British Journal of Sports Medicine', url: doi('10.1136/bjsports-2020-102955') }],
  },
  survey: {
    id: 'survey', title: 'Who already does this',
    finding: 'About one in four US adults meets both the aerobic and the strength guidelines. At ages 50–64 it is 17.6% of women and 21.6% of men.',
    kind: 'National survey, 2020', limit: 'People reported their own activity.',
    cites: [{ text: 'Elgaddal N and others, 2022. NCHS Data Brief 443', url: 'https://www.cdc.gov/nchs/products/databriefs/db443.htm' }],
  },
  enjoy: {
    id: 'enjoy', title: 'What keeps people training',
    finding: 'In a year-long study of new exercisers, enjoyment was the strongest predictor of who was still training.',
    kind: 'Study that followed 250 new gym members', limit: 'It followed people. It did not assign them to enjoy it.',
    cites: [{ text: 'Gjestvang C and others, 2021. Frontiers in Psychology', url: doi('10.3389/fpsyg.2021.638928') }],
  },
  habit: {
    id: 'habit', title: 'When a habit settles',
    finding: 'New habits typically took about two months to settle, anywhere from 18 to 254 days, and missing one day didn’t set people back.',
    kind: 'A small study that followed people, and a meta-analysis of 20 studies', limit: 'There is no fixed timeline.',
    cites: [
      { text: 'Lally P and others, 2010. European Journal of Social Psychology', url: doi('10.1002/ejsp.674') },
      { text: 'Singh B and others, 2024. Healthcare', url: doi('10.3390/healthcare12232488') },
    ],
  },
  layoff: {
    id: 'layoff', title: 'After a break',
    finding: 'After a 10-week break, people regained strength quickly and finished level with those who never stopped.',
    kind: 'Randomized trial of 55 adults around age 32', limit: 'Weeks to months away, not years. In a separate study, older men regained peak strength in under eight weeks.',
    cites: [
      { text: 'Halonen EJ and others, 2024. Scandinavian Journal of Medicine & Science in Sports', url: doi('10.1111/sms.14739') },
      { text: 'Blocquiaux S and others, 2020. Experimental Gerontology', url: doi('10.1016/j.exger.2020.110860') },
    ],
  },
  once: {
    id: 'once', title: 'If once a week is what you have',
    finding: 'Among 14,690 adults averaging age 48, one weekly session of six single-set exercises built roughly 30–50% more strength in the first year.',
    kind: 'Gym records looked back on, with no comparison group', limit: 'Observational. Not a promise, and not a result of form.',
    cites: [{ text: 'Steele J and others, 2023. Research Quarterly for Exercise and Sport', url: doi('10.1080/02701367.2022.2070592') }],
  },
  failure: {
    id: 'failure', title: 'How hard a set should be',
    finding: 'You don’t have to train to failure: stopping one to two reps short grew thigh muscle about as much in an eight-week trial.',
    kind: 'Randomized trial of 18 trained adults', limit: 'A small group who already trained. Going to failure is not forbidden either.',
    cites: [{ text: 'Refalo MC and others, 2024. Journal of Sports Sciences', url: doi('10.1080/02640414.2024.2321021') }],
  },
  spread: {
    id: 'spread', title: 'How much people differ',
    finding: 'When 585 adults followed the same 12-week program, strength gains ranged from 0% to 250%.',
    kind: 'Large study in which everyone followed one program', limit: 'It measured the start and the end, so the path between is drawn, not measured.',
    cites: [{ text: 'Hubal MJ and others, 2005. Medicine & Science in Sports & Exercise', url: 'https://pubmed.ncbi.nlm.nih.gov/15947721/' }],
  },
  range: {
    id: 'range', title: 'Strength work and stiffness',
    finding: 'Across 55 studies, resistance training improved range of motion about as much as stretching did.',
    kind: 'Meta-analyses', limit: 'Training with load, through the full range, over several weeks. It does not mean lifting replaces stretching.',
    cites: [
      { text: 'Alizadeh S and others, 2023. Sports Medicine', url: doi('10.1007/s40279-022-01804-x') },
      { text: 'Afonso J and others, 2021. Healthcare', url: doi('10.3390/healthcare9040427') },
    ],
  },
  joints: {
    id: 'joints', title: 'Knee and hip osteoarthritis',
    finding: 'Major guidelines name exercise and education as core care for knee and hip osteoarthritis.',
    kind: 'Guidelines', limit: 'They recommend exercise. None endorses form.',
    cites: [
      { text: 'Bannuru RR and others, 2019. Osteoarthritis and Cartilage', url: doi('10.1016/j.joca.2019.06.011') },
      { text: 'Kolasinski SL and others, 2020. Arthritis Care & Research', url: doi('10.1002/acr.24131') },
      { text: 'NICE guideline NG226, 2022', url: 'https://www.nice.org.uk/guidance/ng226' },
    ],
  },
  safety: {
    id: 'safety', title: 'Harm and minor complaints',
    finding: 'Across 378 trials, exercise programs did not raise the risk of serious harm. Minor complaints were somewhat more common.',
    kind: 'Meta-analysis', limit: 'Mostly supervised programs. It does not mean exercise is free of risk.',
    cites: [{ text: 'Niemeijer A and others, 2020. British Journal of Sports Medicine', url: doi('10.1136/bjsports-2018-100461') }],
  },
  clearance: {
    id: 'clearance', title: 'When to check with a doctor first',
    finding: 'Sports-medicine guidance no longer sends every adult to a doctor first: symptom-free people without known heart, metabolic or kidney disease can start gently.',
    kind: 'Expert consensus, American College of Sports Medicine', limit: 'About half of adults over 40 would still be advised to check.',
    cites: [
      { text: 'Riebe D and others, 2015. Medicine & Science in Sports & Exercise', url: doi('10.1249/MSS.0000000000000664') },
      { text: 'Whitfield GP and others, 2017. Medicine & Science in Sports & Exercise', url: doi('10.1249/MSS.0000000000001331') },
    ],
  },
  snacks: {
    id: 'snacks', title: 'On days with only five minutes',
    finding: 'Exercise “snacks” of five minutes or less improved fitness in inactive adults, and people completed 91% of them.',
    kind: 'Meta-analysis of 11 trials with 414 people', limit: 'They did not change leg strength, so they do not replace a session.',
    cites: [{ text: 'Rodríguez MÁ and others, 2026. British Journal of Sports Medicine', url: doi('10.1136/bjsports-2025-110027') }],
  },
};

/** What form does not know or do. Shown wherever the sources are. */
export const NOT_KNOWN: readonly string[] = [
  'How much stronger you will be. Nobody can tell you that in advance.',
  'What is causing pain. form does not diagnose or treat, and it does not replace a clinician.',
  'Whether these findings hold for you exactly. Many studies were supervised, and yours will not be.',
];
