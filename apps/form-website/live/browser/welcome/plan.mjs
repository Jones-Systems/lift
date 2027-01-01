import { figure } from './figure.mjs';
import { civil, schedulePath } from '../training/calendar.mjs';
import { escape as h } from '../training/charts.mjs';

export const goals = {
  stronger: 'Get stronger', 'build-muscle': 'Build muscle',
  independent: 'Stay independent', 'keep-up-family': 'Keep up with family',
};
export const equipment = {
  bodyweight: 'Body weight', dumbbells: 'Dumbbells', bands: 'Resistance bands',
  barbell: 'Barbell', machines: 'Gym machines',
};
export const experience = { new: 'Just starting', returning: 'Coming back', regular: 'Training regularly' };

export function labels(values, options) {
  return values.map(key => Object.hasOwn(options, key) ? options[key] : 'Other').join(', ');
}

export function movement(history) {
  try {
    const value = JSON.parse(history);
    if (value?.format === 'form.injury.v1' && Array.isArray(value.areas) && typeof value.note === 'string')
      return value;
  } catch {
    // Earlier versions saved plain notes.
  }
  return { format: 'form.injury.v1', areas: [], worsening: null, note: history || '' };
}

// True when starter plans will decline. An older app may leave "no" behind after the details were cleared.
export function movementNoted(history) {
  const { areas, note, worsening } = movement(history);
  return Boolean(areas.length || note || (worsening && worsening !== 'no'));
}

export function annualTime(days, minutes) {
  const count = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][days];
  return `${count} ${minutes}-minute session${days === 1 ? '' : 's'} a week is about ${Math.round(days * minutes * 52 / 60)} hours a year.`;
}

export function resumeStep(draft, profile) {
  const { answers, preferences, step } = draft;
  if (draft.status === 'completed') return 'build';
  if (step === 'welcome' && !draft.revision) return 'welcome';
  if (!answers.goals?.length || step === 'goals') return 'goals';
  const person = { ...profile, ...answers };
  if (!person.name || !person.trainingBackground || !person.age || step === 'background') return 'background';
  if (!preferences.trainingDaysPerWeek || !preferences.sessionMinutes) return 'time';
  if (!preferences.equipment?.length || step === 'preferences') return 'equipment';
  if (step === 'injuries' || !Object.hasOwn(answers, 'injuryHistory')) return 'injuries';
  return 'review';
}

// The server scopes keys to accounts. Confirming the same revisions from
// two devices must return the same receipt, even after a lost response.
export async function firstWeek(ctx, onDetails) {
  const { api, signal, hasFormPlus, createFirstPlan } = ctx;
  if (!hasFormPlus) return null;
  const read = async () => (await api.get('/v1/plans', { signal })).items;
  let plans = await read();
  if (!plans.length) {
    const saved = await api.get('/v1/me', { signal });
    signal.throwIfAborted();
    if (saved.accountId !== ctx.me.accountId || saved.onboarding.status !== 'completed') throw new Error();
    const { profile, preferences } = saved;
    onDetails(profile, preferences);
    const body = { profileRevision: profile.revision, preferencesRevision: preferences.revision, workouts: 'rotation-v1' };
    const receipt = await createFirstPlan(body, { idempotencyKey: `web.rotation-v1.${profile.revision}.${preferences.revision}` });
    signal.throwIfAborted();
    plans = await read();
    if (!plans.some(p => p.id === receipt.plan.id)) throw new Error('Plan not found');
  }
  const active = plans.filter(p => !p.archived);
  if (!active.length) return { plans: [] };
  const zone = ctx.me.preferences.zone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const date = civil(Date.now(), zone);
  const [{ items }, schedule] = await Promise.all([
    api.get('/v1/exercises', { signal }),
    api.get(schedulePath(date, date, zone), { signal }).catch(() => null),
  ]);
  const names = new Map(items.map(item => [item.id, item.name]));
  const rotation = schedule && weeklyRotation(schedule, active);
  // Workout Ready prefers today's scheduled plan, then the first active plan in server order.
  const today = rotation ? null : schedule?.days.find(day => day.date === date && day.status === 'planned');
  const index = active.findIndex(plan => plan.id === today?.planId);
  if (index > 0) active.unshift(...active.splice(index, 1));
  return { plans: active, names, schedule, rotation };
}

