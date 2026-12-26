/** "Why movement matters": five short, sourced notes, close to the ones on Harbor's page. Each names the kind of study or guidance it rests on and leaves it at that: no ratings. */
export type QuickRead = { title: string; insight: string; context: string; sources: { title: string; url: string }[] };
export const quickReads: QuickRead[] = [
  {
    title: 'Strength can grow with you',
    insight: 'You can build strength and muscle well into older adulthood.',
    context: 'In a 12-week supervised training study, healthy people aged 65 to 75 and over 85 built leg strength and muscle. Your progress depends on your starting point, the work you do and your recovery.',
    sources: [
      { title: 'ACSM · Resistance training overview', url: 'https://pubmed.ncbi.nlm.nih.gov/41843416/' },
      { title: 'Marzuca-Nassr et al. · Older adults', url: 'https://doi.org/10.1123/ijsnem.2023-0087' },
    ],
  },
  {
    title: 'Short sessions still count',
    insight: 'A few minutes of brisk walking can count toward your weekly aerobic activity.',
    context: 'For adults, the CDC describes 150 minutes of moderate aerobic activity a week and muscle strengthening on two or more days as separate goals. You can build toward them gradually.',
    sources: [{ title: 'CDC · Adding activity to your week', url: 'https://www.cdc.gov/physical-activity-basics/adding-adults/index.html' }],
  },
  {
    title: 'What matters across a week',
    insight: 'A short block can be a practical way to fit in some of your strength work.',
    context: 'A systematic review with meta-analysis compared split and full-body routines. Strength and muscle gains were similar when the amount of training was matched. Which muscles you work, how many sets you do and how hard you work all matter. Equal minutes alone don’t guarantee equal results.',
    sources: [{ title: 'Ramos-Campo et al. · Split routines', url: 'https://pubmed.ncbi.nlm.nih.gov/38595233/' }],
  },
  {
    title: 'Returning after an injury',
    insight: 'Use the movements, pace and limits agreed with your care team.',
    context: 'Rehabilitation is individual. A calendar can help you remember approved activities. A general workout cannot determine when an injury is ready for more load. If you’re unsure, pause and check with your clinician.',
    sources: [{ title: 'NICE · Rehabilitation after injury', url: 'https://www.nice.org.uk/guidance/ng211/chapter/Recommendations' }],
  },
  {
    title: 'Learn the movement first',
    insight: 'Watch the demonstration, choose one cue and use a comfortable range.',
    context: 'The model shows an example. Your build and your equipment may change how it looks. Stop if a movement hurts. Ask a qualified professional for help if you’re unsure about technique.',
    sources: [{ title: 'Mayo Clinic · Strength training videos', url: 'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/strength-training/art-20046031' }],
  },
];
/** Shown under the notes, as on Harbor's page. The app writes its own name with a small f. */
export const quickCare = 'form provides general fitness education. If you’re following a treatment plan, follow your care team’s guidance.';
