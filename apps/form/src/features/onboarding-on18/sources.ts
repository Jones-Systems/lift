// Every research statement on screen comes from this table, with the kind of study in plain words and the limit that
// belongs to it. None of these are results of Form, and none of the groups named here endorses Form.
export type SourceId = keyof typeof SOURCES;
export type Source = Readonly<{ kind: string; found: string; limit?: string; cites: readonly { text: string; url: string }[] }>;

const doi = (id: string) => `https://doi.org/${id}`;
export const SOURCES = {
  strength: {
    kind: 'Overview of 137 systematic reviews', found: 'Across more than 30,000 people, resistance training improved strength, muscle size, power, balance and walking speed.',
    limit: 'The people in these reviews were healthy adults.', cites: [{ text: 'Currier BS and others, 2026. Med Sci Sports Exerc', url: doi('10.1249/MSS.0000000000003897') }],
  },
  over50: {
    kind: 'Pooled trials (47 studies)', found: 'Adults 50 and over got 24 to 33% stronger with resistance training.',
    limit: 'Most of these programs were supervised in person. This is not a Form result.', cites: [{ text: 'Peterson MD and others, 2010. Ageing Res Rev', url: doi('10.1016/j.arr.2010.03.004') }],
  },
  over85: {
    kind: 'Controlled trial', found: 'In a 12-week program, adults over 85 gained muscle and strength as well as people of 65 to 75.',
    limit: 'The training was supervised.', cites: [{ text: 'Marzuca-Nassr GN and others, 2023. Int J Sport Nutr Exerc Metab', url: doi('10.1123/ijsnem.2023-0087') }],
  },
  twoDays: {
    kind: 'World Health Organization guideline', found: 'Adults are advised to do muscle-strengthening for all major muscle groups on at least two days a week.',
    limit: 'A guideline for everyone, not advice about your own health.', cites: [{ text: 'Bull FC and others, 2020. Br J Sports Med', url: doi('10.1136/bjsports-2020-102955') }],
  },
  survey: {
    kind: 'National survey, 2020', found: 'About one in four US adults meets both the aerobic and the strength guideline. At ages 50 to 64 it is 17.6% of women and 21.6% of men.',
    limit: 'People reported their own activity.', cites: [{ text: 'Elgaddal N and others, 2022. NCHS Data Brief 443', url: 'https://www.cdc.gov/nchs/products/databriefs/db443.htm' }],
  },
  enjoy: {
    kind: 'Year-long study of 250 new gym members', found: 'Enjoyment was the strongest predictor of who was still training after a year.',
    cites: [{ text: 'Gjestvang C and others, 2021. Front Psychol', url: doi('10.3389/fpsyg.2021.638928') }],
  },
  habit: {
    kind: 'A small study that followed people over time, and pooled results of 20 studies', found: 'New habits typically took about two months to settle, anywhere from 18 to 254 days. Missing one day did not set people back.',
    limit: 'There is no fixed timeline.', cites: [
      { text: 'Lally P and others, 2010. Eur J Soc Psychol', url: doi('10.1002/ejsp.674') }, { text: 'Singh B and others, 2024. Healthcare', url: doi('10.3390/healthcare12232488') }],
  },
  pause: {
    kind: 'Randomized trial (55 adults around age 32)', found: 'After a 10-week break, people regained strength quickly and finished level with those who never stopped.',
    limit: 'This holds for breaks of weeks to months, not years. In a separate study, older men regained their peak strength in under eight weeks.', cites: [
      { text: 'Halonen EJ and others, 2024. Scand J Med Sci Sports', url: doi('10.1111/sms.14739') }, { text: 'Blocquiaux S and others, 2020. Exp Gerontol', url: doi('10.1016/j.exger.2020.110860') }],
  },
  firstYear: {
    kind: 'Gym records of 14,690 adults, average age 48', found: 'One weekly session of six single-set exercises went with roughly 30 to 50% more strength in the first year.',
    limit: 'These were records, with no comparison group. Not a promise and not a Form result.', cites: [{ text: 'Steele J and others, 2023. Res Q Exerc Sport', url: doi('10.1080/02701367.2022.2070592') }],
  },
  effort: {
    kind: 'Randomized trial (18 trained adults, eight weeks)', found: 'Stopping one to two repetitions short of failure grew thigh muscle about as much as going all the way.',
    limit: 'A small study of people who already trained. Training to failure is not wrong, only not required.', cites: [{ text: 'Refalo MC and others, 2024. J Sports Sci', url: doi('10.1080/02640414.2024.2321021') }],
  },
  vary: {
    kind: 'One 12-week program, 585 adults', found: 'Everyone followed the same program. Strength gains ranged from 0% to 250%.',
    cites: [{ text: 'Hubal MJ and others, 2005. Med Sci Sports Exerc', url: 'https://pubmed.ncbi.nlm.nih.gov/15947721/' }],
  },
  range: {
    kind: 'Pooled results of 55 studies', found: 'Resistance training improved range of motion about as much as stretching did.',
    limit: 'With load, through the full range, over several weeks. It does not mean lifting replaces stretching.', cites: [
      { text: 'Alizadeh S and others, 2023. Sports Med', url: doi('10.1007/s40279-022-01804-x') }, { text: 'Afonso J and others, 2021. Healthcare', url: doi('10.3390/healthcare9040427') }],
  },
  joints: {
    kind: 'Three clinical guidelines', found: 'Major guidelines name exercise and education as core care for knee and hip osteoarthritis.',
    limit: 'They recommend exercise. None of them endorses Form, and Form does not treat osteoarthritis.', cites: [
      { text: 'Bannuru RR and others, 2019. Osteoarthritis Cartilage', url: doi('10.1016/j.joca.2019.06.011') }, { text: 'Kolasinski SL and others, 2020. Arthritis Care Res', url: doi('10.1002/acr.24131') }, { text: 'NICE, 2022. NG226', url: 'https://www.nice.org.uk/guidance/ng226' }],
  },
  safety: {
    kind: 'Pooled results of 378 trials', found: 'Exercise programs did not raise the risk of serious harm. Minor complaints were somewhat more common.',
    limit: 'Most programs were supervised, and no exercise is free of risk.', cites: [{ text: 'Niemeijer A and others, 2020. Br J Sports Med', url: doi('10.1136/bjsports-2018-100461') }],
  },
  check: {
    kind: 'Expert consensus (American College of Sports Medicine)', found: 'People without symptoms and without known heart, metabolic or kidney disease can start gently.',
    limit: 'Under this guidance about half of adults over 40 would still be advised to check with a clinician first.', cites: [
      { text: 'Riebe D and others, 2015. Med Sci Sports Exerc', url: doi('10.1249/MSS.0000000000000664') }, { text: 'Whitfield GP and others, 2017. Med Sci Sports Exerc', url: doi('10.1249/MSS.0000000000001331') }],
  },
} as const satisfies Record<string, Source>;

export const sourceOf = (id: SourceId): Source => SOURCES[id];
export const NOT_FORM = 'From published studies, not a promise from form.';