// Until a week is saved, the server suggests one plan on every training day. When setup made several
// workouts, give each of those days its own. Start with the workout that opens first, on the next
// training day. Plans the person made or edited themselves are never arranged for them.
export function weeklyRotation(schedule, active) {
  const places = active.map(plan => {
    const [, place, count] = /^starter-w(\d)of(\d)-/.exec(plan.items[0]?.id) ?? [];
    return Number(count) === active.length ? Number(place) : 0;
  });
  if (!schedule.derived || active.length < 2 || !schedule.template.length ||
      new Set(places).size !== active.length || places.includes(0)) return null;
  const ordered = [...active].sort((a, b) => places[active.indexOf(a)] - places[active.indexOf(b)]);
  const start = ordered.indexOf(active[0]), weekday = new Date(schedule.today + 'T12:00:00Z').getUTCDay() || 7;
  const days = schedule.template.map(entry => entry.weekday).sort((a, b) => a - b);
  const upcoming = [...days.filter(day => day >= weekday), ...days.filter(day => day < weekday)];
  return upcoming.map((day, i) => ({ weekday: day, planId: ordered[(start + i) % ordered.length].id }))
    .sort((a, b) => a.weekday - b.weekday);
}

export function saveRotation({ api, signal }, { schedule, rotation }, idempotencyKey) {
  return api.put('/v1/schedule/template?include=sessions', { expectedRevision: schedule.revision, zone: schedule.zone,
    template: rotation, effectiveFrom: schedule.today }, { signal, idempotencyKey });
}

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
function weekCalendar({ plans, schedule, rotation }) {
  const template = rotation ?? schedule?.template ?? [];
  if (!template.length) return `<p>${schedule ? 'No training days are planned yet.' : 'We couldn’t load your training days.'}
    <a class="link" href="/app/calendar/">Open calendar</a></p>`;
  const used = plans.filter(plan => template.some(entry => entry.planId === plan.id));
  const cells = weekdays.map((day, i) => {
    const plan = plans.find(({ id }) => id === template.find(entry => entry.weekday === i + 1)?.planId);
    return `<li><span aria-hidden="true">${day.slice(0, 3)}<b>${plan ? used.indexOf(plan) + 1 : '–'}</b></span>
      <span class="sr">${day}: ${plan ? h(plan.name) : 'open'}</span></li>`;
  }).join('');
  return `<ol class="welcome-week">${cells}</ol>
    <p class="t-meta" aria-hidden="true">${used.map((plan, i) => `${i + 1} ${h(plan.name)}`).join(' · ')}</p>`;
}

export function reveal(week, person, prefs) {
  const { plans, names, schedule, rotation } = week;
  if (!plans.length) return `<h1 class="t-section">Your plans are archived</h1>
    <p>You can duplicate a previous plan or make a new one.</p><a class="link" href="/app/plans/">View plans</a>`;
  const first = plans[0], days = prefs.trainingDaysPerWeek;
  const planned = (rotation ?? schedule?.template ?? []).length;
  const goalList = new Intl.ListFormat('en').format((person.goals ?? []).map(key => labels([key], goals).toLowerCase()));
  const because = [
    person.goals?.length && `you want to ${goalList}, you’ll revisit the same movements to track your strength.`,
    days !== planned ? '' : days === 7 ? 'you have time every day, you can choose which days to train.' : days && `you have ${days} ${days === 1 ? 'day' : 'days'} a week, we’ve left the other days open.`,
    prefs.sessionMinutes >= first.minutes && `you set aside ${prefs.sessionMinutes} minutes, your first workout fits in about ${first.minutes} minutes.`,
    prefs.equipment?.length && `you have ${labels(prefs.equipment, equipment).toLowerCase()}, check the movements against what’s nearby.`,
  ].filter(Boolean).slice(0, 3);
  return `<div class="welcome-copy"><h1 class="t-page">Your week is ready.</h1>
    <p class="t-lede">${rotation ? 'We’ll save this as your weekly schedule. You can change the days any time in Calendar.'
      : 'These are the training days in your calendar. You can change them any time.'}</p>
    ${weekCalendar(week)}
    <ul class="welcome-reasons">${because.map(line => `<li><b>Because you said</b> ${h(line)}</li>`).join('')}</ul>
    <p role="alert"></p>
    <div class="welcome-actions"><button class="btn" data-ready>${rotation ? 'Save my week and see my first workout' : 'See my first workout'}</button>
    <a class="link" href="/app/${rotation ? 'plans' : 'calendar'}/">Change something</a></div></div>
    <section class="welcome-sheet"><p class="t-meta">First workout · ${h(first.minutes)} min</p>
    <h2 class="t-card">${h(first.name)}</h2>
    <ul class="welcome-moves">${first.items.map((item, i) => `<li><b>${figure(item.exerciseId, i + 1)}</b>
      <span>${h(names.get(item.exerciseId) ?? 'Exercise')}<small class="t-meta">${h(item.setTarget)} × ${h(item.repMin)}–${h(item.repMax)} reps</small></span></li>`).join('')}</ul>
    ${plans.length > 1 ? `<p class="t-meta">Then ${plans.slice(1).map(p => h(p.name)).join(', ')}</p>` : ''}</section>`;
}
