// General English and fitness vocabulary for question matching. It carries no research content: it only
// says which words have no topic, and which everyday and technical words name the same thing.
const words = (text: string): readonly string[] => Object.freeze(text.trim().split(/\s+/));
const groups = (text: string): readonly (readonly string[])[] => Object.freeze(text.trim().split('\n')
  .map(line => Object.freeze(line.split(',').map(member => member.trim()))));

// Function words, speech fillers and conversational framing. They never count for or against an entry.
export const fillerWords = words(`
  a an the what which who whom whose when where why how
  am is are was were be been being do does did doing done have has had having
  can could should would will shall may might must ought cannot
  i me my mine myself we us our ours you your yours yourself he him his she her hers it its they them their theirs
  this that these those there here and or but if then than so as of to in on at by for from with about into onto
  over under up down out off through between around away back again along across per via versus vs like
  don didn doesn isn aren wasn weren won wouldn couldn shouldn hasn haven hadn ain
  dont didnt doesnt isnt arent wasnt wont wouldnt couldnt shouldnt cant im ive whats thats hows theres youre theyre
  um uh uhm er hmm hm oh ah hey hi yeah yep nope okay ok well just really actually basically literally honestly
  kind kinda sort sorta gonna gotta wanna lol please thanks thank
  not no nor never without only also too very quite pretty rather almost even still already yet ever always often
  sometimes usually maybe perhaps probably instead anyway though although because since while until unless whether
  much many more most less least lot lots bit little few several some any all both each every either neither none enough
  something anything nothing everything someone anyone everyone somebody anybody somewhere somehow thing things stuff
  one two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty hundred once twice
  first last next other another same such own else time times
  say says said saying tell told hear heard ask asking talk talking read reading mean means meant
  know knew think thinking thought wonder wondering wondered guess suppose supposed believe seem seems feel feels feeling felt
  want wants wanted need needs needed try trying tried get gets getting got gotten give gives given go goes going gone went
  come comes coming came make makes making made put puts putting take takes taking took keep keeps keeping kept let lets
  look looking looks see seeing seen find found use uses using used happen happens happening start started starting
  help helps helping helped matter matters deal way ways point case reason idea question answer work works working
  good bad better best worse worst worsen great fine nice cool worth real true sure right wrong normal common
  people person folks guy guys kid kids today now lately soon later ago before after during
  different difference compared compare comparing exactly bunch ton tons super totally whole
  barely hardly nearly completely definitely especially specifically certain certainly simply regardless among beyond within depend depends depending
  couple various part parts side end place room type form set sets status
  stay stays follow follows following show shows bring leave turn call pick picking choose choosing build building
  research study studies evidence science scientific proven prove proof data article paper
  myth crazy insane weird funny awesome terrible horrible serious seriously legit embarrassing scared
  wear wears wearing wore respond response
  past recent recently currently outside inside
`);

// Generic training, amount and direction words. Sharing one helps order entries; lacking one says nothing.
export const weakWords = words(`
  increase decrease improve reduce raise lower change affect effect impact influence cause result gain drop
  spike shoot jump surge climb rise fall boost
  add extra additional high higher low big bigger small smaller short shorter long longer quick quicker hard harder easy easier
  heavy heavier light lighter moderate max maximal maximum
  train training trained exercise exercising workout session program routine lift lifting weight gym
  day daily week weekly month year minute hour body adult young old older number level amount
`);

// Naming one of these makes the question about it. An entry that never mentions it cannot answer.
export const subjectGroups = groups(`
  strap, straps, lifting strap, wrist strap
  wrap, wraps, wrist wrap
  belt, belts, lifting belt, weight belt, weightlifting belt, abdominal belt
  sleeve, sleeves, knee sleeve, compression
  shoe, shoes, footwear, sneaker, sneakers
  foam roller, foam roll, foam rolling, massage, massage gun
  protein, whey, protein bar
  creatine
  caffeine, coffee, pre workout, preworkout, energy drink
  amino acid, amino acids, bcaa, eaa, beta alanine, citrulline, collagen
  vitamin, vitamins, mineral, magnesium, iron, zinc, calcium, omega, fish oil
  electrolyte, electrolytes, sodium, salt, potassium
  carb, carbs, carbohydrate, carbohydrates, keto, ketogenic
  alcohol, beer, wine, drunk, hangover
  steroid, steroids, testosterone, hormone therapy
  fasting, fasted, intermittent fasting, skip breakfast
  calorie, calories, caloric, calorie deficit, bulking, cutting, weight loss, lose weight, fat loss, lose fat, burn fat, belly fat
  hydration, hydrate, hydrated, dehydration, dehydrated, water, fluid, fluids, drinking, sweat, sweating, sweaty
  sleep, sleeping, slept, insomnia, nap
  cold water immersion, cold plunge, ice bath, cold shower, cryotherapy
  ice, icing, ice pack
  heat, heat pack, hot, humid, humidity, sauna
  cold, freezing, chilly, frigid
  smoke, smoky, wildfire, wildfires, wildland, air pollution, air quality
  hypoxia, hypoxic, altitude, elevation, mountain, mountains, thin air, air thin, low oxygen, less oxygen
  heart rate, pulse, heart rate zone, vo2, vo2max
  running, run, runner, jog, jogging, sprint, sprinting
  swimming, swim
  rowing, rower
  rest interval, rest period, rest between sets, rest time
  overtraining, burnout, deload
  soreness, sore, doms
  pain, painful, hurt, hurts, hurting, ache, aches, aching, discomfort
  injury, injured, injuries, tear, torn, sprain, strain, tendinitis, tendonitis, tendinopathy, fracture, rehab
  click, clicking, clicks, pop, popping, crack, cracking
  numb, numbness, tingling, swelling, swollen, dizzy, dizziness, faint, fainting, nausea, headache
  hernia, arthritis, osteoporosis, asthma, stroke, cancer, epilepsy
  diabetes, diabetic, prediabetes
  heart disease, heart attack, hypertension, chest pain
  depression, depressed
  pregnancy, pregnant, trimester
  postpartum, postnatal, baby, childbirth, birth, after having kid, mommy
  diastasis, ab separation, abdominal separation, separation, ab gap
  menopause, menopausal, postmenopausal, perimenopause, perimenopausal, through the change, change of life
  incontinence, urinary, urine, leak, leaks, leaking, leakage, pee, peeing, bladder
  anxiety, anxious, worry, worrying, worried, nerves, nervous, calm
`);

