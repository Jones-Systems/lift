// Every research statement the flow may make, with the kind of study, the source and the limit that must stay beside it.
// Nothing here is a result of Form, and no guideline named here endorses Form.
export type FactId = keyof typeof FACTS;
export type Fact = Readonly<{
  say: string; kind: string; source: string; url: string; more?: readonly { source: string; url: string }[];
  /** What the study cannot tell you. Shown with the source every time. */ limit: string;
}>;
const doi = (id: string) => `https://doi.org/${id}`;

export const FACTS = {
  overview: {
    say: 'Across 137 systematic reviews and more than 30,000 people, resistance training improved strength, muscle size, power, balance and walking speed.',
    kind: 'Position stand, an overview of reviews', source: 'Currier BS and others, 2026. Medicine & Science in Sports & Exercise.', url: doi('10.1249/MSS.0000000000003897'),
    limit: 'The people studied were healthy adults.',
  },
  over50: {
    say: 'In pooled trials, adults 50 and over got 24 to 33% stronger with resistance training.',
    kind: 'Meta-analysis of 47 studies', source: 'Peterson MD and others, 2010. Ageing Research Reviews.', url: doi('10.1016/j.arr.2010.03.004'),
    limit: 'Most of those programs were supervised. This is not a Form result.',
  },
  over65: {
    say: 'Adults over 85 gained muscle and strength as well as 65 to 75-year-olds in a 12-week program.',
    kind: 'Controlled trial', source: 'Marzuca-Nassr GN and others, 2023. International Journal of Sport Nutrition and Exercise Metabolism.', url: doi('10.1123/ijsnem.2023-0087'),
    limit: 'The training was supervised. This is not a Form result.',
  },
  twoDays: {
    say: 'The World Health Organization recommends muscle-strengthening for all major muscle groups on at least two days a week.',
    kind: 'Guideline', source: 'Bull FC and others, 2020. British Journal of Sports Medicine.', url: doi('10.1136/bjsports-2020-102955'),
    limit: 'It is general advice for adults. It does not name or endorse any app.',
  },
  notBehind: {
    say: 'About one in four US adults meets both the aerobic and strength guidelines. You are not behind.',
    kind: 'National survey, 2020', source: 'Elgaddal N and others, 2022. NCHS Data Brief 443.', url: 'https://www.cdc.gov/nchs/products/databriefs/db443.htm',
    limit: 'People reported their own activity.',
  },
  weeklyMinutes: {
    say: 'About 30 to 60 minutes of muscle-strengthening a week is linked to a 10 to 20% lower risk of early death.',
    kind: 'Meta-analysis of 16 cohort studies', source: 'Momma H and others, 2022. British Journal of Sports Medicine.', url: doi('10.1136/bjsports-2021-105061'),
    limit: 'This is a link between the two, not proof that one causes the other.',
  },
  enjoyment: {
    say: 'In a year-long study of new exercisers, enjoyment was the strongest predictor of who was still training.',
    kind: 'Cohort study of 250 new gym members', source: 'Gjestvang C and others, 2021. Frontiers in Psychology.', url: doi('10.3389/fpsyg.2021.638928'),
    limit: 'It followed people who had joined a gym.',
  },
  habit: {
    say: 'New habits typically took about two months to settle, anywhere from 18 to 254 days, and missing one day didn’t set people back.',
    kind: 'Small cohort study and a meta-analysis of 20 studies', source: 'Lally P and others, 2010. European Journal of Social Psychology.', url: doi('10.1002/ejsp.674'),
    more: [{ source: 'Singh B and others, 2024. Healthcare.', url: doi('10.3390/healthcare12232488') }],
    limit: 'There is no fixed timeline. The range between people is wide.',
  },
  someCounts: {
    say: 'Doing some activity, even below guideline amounts, was linked to a 20% lower risk of death than doing none.',
    kind: 'Pooled cohort studies, 661,137 adults', source: 'Arem H and others, 2015. JAMA Internal Medicine.', url: doi('10.1001/jamainternmed.2015.0533'),
    limit: 'This is a link between the two, not proof that one causes the other.',
  },
  break: {
    say: 'After a 10-week break, people regained strength quickly and finished level with those who never stopped.',
    kind: 'Randomized trial, 55 adults around age 32', source: 'Halonen EJ and others, 2024. Scandinavian Journal of Medicine & Science in Sports.', url: doi('10.1111/sms.14739'),
    more: [{ source: 'Older men regained peak strength in under eight weeks: Blocquiaux S and others, 2020. Experimental Gerontology.', url: doi('10.1016/j.exger.2020.110860') }],
    limit: 'It covers breaks of weeks to months, not years.',
  },
  firstYear: {
    say: 'Among 14,690 adults averaging age 48, one weekly session of six single-set exercises built roughly 30 to 50% more strength in the first year.',
    kind: 'Gym records looked at afterwards, no control group', source: 'Steele J and others, 2023. Research Quarterly for Exercise and Sport.', url: doi('10.1080/02701367.2022.2070592'),
    limit: 'These are gym records without a comparison group. It is not a promise and not a Form result.',
  },
  notToFailure: {
    say: 'Stopping one to two reps short grew thigh muscle about as much as training to failure in an eight-week trial.',
    kind: 'Randomized trial, 18 trained adults', source: 'Refalo MC and others, 2024. Journal of Sports Sciences.', url: doi('10.1080/02640414.2024.2321021'),
    limit: 'A small study of people who already trained. It does not mean you must never train to failure.',
  },
  spread: {
    say: 'When 585 adults followed the same 12-week program, strength gains ranged from 0% to 250%.',
    kind: 'Large cohort study', source: 'Hubal MJ and others, 2005. Medicine & Science in Sports & Exercise. PMID 15947721.', url: 'https://pubmed.ncbi.nlm.nih.gov/15947721/',
    limit: 'It shows how much people differ. It cannot say where you will land.',
  },
  range: {
    say: 'Across 55 studies, resistance training improved range of motion about as much as stretching did.',
    kind: 'Meta-analyses', source: 'Alizadeh S and others, 2023. Sports Medicine.', url: doi('10.1007/s40279-022-01804-x'),
    more: [{ source: 'Afonso J and others, 2021. Healthcare.', url: doi('10.3390/healthcare9040427') }],
    limit: 'This was training with weight, through a full range, over many weeks. It does not make stretching pointless.',
  },
  joints: {
    say: 'Major guidelines name exercise and education as core care for knee and hip osteoarthritis.',
    kind: 'Guidelines', source: 'Bannuru RR and others, 2019. Osteoarthritis and Cartilage.', url: doi('10.1016/j.joca.2019.06.011'),
    more: [{ source: 'Kolasinski SL and others, 2020. Arthritis Care & Research.', url: doi('10.1002/acr.24131') }, { source: 'NICE, 2022. Guideline NG226.', url: 'https://www.nice.org.uk/guidance/ng226' }],
    limit: 'They recommend exercise. None of them endorses Form.',
  },
  harm: {
    say: 'Across 378 trials, exercise programs did not raise the risk of serious harm. Minor complaints were somewhat more common.',
    kind: 'Meta-analysis', source: 'Niemeijer A and others, 2020. British Journal of Sports Medicine.', url: doi('10.1136/bjsports-2018-100461'),
    limit: 'Most of the programs were supervised. No exercise is free of risk.',
  },
  doctorFirst: {
    say: 'Sports-medicine guidance no longer sends every adult to a doctor first. People without symptoms and without known heart, metabolic or kidney disease can start gently.',
    kind: 'Expert consensus, American College of Sports Medicine', source: 'Riebe D and others, 2015. Medicine & Science in Sports & Exercise.', url: doi('10.1249/MSS.0000000000000664'),
    more: [{ source: 'Whitfield GP and others, 2017. Medicine & Science in Sports & Exercise.', url: doi('10.1249/MSS.0000000000001331') }],
    limit: 'About half of adults 40 and over would still be advised to check with a clinician. If you have symptoms or one of those conditions, ask first.',
  },
} as const satisfies Record<string, Fact>;

export const factOf = (id: FactId): Fact => FACTS[id];
