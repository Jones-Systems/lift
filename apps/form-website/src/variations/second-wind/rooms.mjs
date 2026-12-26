const shapes = [
  ['Time', 'How long you have', 'The number of sets, and whether the finisher happens today or moves to another day.', 'Which movement patterns you train.'],
  ['Equipment', 'What is within reach', 'Which version of each movement you do: machine, dumbbell or bodyweight.', 'The order of the session and what it is for.'],
  ['The day itself', 'How you are arriving', 'Whether today is a strength day or a calmer mobility day.', 'The shape of your week. Strength moves, it does not disappear.']
];

const returns = [
  ['everyday-strength', 'After a long break', 'It has been months, or years. A shorter session, a change of equipment, a week that looks different: see how a plan could stay understandable.'],
  ['movement-after-weight-loss', 'After weight loss', 'A changed body can make old plans feel out of date. Explore a new routine and better questions. No weight or clinical results are promised.'],
  ['returning-to-movement', 'After illness or injury', 'Your clinician’s guidance comes first. Form does not replace care or judge readiness. It is being built to keep clearance notes and context clear.']
];

export const rooms = () => `<section class="sw-shapes v-container" aria-labelledby="sw-shapes-title">
      <header class="sw-section-head"><p class="sw-kicker">Nothing hidden</p><h2 id="sw-shapes-title">Three things shape a session. You can see all of them.</h2></header>
      <div class="sw-shape-table" role="table" aria-label="What shapes a session">
        <div class="sw-shape-row sw-shape-labels" role="row"><span role="columnheader">You tell Form</span><span role="columnheader">Form adjusts</span><span role="columnheader">Form keeps</span></div>
        ${shapes.map(([name, hint, adjusts, keeps]) => `<div class="sw-shape-row" role="row"><div role="cell"><h3>${name}</h3><p>${hint}</p></div><p role="cell"><span class="sw-cell-label">Form adjusts</span>${adjusts}</p><p role="cell"><span class="sw-cell-label">Form keeps</span>${keeps}</p></div>`).join('')}
      </div>
      <p class="sw-fine">This describes the intended experience. Personalized recommendations are not available in this preview.</p>
    </section>

    <section class="sw-returns" aria-labelledby="sw-returns-title"><div class="v-container">
      <header class="sw-section-head"><p class="sw-kicker">Starting points</p><h2 id="sw-returns-title">Wherever you are coming back from.</h2></header>
      <div class="sw-return-list">${returns.map(([id, name, text], index) => `<a class="sw-return" href="/variations/second-wind/use-cases/${id}/"><span class="sw-return-number">${index + 1}</span><h3>${name}</h3><p>${text}</p><span class="sw-return-more">Read this starting point</span></a>`).join('')}</div>
    </div></section>`;
