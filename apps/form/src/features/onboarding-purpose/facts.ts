// Published research this onboarding quotes. Every entry keeps the limit that must be read with it. These are results of
// studies, never of Form, and no guideline listed here endorses Form. `rule` says how the finding becomes a choice in the plan.
export type FactId =
  | 'overview' | 'fifty' | 'eighty' | 'who' | 'few' | 'enjoy' | 'habit' | 'some' | 'snacks' | 'break' | 'once'
  | 'shortOfFailure' | 'range' | 'mobility' | 'joints' | 'keepMoving' | 'safety' | 'screening';

export type Source = Readonly<{ cite: string; url: string }>;
export type Fact = Readonly<{ id: FactId; says: string; kind: string; limit: string; sources: readonly Source[] }>;

const doi = (id: string) => `https://doi.org/${id}`;

export const FACTS: Readonly<Record<FactId, Fact>> = {
  overview: {
    id: 'overview', says: 'Across 137 systematic reviews and more than 30,000 people, resistance training improved strength, muscle size, power, balance and walking speed.',
    kind: 'A position stand: an overview of earlier reviews', limit: 'The people studied were healthy adults.',
    sources: [{ cite: 'Currier BS et al. 2026. Medicine & Science in Sports & Exercise', url: doi('10.1249/MSS.0000000000003897') }],
  },
  fifty: {
    id: 'fifty', says: 'In pooled trials, adults aged 50 and over got 24 to 33% stronger with resistance training.',
    kind: 'A meta-analysis: 47 studies pooled together', limit: 'Most programs were supervised in person. This is not a Form result.',
    sources: [{ cite: 'Peterson MD et al. 2010. Ageing Research Reviews', url: doi('10.1016/j.arr.2010.03.004') }],
  },
  eighty: {
    id: 'eighty', says: 'Adults over 85 gained muscle and strength as well as people aged 65 to 75 in a 12-week program.',
    kind: 'A controlled trial', limit: 'Training was supervised.',
    sources: [{ cite: 'Marzuca-Nassr GN et al. 2023. International Journal of Sport Nutrition and Exercise Metabolism', url: doi('10.1123/ijsnem.2023-0087') }],
  },
  who: {
    id: 'who', says: 'The World Health Organization recommends strengthening all major muscle groups on at least two days a week.',
    kind: 'An international guideline', limit: 'The guideline does not endorse Form or any app.',
    sources: [{ cite: 'Bull FC et al. 2020. British Journal of Sports Medicine', url: doi('10.1136/bjsports-2020-102955') }],
  },
  few: {
    id: 'few', says: 'About one in four US adults meets both the aerobic and the strength guidelines. At ages 50 to 64 it is 17.6% of women and 21.6% of men.',
    kind: 'A national survey from 2020', limit: 'People reported their own activity.',
    sources: [{ cite: 'Elgaddal N et al. 2022. NCHS Data Brief 443', url: 'https://www.cdc.gov/nchs/products/databriefs/db443.htm' }],
  },
  enjoy: {
    id: 'enjoy', says: 'In a year-long study of new exercisers, enjoyment was the strongest predictor of who was still training.',
    kind: 'A cohort: 250 new gym members followed for a year', limit: 'It shows a link, not a cause.',
    sources: [{ cite: 'Gjestvang C et al. 2021. Frontiers in Psychology', url: doi('10.3389/fpsyg.2021.638928') }],
  },
  habit: {
    id: 'habit', says: 'New habits typically took about two months to settle, anywhere from 18 to 254 days, and missing one day did not set people back.',
    kind: 'A small cohort, and a meta-analysis of 20 studies', limit: 'There is no fixed timeline. People differ a great deal.',
    sources: [{ cite: 'Lally P et al. 2010. European Journal of Social Psychology', url: doi('10.1002/ejsp.674') }, { cite: 'Singh B et al. 2024. Healthcare', url: doi('10.3390/healthcare12232488') }],
  },
  some: {
    id: 'some', says: 'Doing some activity, even below guideline amounts, was linked to a 20% lower risk of death than doing none.',
    kind: 'Pooled cohorts of 661,137 adults', limit: 'This is a link seen in groups of people, not proof of cause.',
    sources: [{ cite: 'Arem H et al. 2015. JAMA Internal Medicine', url: doi('10.1001/jamainternmed.2015.0533') }],
  },
  snacks: {
    id: 'snacks', says: 'Exercise in bouts of five minutes or less improved fitness in inactive adults, and people completed 91% of them.',
    kind: 'A meta-analysis: 11 trials, 414 people', limit: 'They did not improve leg strength, so they sit beside a workout rather than in place of one.',
    sources: [{ cite: 'Rodríguez MÁ et al. 2026. British Journal of Sports Medicine', url: doi('10.1136/bjsports-2025-110027') }],
  },
  break: {
    id: 'break', says: 'After a 10-week break, people regained strength quickly and finished level with those who never stopped.',
    kind: 'A randomized trial: 55 adults around age 32', limit: 'This holds for weeks to months away, not years. In a separate study, older men regained their peak strength in under eight weeks.',
    sources: [{ cite: 'Halonen EJ et al. 2024. Scandinavian Journal of Medicine & Science in Sports', url: doi('10.1111/sms.14739') }, { cite: 'Blocquiaux et al. 2020. Experimental Gerontology', url: doi('10.1016/j.exger.2020.110860') }],
  },
  once: {
    id: 'once', says: 'Among 14,690 adults averaging age 48, one weekly session of six single-set exercises built roughly 30 to 50% more strength in the first year.',
    kind: 'A look back at gym records, with no comparison group', limit: 'These are observed records, not a promise and not a Form result.',
    sources: [{ cite: 'Steele J et al. 2023. Research Quarterly for Exercise and Sport', url: doi('10.1080/02701367.2022.2070592') }],
  },
  shortOfFailure: {
    id: 'shortOfFailure', says: 'Stopping one to two repetitions before failure grew thigh muscle about as much as going all the way, over eight weeks.',
    kind: 'A randomized trial: 18 trained adults', limit: 'It was small and short. Training to failure is not wrong, only not required.',
    sources: [{ cite: 'Refalo MC et al. 2024. Journal of Sports Sciences', url: doi('10.1080/02640414.2024.2321021') }],
  },
  range: {
    id: 'range', says: 'When 585 adults followed the same 12-week program, strength gains ranged from 0% to 250%.',
    kind: 'A large cohort', limit: 'The same plan gives different people different results.',
    sources: [{ cite: 'Hubal MJ et al. 2005. Medicine & Science in Sports & Exercise', url: 'https://pubmed.ncbi.nlm.nih.gov/15947721/' }],
  },
  mobility: {
    id: 'mobility', says: 'Across 55 studies, resistance training improved range of motion about as much as stretching did.',
    kind: 'Meta-analyses', limit: 'That was training with a load, through a full range, over several weeks.',
    sources: [{ cite: 'Alizadeh S et al. 2023. Sports Medicine', url: doi('10.1007/s40279-022-01804-x') }, { cite: 'Afonso J et al. 2021. Healthcare', url: doi('10.3390/healthcare9040427') }],
  },
  joints: {
    id: 'joints', says: 'Major guidelines name exercise and education as core care for knee and hip osteoarthritis.',
    kind: 'Clinical guidelines', limit: 'They recommend exercise. None of them endorses Form.',
    sources: [
      { cite: 'Bannuru RR et al. 2019. Osteoarthritis and Cartilage', url: doi('10.1016/j.joca.2019.06.011') },
      { cite: 'Kolasinski SL et al. 2020. Arthritis Care & Research', url: doi('10.1002/acr.24131') },
      { cite: 'NICE 2022. Guideline NG226', url: 'https://www.nice.org.uk/guidance/ng226' },
    ],
  },
  keepMoving: {
    id: 'keepMoving', says: 'About one hour a week of moderate activity was linked to keeping mobility: 3% lost it over four years, versus 24%.',
    kind: 'A cohort of adults with joint symptoms in the legs', limit: 'This is a link, not proof of cause.',
    sources: [{ cite: 'Dunlop DD et al. 2019. American Journal of Preventive Medicine', url: doi('10.1016/j.amepre.2018.12.017') }],
  },
  safety: {
    id: 'safety', says: 'Across 378 trials, exercise programs did not raise the risk of serious harm. Minor complaints were somewhat more common.',
    kind: 'A meta-analysis', limit: 'Most programs were supervised. No exercise is free of risk.',
    sources: [{ cite: 'Niemeijer A et al. 2020. British Journal of Sports Medicine', url: doi('10.1136/bjsports-2018-100461') }],
  },
  screening: {
    id: 'screening', says: 'Sports-medicine guidance lets people without symptoms or known heart, metabolic or kidney disease start gently, without a doctor’s visit first.',
    kind: 'Expert consensus from the American College of Sports Medicine', limit: 'About half of adults over 40 would still be advised to check first. If you are unsure, ask.',
    sources: [{ cite: 'Riebe D et al. 2015. Medicine & Science in Sports & Exercise', url: doi('10.1249/MSS.0000000000000664') }, { cite: 'Whitfield et al. 2017. Medicine & Science in Sports & Exercise', url: doi('10.1249/MSS.0000000000001331') }],
  },
};

export const FORM_LIMITS: readonly string[] = [
  'Form does not diagnose, treat or replace a clinician.',
  'Form has not been tested in a trial of its own. The studies are about training, not about this app.',
  'Matching a moment to a movement is Form’s own judgement. The training rules underneath come from published research.',
  'No guideline or organization named here endorses Form.',
];

/** Seek care now. Kept from the current onboarding, word for word. */
export const URGENT_SIGNS: readonly string[] = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
];