// Different wordings of one topic. A word may appear in more than one group.
export const topicGroups = groups(`
  abdomen, abdominal, abdominals, abs, ab, stomach, belly, tummy, gut, core, midsection
  waist, waistline, belly, midsection
  quadriceps, quadricep, quad, quads, rectus femoris, vastus, front thigh
  hamstring, hamstrings, hammy, hammies, back thigh
  calf, calves, gastrocnemius, soleus, plantar flexor
  ankle, dorsiflexion
  lower back, low back, erector spinae, lumbar, back muscle
  glute, glutes, gluteal, buttock, butt
  chest, pec, pecs, pectoral, pectorals
  shoulder, deltoid, delts
  lung, lungs, pulmonary, spirometry, lung function, breathing test
  deadlift, deadlifting, deads
  squat, squatting
  bench press, bench, benching
  leg press, double leg press
  leg extension, knee extension
  curl up, crunch, sit up, situp
  powerlifting, powerlifter, powerlift
  resistance training, resistance exercise, strength training, strength program, weight training, weight lifting, weightlifting, lifting weights, hitting weights, pumping iron
  strength, strong, stronger, strengthen, weak, weaker, weakness, hurt strength, lose strength
  power, powerful, explosive
  velocity, speed, fast, faster, slow, slower
  exertion, effort, rpe, grind
  barbell, bar
  movement, move, moving, motion
  fatigue, tired, tiring, tiredness
  grip, gripping, handgrip
  secure, security, solid, stable, stability, steady, steadier, support
  balance, steady, steadier, unsteady
  comfort, comfortable, uncomfortable, discomfort
  hypertrophy, hypertrophic, muscle growth, growth, grow, muscle size, build muscle, more muscle, extra muscle, muscle mass, muscle gain, lean mass, pack muscle
  fat free mass, ffm, lean mass, lean tissue, muscle mass, muscle gain, build muscle, more muscle, extra muscle
  body fat, fat, adipose, subcutaneous, body composition
  activation, activate, active muscle, emg, electromyography, recruitment, feel burn, muscle working
  co activation, coactivation, co contraction, cocontraction
  order, sequence, shuffle, rearrange, stick to plan
  periodization, undulating, flexible order, order choice, workout order, pick workout, choose workout, order workouts, weekly workout, weekly schedule, heavy day, light day
  low impact, joint friendly, easy on joints, gentle on joints
  intensity, intense, vigorous, gentle, gently
  stretch, stretching, stretched
  flexibility, extensibility, mobility, range motion, rom, limber, reach further, more range
  stiffness, stiff, tight, tightness, tighten, loose, loosen, passive properties
  tolerance, tolerate, put up with, get used to
  detraining, stop, stopped, stopping, quit, quitting, lose, lost, losing
  breathing, breath, breathe, respiratory, respiration, ventilation, huff, puff, inhale
  hold breath, breath holding, breathholding, valsalva, held breath
  exhale, exhalation, expiration, breathing out
  blood pressure, arterial pressure, bp
  abdominal pressure, intraabdominal pressure, pressure abdomen, pressure gut, pressure stomach, pressure belly
  glucose, blood sugar, blood glucose, sugar, glycemic
  eccentric, negatives
  cycling, cycle, bike, biking, bicycle
  cardio, aerobic, aerobics, hiit
  walk, walking, walked, treadmill
  sitting, sit, seated, sedentary, desk
  break, breaks, get up, get off butt
  supplement, supplementation, supplementing, powder, shake
  intake, eat, eating, diet, dietary, food
  measure, measuring, measured, measurement, tape
  self measured, measure myself, measuring my, at home
  skinfold, caliper, pinch, pinch test
  circumference, girth
  technician, observer, tester, trainer
  reliability, reliable, repeatability, repeatable, consistent, consistency, accurate, accuracy, validity, valid, trust, trustworthy, error, tem, sem, icc, different number
  estimate, estimation, predict, prediction, calculate
  perturbation, stumble, trip, unexpected, unpredictable, sudden
  women, woman, female, lady, ladies, girl, mom, mother
  beginner, novice, untrained
`);
