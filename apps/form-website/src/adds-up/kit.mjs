import {escapeHtml as esc} from '../shell.mjs';
import {OFTEN, MINUTES, oftenText} from '../../public/adds-up-model.mjs';

/** The page around each version. Every address is relative, so the site also works from a subfolder. */
export function addsUpPage({id, title, description, themeColor, body, scripts = []}) {
  const assets = '../../assets/';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="${esc(themeColor)}"><meta name="description" content="${esc(description)}"><title>${esc(title)} · form</title><link rel="stylesheet" href="${assets}adds-up.css"><link rel="stylesheet" href="${assets}adds-up-${id}.css"></head><body class="au au-${id}"><a class="au-skip" href="#main">Skip to content</a><header class="au-header"><a class="au-mark" href="../../" aria-label="form, home">form</a></header><main id="main">${body}</main><footer class="au-footer"><p><span class="au-mark">form</span> is a strength and movement app, still in development. The choices you make on this page stay on this page. They are not saved or sent.</p></footer>${[`adds-up-${id}.mjs`, ...scripts].map(src => `<script type="module" src="${assets}${src}"></script>`).join('')}</body></html>`;
}

const minus = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M6 12h12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const plus = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M6 12h12M12 6v12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const undoIcon = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><path d="M7.5 4.5 3.5 8.5l4 4M4 8.5h7.5a4.5 4.5 0 0 1 0 9H8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const icons = {minus, plus, undo: undoIcon};

/**
 * A value with one large button either side. `field` names the choice it changes;
 * adds-up-controls.mjs makes every stepper on a page work and keeps copies in step.
 */
export const stepper = ({field, label, value, less, more, atStart = false, atEnd = false}) => `<span class="au-step" role="group" aria-label="${esc(label)}" data-step="${esc(field)}"><button type="button" data-by="-1" aria-label="${esc(less)}"${atStart ? ' aria-disabled="true"' : ''}>${minus}</button><output data-value="${esc(field)}">${esc(value)}</output><button type="button" data-by="1" aria-label="${esc(more)}"${atEnd ? ' aria-disabled="true"' : ''}>${plus}</button></span>`;
export const oftenStepper = often => stepper({field: 'often', label: 'How often', value: oftenText(often), less: 'Fewer sessions', more: 'More sessions', atStart: often === OFTEN[0], atEnd: often === OFTEN.at(-1)});
export const minutesStepper = minutes => stepper({field: 'minutes', label: 'Minutes each time', value: `${minutes} minutes`, less: 'Shorter sessions', more: 'Longer sessions', atStart: minutes === MINUTES[0], atEnd: minutes === MINUTES.at(-1)});

/** What the last change did, with Undo beside it. Place it next to the control it answers. */
export const changeLine = (text = '', fields = '') => `<p class="au-change"${fields ? ` data-for="${esc(fields)}"` : ''}><span role="status" data-change>${esc(text)}</span><button type="button" class="au-undo" data-undo hidden>${undoIcon}<span>Undo</span></button></p>`;

/** One phone, showing how the same idea could live on the app's Progress page. */
export const phone = ({label = 'form on a phone, Progress page', screen}) => `<div class="au-phone" role="group" aria-label="${esc(label)}"><div class="au-phone-screen"><p class="au-phone-title">Progress</p>${screen}</div></div>`;

/** Every health statement on the three pages comes from this list, with its source and the kind of study. */
export const FACTS = {
  start: {
    text: 'Any amount of physical activity is better than none, and all of it counts.',
    kind: 'Guideline for people of all ages',
    source: 'World Health Organization, fact sheet on physical activity', href: 'https://www.who.int/news-room/fact-sheets/detail/physical-activity'},
  chunks: {
    text: 'You can spread activity out during the week and break it up into smaller chunks of time.',
    kind: 'Guideline for adults',
    source: 'US Centers for Disease Control and Prevention', href: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html'},
  strength: {
    text: 'In adults, 30 to 60 minutes of muscle strengthening a week was linked to a 10 to 20 percent lower risk of dying during the years studied.',
    kind: 'Review of 16 studies that observed groups of adults over time',
    source: 'British Journal of Sports Medicine, 2022, news release', href: 'https://www.eurekalert.org/news-releases/944632'},
  pause: {
    text: 'Young adults who took a ten-week break halfway through 20 weeks of strength training ended with about the same result as those who trained straight through.',
    kind: 'Trial with two groups',
    source: 'University of Jyväskylä, 2024', href: 'https://jyu.fi/en/news/breaks-in-resistance-training-do-not-impair-long-term-development-in-strength-and-muscle-size'},
  rehab: {
    text: 'In the United States, a course of outpatient physical therapy averages about ten visits.',
    kind: 'National household survey, 2008 to 2012 (9.9 visits)',
    source: 'Chevan and colleagues, Physical Therapy, 2015', href: 'https://read.qxmd.com/read/26112257/out-of-pocket-spending-for-ambulatory-physical-therapy-services-from-2008-to-2012-national-panel-survey'},
};
export const fact = id => { const item = FACTS[id] ?? FACTS.chunks; return `<div class="au-fact"><p>${esc(item.text)}</p><p class="au-source">${esc(item.kind)}. <a href="${esc(item.href)}" rel="noopener noreferrer" target="_blank">${esc(item.source)}</a></p></div>`; };
