import { escape as h } from '../training/charts.mjs';
import { annualTime, equipment, experience, firstWeek, goals, labels, movement, movementNoted, resumeStep, reveal, saveRotation } from './plan.mjs';

const path = '/v1/me/onboarding';
const steps = ['welcome', 'goals', 'background', 'time', 'equipment', 'injuries', 'review'];
const reasons = {
  stronger: 'You’ll revisit familiar lifts so you can see when you’re ready for another rep.',
  'build-muscle': 'You’ll get sets and rep ranges for each lift, with a record of what you did last time.',
  independent: 'We’ll start with everyday movements, like sitting down and standing up.',
  'keep-up-family': 'You can fit short sessions around the people who count on you.',
};

function checks(name, choices, selected) {
  return Object.entries(choices).map(([key, text]) =>
    `<label class="welcome-choice"><input type="checkbox" name="${name}" value="${key}" ${selected.includes(key) ? 'checked' : ''}>${text}</label>`).join('');
}

function question(step, person, prefs) {
  const history = movement(person.injuryHistory);
  switch (step) {
    case 'welcome': return ['Let’s make room for strength.', `<p class="t-lede">Start with the time and equipment you have. We’ll put together a week you can try, one workout at a time.</p>
      <p>We save each step as you go. You can change your answers before you finish.</p>`, 'Build my first plan'];
    case 'goals': return ['What are you here for?', `<fieldset><legend>Choose any, up to three.</legend>
      ${checks('goals', goals, person.goals)}</fieldset>`];
    case 'background': return ['A starting point that fits.', `<p class="t-lede">${person.goals.map(key => Object.hasOwn(reasons, key) ? reasons[key] : '').join(' ')}</p>
      ${person.name ? '' : '<label>Display name<input name="name" maxlength="100" required></label>'}
      <label>Age in years<input name="age" type="number" min="18" max="120" value="${h(person.age)}" required>
      <small class="t-meta">Starter plans are for adults 18 and over.</small></label>
      <label>Where are you with strength training?<select name="background" required>
      <option value="">Choose one</option>${Object.entries(experience).map(([key, label]) =>
        `<option value="${key}" ${key === person.trainingBackground ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`];
    case 'time': return ['What fits your week?', `<label>Days per week<select name="days">${[1,2,3,4,5,6,7].map(n =>
      `<option ${n === prefs.trainingDaysPerWeek ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Minutes per session<input type="number" min="5" max="180" name="minutes" required value="${h(prefs.sessionMinutes)}"></label>
      <output class="t-lede"></output>`];
    case 'equipment': return ['What do you have handy?', `<fieldset><legend>Choose everything you can use.</legend>
      ${checks('equipment', equipment, prefs.equipment)}</fieldset>`];
    case 'injuries': return ['Anything to work around?', `<p>Movement or joint notes are optional. Form doesn’t diagnose conditions. Starter plans can’t adapt to movement limits yet. If you add a note, you’ll choose your own exercises instead.</p>
      ${history.areas.length || history.worsening ? '<p>Your earlier movement answers will stay on file.</p>' : ''}
      <label>Movement notes (optional)<textarea name="note" rows="3" maxlength="600">${h(history.note)}</textarea></label>
      <p class="t-meta">Continue with a blank note if there’s nothing to work around. You can also skip this question, but a starter plan needs an answer.</p>`,
      'Continue'];
    case 'review': return ['How we build your plan', `<p class="t-lede">Form uses a library of exercises and starter routines. Your goals and experience guide the mix of movements.</p>
      <p>We match exercises to your equipment and fit sets into the time you have. You’ll see the workout before you start.</p>
      <p>${h(labels(person.goals, goals))} · ${h(prefs.trainingDaysPerWeek)} days a week · ${h(prefs.sessionMinutes)} minutes · ${h(labels(prefs.equipment, equipment))}</p>`, 'Build my plan'];
  }
}

function changes(step, form, person, skip) {
  const data = new FormData(form);
  switch (step) {
    case 'goals': return { answers: { goals: data.getAll('goals') } };
    case 'background': return { answers: { age: Number(data.get('age')), trainingBackground: data.get('background'),
      ...(data.has('name') ? { name: data.get('name').trim() } : {}) } };
    case 'time': return { preferences: { trainingDaysPerWeek: Number(data.get('days')), sessionMinutes: Number(data.get('minutes')) } };
    case 'equipment': return { preferences: { equipment: data.getAll('equipment') } };
    case 'injuries': return { answers: { injuryHistory: skip ? '' :
      JSON.stringify({ ...movement(person.injuryHistory), note: data.get('note').trim() }) } };
    default: return {};
  }
}

function updateSheet(root, person, prefs) {
  const history = movement(person.injuryHistory);
  const rows = [
    ['Goals', labels(person.goals ?? [], goals)],
    ['Days a week', prefs.trainingDaysPerWeek],
    ['Session', prefs.sessionMinutes && `${prefs.sessionMinutes} min`],
    ['Equipment', labels(prefs.equipment ?? [], equipment)],
    ['Movement', person.injuryHistory === undefined ? '' : !person.injuryHistory ? 'Skipped' :
      history.note || history.areas.length || history.worsening ? 'Notes added' : 'No limits noted'],
  ];
  root.querySelector('.welcome-summary').textContent = `Your plan, ${rows.filter(([, value]) => value).length} of 5 filled in`;
  root.querySelector('dl').innerHTML = rows.map(([title, value]) =>
    `<div><dt class="t-meta">${title}</dt><dd>${h(value || 'To decide')}</dd></div>`).join('');
}

export async function mountWelcomeView(root, ctx) {
  const { api, signal, me } = ctx;
  let draft, person, prefs, busy = false;
  root.className = 'welcome';
  root.innerHTML = '<p role="status">Opening your plan…</p>';
  function show(content) {
    root.innerHTML = content;
    const title = root.querySelector('h1');
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    root.scrollIntoView({ block: 'nearest' });
  }
  function handoff() {
    show(`<div class="welcome-copy"><h1 class="t-section">Your answers are saved.</h1>
      <p>${movementNoted(person?.injuryHistory)
        ? 'Starter plans can’t account for your movement notes yet. With Form Plus you can choose your own exercises and make your own plan. Choose a membership or redeem a promo code.'
        : 'Building your first workout takes Form Plus. Choose a membership or redeem a promo code. You’ll come right back here to build your plan.'}</p>
      <button class="btn" data-unlock>Membership and promo codes</button>
      <a href="/app/welcome/">I’ve unlocked Form Plus</a></div>`);
    root.querySelector('[data-unlock]').onclick = () => ctx.hasFormPlus
      ? location.assign('/account/#promo') : ctx.createFirstPlan({});
  }
  function declined({ detail }) {
    const limits = movementNoted(person?.injuryHistory);
    show(`<div class="welcome-copy"><h1 class="t-section">${limits ? 'Let’s build this one your way.' : 'A starter plan doesn’t fit your answers yet.'}</h1>
      <p class="t-lede">${h(detail || 'Check your goals, equipment and time.')}</p>
      <p>Your answers are saved. ${limits ? 'Choose movements that suit you. If a clinician gave you limits, follow them.'
        : 'Change an answer and try again, or choose your own exercises.'}</p>
      <div class="welcome-actions"><a class="btn${limits ? '' : ' btn--quiet'}" href="/app/plans/">Make my own plan</a>
      <button class="btn${limits ? ' btn--quiet' : ''}" data-edit>Change my answers</button></div>
      <a class="link" href="/app/exercises/">Look through the exercises</a></div>`);
    root.querySelector('[data-edit]').onclick = () => draw(limits || !person?.injuryHistory ? 'injuries' : 'goals');
  }
  async function openWeek() {
    try {
      const week = await firstWeek(ctx, (profile, preferences) => {
        person = profile;
        prefs = preferences;
      });
      signal.throwIfAborted();
      if (week) {
        show(reveal(week, person, prefs));
        const ready = root.querySelector('[data-ready]');
        const note = root.querySelector('[role=alert]'), key = crypto.randomUUID();
        if (ready) ready.onclick = async () => {
          if (ready.disabled) return;
          if (week.rotation) {
            ready.disabled = true;
            note.textContent = 'Saving your weekly schedule…';
            try {
              await saveRotation(ctx, week, key);
            } catch (error) {
              if (signal.aborted) return;
              ready.disabled = false;
              note.innerHTML = `${error.status === 409 ? 'Your schedule changed elsewhere.' : 'We couldn’t confirm your weekly schedule.'}
                <a href="/app/welcome/">Check it again</a> or <a href="/app/workouts/">see your workouts</a>.`;
              return;
            }
            signal.throwIfAborted();
          }
          return ctx.navigate('workouts');
        };
      } else handoff();
    } catch (error) {
      if (signal.aborted) return;
      if (error.status === 402) handoff();
      else if (error.status === 422) declined(error);
      else {
        show(`<div class="welcome-copy"><h1 class="t-section">We couldn't build your plan yet. Your answers are saved.</h1>
          <a class="link" href="/app/welcome/">Try again</a><button class="btn btn--quiet" data-edit>Change something</button></div>`);
        root.querySelector('[data-edit]').onclick = () => draw('goals');
      }
    }
  }

  function draw(step) {
    const index = steps.indexOf(step);
    const [title, body, button = 'Continue'] = question(step, person, prefs);
    show(`<form class="welcome-copy">
      <h1 class="t-section">${title}</h1>${body}<p role="alert"></p>
      <div class="welcome-summary" role="status"></div>
      <div class="welcome-actions"><button class="btn">${button}</button>
      ${index ? '<button class="btn btn--quiet" type="button" data-back>Back</button>' : ''}
      ${step === 'injuries' && !person.injuryHistory ? '<button class="btn btn--quiet" data-skip>Skip</button>' : ''}</div></form>
      <aside class="welcome-sheet"><h2 class="t-card">Your plan</h2><dl></dl></aside>`);
    const form = root.querySelector('form'), alert = form.querySelector('[role=alert]');
    const completed = draft.status === 'completed';
    const back = form.querySelector('[data-back]');
    if (back) back.onclick = () => { if (!busy) draw(steps[index - 1]); };
    form.oninput = () => {
      const patch = changes(step, form, person, false);
      const answers = { ...(completed ? person : draft.answers), ...patch.answers };
      const schedule = { ...(completed ? prefs : draft.preferences), ...patch.preferences };
      if (step === 'time') form.querySelector('output').textContent = form.elements.minutes.validity.valid
        ? annualTime(schedule.trainingDaysPerWeek, schedule.sessionMinutes) : '';
      if (step === 'injuries' && !person.injuryHistory) {
        const typed = Boolean(form.elements.note.value.trim());
        form.querySelector('[data-skip]').hidden = typed;
        if (!typed) delete answers.injuryHistory;
      }
      updateSheet(root, answers, schedule);
      alert.textContent = '';
    };
    form.oninput();
    form.onsubmit = async event => {
      event.preventDefault();
      if (busy) return;
      const patch = changes(step, form, person, event.submitter?.hasAttribute('data-skip'));
      if (step === 'goals' && (!patch.answers.goals.length || patch.answers.goals.length > 3)) {
        alert.textContent = 'Choose one to three goals.'; return;
      }
      if (step === 'equipment' && !patch.preferences.equipment.length) {
        alert.textContent = 'Choose at least one option, including body weight if you have no equipment.'; return;
      }
      busy = form.inert = true;
      alert.textContent = step === 'review' ? 'Preparing your plan…' : 'Saving…';
      try {
        if (step === 'review') {
          if (!completed) draft = await api.post(path + '/complete', { expectedRevision: draft.revision }, { signal });
          signal.throwIfAborted();
          await openWeek();
          return;
        }
        const next = steps[index + 1];
        if (completed) {
          if (patch.answers) person = await api.patch('/v1/me/profile', { ...patch.answers, expectedRevision: person.revision }, { signal });
          if (patch.preferences) prefs = await api.patch('/v1/me/preferences', { ...patch.preferences, expectedRevision: prefs.revision }, { signal });
        } else {
          draft = await api.patch(path, { ...patch, step: ['time', 'equipment'].includes(next) ? 'preferences' : next,
            expectedRevision: draft.revision }, { signal });
          person = { ...me.profile, ...draft.answers };
          prefs = { ...me.preferences, ...draft.preferences };
        }
        signal.throwIfAborted();
        draw(next);
      } catch (error) {
        if (!signal.aborted) alert.innerHTML = `${error.status === 409 ? 'Your answers changed elsewhere.' : 'We couldn’t confirm that save.'}
          <a href="/app/welcome/">Reload your saved answers</a>`;
      } finally { busy = form.inert = false; }
    };
  }
  try {
    draft = await api.get(path, { signal });
    signal.throwIfAborted();
    const step = resumeStep(draft, me.profile);
    person = step === 'build' ? me.profile : { ...me.profile, ...draft.answers };
    prefs = step === 'build' ? me.preferences : { ...me.preferences, ...draft.preferences };
    // A plan can exist before setup is finished. The remaining questions still come first.
    if (step === 'build') await openWeek();
    else draw(step);
  } catch {
    if (!signal.aborted) show('<div><h1 class="t-card">We couldn’t load your answers.</h1><a href="/app/welcome/">Try again</a></div>');
  }
}
