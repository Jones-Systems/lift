import {escapeHtml, safeHref} from '../shell.mjs';
import {kit} from '../variation-kit.mjs';

const rhythm = [['Arrive', 'Sit or lie down. Let the breath slow before anything else.'], ['Soften', 'Spine first, then hips, then shoulders. Small range, no forcing.'], ['Move', 'Circles, reaches and a supported hold, at a pace you could talk through.'], ['Rest', 'Finish quiet. Leave one line about how it felt for next time.']];

export function renderVariant({demo, articles = []}) {
  const stories = articles.map(item => ({href: escapeHtml(safeHref(item.href)), title: escapeHtml(item.title), description: escapeHtml(item.description)}));
  return `<div class="st-page">
    <section class="st-hero v-container" aria-labelledby="st-title">
      <div class="st-hero-copy">
        <p class="st-kicker">Form, on a quieter day</p>
        <h1 id="st-title">Be still. <em>Then move.</em></h1>
        <p class="st-lede">Some days ask for strength. Some ask for something slower. Form is being built to hear the difference, and to change the session without losing the week.</p>
        <a class="st-link" href="#conversation">See a session change in conversation</a>
      </div>
      <div class="st-breath" data-breath data-phase="rest">
        <div class="st-orb" aria-hidden="true"><span class="st-orb-halo"></span><span class="st-orb-ring"></span><span class="st-orb-core"></span></div>
        <div class="st-breath-text"><p class="st-breath-phase" data-breath-phase role="status" aria-live="polite">In for four. Out for six.</p><p class="st-breath-count" data-breath-count></p><ol class="st-breath-dots" aria-hidden="true"><li></li><li></li><li></li><li></li><li></li></ol></div>
        <button type="button" class="st-breath-toggle" data-breath-toggle aria-pressed="false">Begin five slow breaths</button>
        <p class="st-fine">A simple pacing aid, not breathing instruction. With reduced motion on, the words change and the circle stays still.</p>
      </div>
    </section>

    <section class="st-rhythm v-container" aria-labelledby="st-rhythm-title">
      <h2 id="st-rhythm-title" class="st-sr">The rhythm of a mobility session</h2>
      <ol class="st-rhythm-list">${rhythm.map(([name, text], index) => `<li><span class="st-rhythm-count">${index + 1}</span><h3>${name}</h3><p>${text}</p></li>`).join('')}</ol>
    </section>

    <section class="st-conversation" id="conversation" aria-labelledby="st-conversation-title" ${kit.scope()}>
      <div class="v-container st-conversation-grid">
        <div class="st-chapter st-chapter-first">
          <p class="st-kicker">In conversation</p>
          <h2 id="st-conversation-title">Say how you are arriving. Watch the session listen.</h2>
          <p>Tap a reply in the phone. The session above the messages changes as you go, and every change can be explained or undone.</p>
          <p class="st-fine">The replies and answers are written examples. Nothing is recorded.</p>
        </div>
        <aside class="st-phone-rail" aria-label="Example conversation with a session preview">${kit.phone()}</aside>
        <div class="st-chapter">
          <p class="st-kicker">The calm swap</p>
          <h2>Not a strength day? Trade it, keep the week.</h2>
          <p>Switch today between strength and mobility. The phone follows, and the ledger shows what stayed the same.</p>
          <div class="st-swap">${kit.mode({legend: 'Today is for'})}${kit.minutes({legend: 'For about'})}</div>
          ${kit.status('Today’s example is 35 minutes of strength. Choose mobility to trade it.')}
          ${kit.ledger({level: 3})}
          <div class="st-swap-foot">${kit.undo({label: 'Undo the last change'})}${kit.reset({label: 'Start over'})}</div>
        </div>
        <div class="st-chapter">
          <p class="st-kicker">The session itself</p>
          <h2>One thing at a time, each with its own space.</h2>
          <article class="st-session" aria-label="Example session, in order">${kit.heading({level: 3})}<div class="st-session-timeline">${kit.timeline({both: true})}</div>${kit.blocks()}</article>
          <p class="st-fine">A fictional example. Not exercise instruction or a personal plan.</p>
        </div>
      </div>
    </section>

    <section class="st-quiet v-container" aria-labelledby="st-quiet-title">
      <h2 id="st-quiet-title">Quiet is part of the plan.</h2>
      <div class="st-quiet-body"><p>A calmer day is not a missed day. In the experience Form is working toward, trading a session keeps its place in the week, and the reason travels with it, so next Wednesday starts from what actually happened.</p><a class="st-link" href="/variations/still/how-it-works/">How Form is intended to work</a></div>
    </section>

    <section class="st-workspace" aria-labelledby="st-workspace-title"><div class="v-container st-workspace-grid"><div><p class="st-kicker">The whole picture</p><h2 id="st-workspace-title">Today, the plan, the workout, the record.</h2><p>The rest of Form, as a working example. Change a duration, mark a set, read a written answer.</p><a class="st-link" href="/variations/still/use-cases/">Find your starting point</a></div><div id="demo">${demo}</div></div></section>

    <section class="st-journal v-container" aria-labelledby="st-journal-title">
      <header class="st-journal-head"><div><p class="st-kicker">The Form journal</p><h2 id="st-journal-title">Slow reading.</h2></div><a class="st-link" href="/variations/still/journal/">All articles</a></header>
      <ol class="st-articles">${stories.map((story, index) => `<li><a href="${story.href}"><span class="st-article-count">${index + 1}</span><h3>${story.title}</h3><p>${story.description}</p></a></li>`).join('')}</ol>
    </section>

    <section class="st-closing v-container" aria-labelledby="st-closing-title"><h2 id="st-closing-title">Take a breath. <em>Look around.</em></h2><p>No account is needed. Real memberships are not open yet.</p><a class="v-button" href="#conversation">Open the conversation</a></section>
  </div>`;
}
