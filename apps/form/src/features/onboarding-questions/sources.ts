// The published research this flow quotes. Each entry says what kind of study it was, what it cannot tell you, and
// how it becomes a choice in the plan. None of these are results of Form, and no guideline endorses Form.

export type SourceId =
  | 'position' | 'over50' | 'over85' | 'who' | 'behind' | 'hour' | 'enjoy' | 'habit' | 'break' | 'once'
  | 'short' | 'range' | 'osteo' | 'harm' | 'screening';

export type Source = Readonly<{
  id: SourceId;
  topic: string;
  finding: string;
  kind: string;
  limit: string;
  choice: string;
  cite: readonly { text: string; url: string }[];
}>;

const doi = (id: string) => `https://doi.org/${id}`;

export const SOURCES: Record<SourceId, Source> = {
  position: {
    id: 'position', topic: 'What strength training does',
    finding: 'Across 137 systematic reviews and more than 30,000 people, resistance training improved strength, muscle size, power, balance and walking speed.',
    kind: 'A position stand: experts summarizing existing reviews.',
    limit: 'The people studied were healthy adults.',
    choice: 'Strength work is the center of your plan, and not an extra at the end.',
    cite: [{ text: 'Currier BS et al. 2026. Med Sci Sports Exerc.', url: doi('10.1249/MSS.0000000000003897') }],
  },
  over50: {
    id: 'over50', topic: 'Strength after 50',
    finding: 'In pooled trials, adults 50 and over got 24 to 33 percent stronger with resistance training.',
    kind: 'A meta-analysis: 47 studies, combined.',
    limit: 'Most programs were supervised in person. This is not a Form result.',
    choice: 'Your plan adds work as you get stronger. It does not hold back because of a birthday.',
    cite: [{ text: 'Peterson MD et al. 2010. Ageing Res Rev.', url: doi('10.1016/j.arr.2010.03.004') }],
  },
  over85: {
    id: 'over85', topic: 'Strength after 85',
    finding: 'Adults over 85 gained muscle and strength as well as 65 to 75-year-olds in a 12-week program.',
    kind: 'A controlled trial.',
    limit: 'The program was supervised. Your plan is not.',
    choice: 'Age changes your rests and adds balance work. It does not take the strength work away.',
    cite: [{ text: 'Marzuca-Nassr GN et al. 2023. Int J Sport Nutr Exerc Metab.', url: doi('10.1123/ijsnem.2023-0087') }],
  },
  who: {
    id: 'who', topic: 'Days a week',
    finding: 'The World Health Organization recommends muscle-strengthening for all major muscle groups on at least two days a week.',
    kind: 'An international guideline.',
    limit: 'It is written for whole populations. It does not know your week, and it does not endorse Form.',
    choice: 'Every session works your whole body, so two days already reach every major muscle group twice.',
    cite: [{ text: 'Bull FC et al. 2020. Br J Sports Med.', url: doi('10.1136/bjsports-2020-102955') }],
  },
  behind: {
    id: 'behind', topic: 'How many people do this',
    finding: 'About one in four US adults meets both the aerobic and strength guidelines. At ages 50 to 64 it is 17.6 percent of women and 21.6 percent of men.',
    kind: 'A national survey from 2020.',
    limit: 'People reported their own activity.',
    choice: 'Your plan assumes nothing. Every movement is explained before you are asked to do it.',
    cite: [{ text: 'Elgaddal N et al. 2022. NCHS Data Brief 443.', url: 'https://www.cdc.gov/nchs/products/databriefs/db443.htm' }],
  },
  hour: {
    id: 'hour', topic: 'How much time',
    finding: 'About 30 to 60 minutes of muscle-strengthening a week is linked to a 10 to 20 percent lower risk of early death.',
    kind: 'A meta-analysis of 16 studies that followed people over time.',
    limit: 'It shows a link. It cannot show that the training was the cause.',
    choice: 'Your sessions can be short. We would rather you did 20 minutes than planned 60.',
    cite: [{ text: 'Momma H et al. 2022. Br J Sports Med.', url: doi('10.1136/bjsports-2021-105061') }],
  },
  enjoy: {
    id: 'enjoy', topic: 'Staying with it',
    finding: 'In a year-long study of new exercisers, enjoyment was the strongest predictor of who was still training.',
    kind: 'A study that followed 250 new gym members.',
    limit: 'It describes one group of gym members in their first year.',
    choice: 'You can swap any movement you dislike. The plan keeps its balance when you do.',
    cite: [{ text: 'Gjestvang C et al. 2021. Front Psychol.', url: doi('10.3389/fpsyg.2021.638928') }],
  },
  habit: {
    id: 'habit', topic: 'When it becomes a habit',
    finding: 'New habits typically took about two months to settle, anywhere from 18 to 254 days. Missing one day did not set people back.',
    kind: 'A small study that followed people, and a later meta-analysis of 20 studies.',
    limit: 'There is no fixed timeline, for you or for anyone.',
    choice: 'Form does not count streaks against you. After a missed week, the plan picks up where you left it.',
    cite: [
      { text: 'Lally P et al. 2010. Eur J Soc Psychol.', url: doi('10.1002/ejsp.674') },
      { text: 'Singh B et al. 2024. Healthcare.', url: doi('10.3390/healthcare12232488') },
    ],
  },
  break: {
    id: 'break', topic: 'Coming back after a break',
    finding: 'After a 10-week break, people regained strength quickly and finished level with those who never stopped.',
    kind: 'A randomized trial of 55 adults, around age 32.',
    limit: 'It covers weeks to months away, not years, and the people in it were younger.',
    choice: 'You begin lighter than you remember, and the weights rise as soon as the sets feel comfortable.',
    cite: [{ text: 'Halonen EJ et al. 2024. Scand J Med Sci Sports.', url: doi('10.1111/sms.14739') }],
  },
  once: {
    id: 'once', topic: 'One session a week',
    finding: 'Among 14,690 adults averaging age 48, one weekly session of six single-set exercises built roughly 30 to 50 percent more strength in the first year.',
    kind: 'A look back through gym records, with no comparison group.',
    limit: 'Records cannot prove cause. It is not a promise, and not a Form result.',
    choice: 'If a week leaves room for only one session, that session still counts as your plan.',
    cite: [{ text: 'Steele J et al. 2023. Res Q Exerc Sport.', url: doi('10.1080/02701367.2022.2070592') }],
  },
  short: {
    id: 'short', topic: 'Stopping before your limit',
    finding: 'Stopping one to two repetitions short of failure grew thigh muscle about as much as going all the way, over eight weeks.',
    kind: 'A randomized trial of 18 trained adults.',
    limit: 'It was small, short, and only in people who already trained.',
    choice: 'Each set ends while one or two good repetitions are still in you. You do not have to reach your limit.',
    cite: [{ text: 'Refalo MC et al. 2024. J Sports Sci.', url: doi('10.1080/02640414.2024.2321021') }],
  },
  range: {
    id: 'range', topic: 'How much people differ',
    finding: 'When 585 adults followed the same 12-week program, strength gains ranged from 0 to 250 percent.',
    kind: 'A large study that followed people through one program.',
    limit: 'It shows how widely people differ. It cannot say where you will land.',
    choice: 'Form asks how each set felt and uses your answer next time, because an average cannot plan for you.',
    cite: [{ text: 'Hubal MJ et al. 2005. Med Sci Sports Exerc.', url: 'https://pubmed.ncbi.nlm.nih.gov/15947721/' }],
  },
  osteo: {
    id: 'osteo', topic: 'Knees and hips',
    finding: 'Major guidelines name exercise and education as core care for knee and hip osteoarthritis.',
    kind: 'Three clinical guidelines.',
    limit: 'They recommend exercise. None of them endorses Form, and Form does not treat osteoarthritis.',
    choice: 'We change the movement around a sore area before we remove it.',
    cite: [
      { text: 'Bannuru RR et al. 2019. Osteoarthritis Cartilage.', url: doi('10.1016/j.joca.2019.06.011') },
      { text: 'Kolasinski SL et al. 2020. Arthritis Care Res.', url: doi('10.1002/acr.24131') },
      { text: 'NICE 2022. NG226.', url: 'https://www.nice.org.uk/guidance/ng226' },
    ],
  },
  harm: {
    id: 'harm', topic: 'Is it safe',
    finding: 'Across 378 trials, exercise programs did not raise the risk of serious harm. Minor complaints were somewhat more common.',
    kind: 'A meta-analysis.',
    limit: 'Most programs were supervised. No exercise is free of risk.',
    choice: 'You start light, and you can swap or leave out any movement you like.',
    cite: [{ text: 'Niemeijer A et al. 2020. Br J Sports Med.', url: doi('10.1136/bjsports-2018-100461') }],
  },
  screening: {
    id: 'screening', topic: 'Checking with a doctor',
    finding: 'Sports-medicine guidance no longer sends every adult to a doctor first. People without symptoms, and without known heart, metabolic or kidney disease, can start gently.',
    kind: 'Expert consensus from the American College of Sports Medicine.',
    limit: 'About half of adults over 40 would still be advised to check. If you are unsure, please do.',
    choice: 'We ask one question about your health, and suggest a check when the answer calls for it.',
    cite: [
      { text: 'Riebe D et al. 2015. Med Sci Sports Exerc.', url: doi('10.1249/MSS.0000000000000664') },
      { text: 'Whitfield GP et al. 2017. Med Sci Sports Exerc.', url: doi('10.1249/MSS.0000000000001331') },
    ],
  },
};

export const SOURCE_LIST: readonly Source[] = Object.values(SOURCES);
