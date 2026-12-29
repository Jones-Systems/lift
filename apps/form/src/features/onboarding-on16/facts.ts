// Every research statement in this flow, with its kind of study, its source and the limit that travels with it.
// Screens may only state facts from this list. None is a result of Form, and no guideline here endorses Form.
export type SourceLink = Readonly<{ label: string; url: string }>;
export type Fact = Readonly<{ id: FactId; /** What was found, in one plain sentence. */ says: string; /** The kind of study, in plain words. */ kind: string; /** What the reader should keep in mind. */ limit: string; links: readonly SourceLink[] }>;

const doi = (id: string) => `https://doi.org/${id}`;
const FACTS = {
  overview: {
    says: 'Across 137 systematic reviews and more than 30,000 people, resistance training improved strength, muscle size, power, balance and walking speed.',
    kind: 'Position stand, an overview of reviews', limit: 'The people studied were healthy adults.',
    links: [{ label: 'Currier and others, 2026, Medicine & Science in Sports & Exercise', url: doi('10.1249/MSS.0000000000003897') }],
  },
  over50: {
    says: 'In pooled trials, adults 50 and over got 24 to 33% stronger with resistance training.',
    kind: 'Meta-analysis of 47 studies', limit: 'Most programs were supervised. This is not a Form result.',
    links: [{ label: 'Peterson and others, 2010, Ageing Research Reviews', url: doi('10.1016/j.arr.2010.03.004') }],
  },
  over85: {
    says: 'Adults over 85 gained muscle and strength as well as people aged 65 to 75 in a 12-week program.',
    kind: 'Controlled trial', limit: 'The program was supervised.',
    links: [{ label: 'Marzuca-Nassr and others, 2023, International Journal of Sport Nutrition and Exercise Metabolism', url: doi('10.1123/ijsnem.2023-0087') }],
  },
  twice: {
    says: 'The World Health Organization recommends muscle-strengthening for all major muscle groups on at least two days a week.',
    kind: 'Guideline', limit: 'It is general advice for adults. It does not endorse Form.',
    links: [{ label: 'Bull and others, 2020, British Journal of Sports Medicine', url: doi('10.1136/bjsports-2020-102955') }],
  },
  notBehind: {
    says: 'About one in four US adults meets both the aerobic and the strength guidelines.',
    kind: 'National survey, 2020', limit: 'People reported their own activity.',
    links: [{ label: 'Elgaddal and others, 2022, NCHS Data Brief 443', url: 'https://www.cdc.gov/nchs/products/databriefs/db443.htm' }],
  },
  enjoyment: {
    says: 'In a year-long study of new exercisers, enjoyment was the strongest predictor of who was still training.',
    kind: 'Study that followed 250 new gym members', limit: 'It shows a link in one group of people, not a rule for everyone.',
    links: [{ label: 'Gjestvang and others, 2021, Frontiers in Psychology', url: doi('10.3389/fpsyg.2021.638928') }],
  },
  habit: {
    says: 'New habits typically took about two months to settle, anywhere from 18 to 254 days. Missing one day did not set people back.',
    kind: 'A small study that followed people, and a meta-analysis of 20 studies', limit: 'There is no fixed timeline.',
    links: [{ label: 'Lally and others, 2010, European Journal of Social Psychology', url: doi('10.1002/ejsp.674') }, { label: 'Singh and others, 2024, Healthcare', url: doi('10.3390/healthcare12232488') }],
  },
  pause: {
    says: 'After a 10-week break, people regained strength quickly and finished level with those who never stopped.',
    kind: 'Randomized trial, 55 adults around age 32', limit: 'It covers breaks of weeks to months, not years. In a separate study, older men regained their peak strength in under eight weeks.',
    links: [{ label: 'Halonen and others, 2024, Scandinavian Journal of Medicine & Science in Sports', url: doi('10.1111/sms.14739') }, { label: 'Blocquiaux and others, 2020, Experimental Gerontology', url: doi('10.1016/j.exger.2020.110860') }],
  },
  weekly: {
    says: 'Among 14,690 adults averaging age 48, one weekly session of six single-set exercises built roughly 30 to 50% more strength in the first year.',
    kind: 'Gym records looked at afterwards, with no comparison group', limit: 'It is an observation, not a promise and not a Form result.',
    links: [{ label: 'Steele and others, 2023, Research Quarterly for Exercise and Sport', url: doi('10.1080/02701367.2022.2070592') }],
  },
  shortOfFailure: {
    says: 'Stopping one to two repetitions short grew thigh muscle about as much as going to the limit, over eight weeks.',
    kind: 'Randomized trial, 18 trained adults', limit: 'A small study of one muscle. It does not say that hard sets are wrong.',
    links: [{ label: 'Refalo and others, 2024, Journal of Sports Sciences', url: doi('10.1080/02640414.2024.2321021') }],
  },
  range: {
    says: 'When 585 adults followed the same 12-week program, strength gains ranged from 0% to 250%.',
    kind: 'Large study that followed one program', limit: 'It shows how much people differ. It cannot say where you will land.',
    links: [{ label: 'Hubal and others, 2005, Medicine & Science in Sports & Exercise', url: 'https://pubmed.ncbi.nlm.nih.gov/15947721/' }],
  },
  motion: {
    says: 'Across 55 studies, resistance training improved range of motion about as much as stretching did.',
    kind: 'Meta-analyses', limit: 'This was loaded work through a full range over several weeks. It does not mean lifting replaces stretching.',
    links: [{ label: 'Alizadeh and others, 2023, Sports Medicine', url: doi('10.1007/s40279-022-01804-x') }, { label: 'Afonso and others, 2021, Healthcare', url: doi('10.3390/healthcare9040427') }],
  },
  joints: {
    says: 'Major guidelines name exercise and education as core care for knee and hip osteoarthritis.',
    kind: 'Guidelines', limit: 'They recommend exercise. None of them endorses Form.',
    links: [{ label: 'Bannuru and others, 2019, Osteoarthritis and Cartilage', url: doi('10.1016/j.joca.2019.06.011') }, { label: 'Kolasinski and others, 2020, Arthritis Care & Research', url: doi('10.1002/acr.24131') }, { label: 'NICE, 2022, guideline NG226', url: 'https://www.nice.org.uk/guidance/ng226' }],
  },
  harm: {
    says: 'Across 378 trials, exercise programs did not raise the risk of serious harm. Minor complaints were somewhat more common.',
    kind: 'Meta-analysis', limit: 'Most programs were supervised. It does not mean exercise is free of risk.',
    links: [{ label: 'Niemeijer and others, 2020, British Journal of Sports Medicine', url: doi('10.1136/bjsports-2018-100461') }],
  },
  screening: {
    says: 'Sports-medicine guidance asks about symptoms and about heart, metabolic or kidney disease, instead of sending every adult to a doctor first. People without them can start gently.',
    kind: 'Expert consensus, American College of Sports Medicine', limit: 'About half of adults 40 and over would still be advised to check first.',
    links: [{ label: 'Riebe and others, 2015, Medicine & Science in Sports & Exercise', url: doi('10.1249/MSS.0000000000000664') }, { label: 'Whitfield and others, 2017, Medicine & Science in Sports & Exercise', url: doi('10.1249/MSS.0000000000001331') }],
  },
  snacks: {
    says: 'Exercise “snacks” of five minutes or less improved fitness in inactive adults, and people completed 91% of them.',
    kind: 'Meta-analysis of 11 trials, 414 people', limit: 'They showed no effect on leg strength, so they sit beside a workout rather than replacing it.',
    links: [{ label: 'Rodríguez and others, 2026, British Journal of Sports Medicine', url: doi('10.1136/bjsports-2025-110027') }],
  },
  mobility: {
    says: 'About one hour a week of moderate activity was linked to keeping mobility: 3% lost it over four years, compared with 24%.',
    kind: 'Study that followed people over time', limit: 'It is a link, not proof of cause, in adults with joint symptoms in the legs.',
    links: [{ label: 'Dunlop and others, 2019, American Journal of Preventive Medicine', url: doi('10.1016/j.amepre.2018.12.017') }],
  },
} as const satisfies Record<string, { says: string; kind: string; limit: string; links: readonly SourceLink[] }>;

export type FactId = keyof typeof FACTS;
export const FACT_IDS = Object.keys(FACTS) as FactId[];
export const fact = (id: FactId): Fact => ({ id, ...FACTS[id] });
export const STUDY_NOTE = 'This comes from published research, not from Form, and it is not a promise.';
