import { session } from '../session.mjs'
import { counted } from './calendar.mjs'

// Work the server has not confirmed yet stays in this tab, under the account it belongs to.
export const pendingSetsKey = (accountId, sessionId = '') => 'form.pending.'+accountId+'.'+sessionId
export const planDraftKey = accountId => 'form.plan-draft.'+accountId
// Changes only once a sign-out is confirmed: see notifyTabs.
const signedOutKey = 'form.session.event'

// Counts of sets that this tab could not store, so they exist only on the open page.
const unstored = new Set()
export function trackUnstored(count, signal) {
  unstored.add(count)
  signal.addEventListener('abort',() => unstored.delete(count),{once:true})
}

const attempt = (task, fallback = null) => { try { return task() } catch { return fallback } }

/**
 * Asks before a sign-out that would lose work, whichever page it starts from. The work is removed only when the page
 * closes after a confirmed sign-out, so a cancelled or failed one keeps everything.
 */
export function guardSignOut(target, { account, storage, local, confirm }) {
  let accepted
  const stored = id => attempt(() => Array.from({length:storage().length},(_,i) => storage().key(i))
    .filter(key => key===planDraftKey(id) || key.startsWith(pendingSetsKey(id))),[])
  const stamp = () => attempt(() => local().getItem(signedOutKey))
  target.addEventListener('form:before-sign-out',event => {
    accepted = null
    const id = account()
    if (event.defaultPrevented || !id) return
    const keys = stored(id)
    const sets = keys.filter(key => key!==planDraftKey(id)).reduce((n,key) => n+attempt(() => JSON.parse(storage().getItem(key)).length,0),0)
      +[...unstored].reduce((n,count) => n+count(),0)
    const work = [sets && counted(sets,'set'),keys.includes(planDraftKey(id)) && 'changes to a plan'].filter(Boolean).join(' and ')
    if (!work) return
    if (confirm(`You have ${work} not saved yet. Sign out and lose ${work==='1 set'?'it':'them'}?`)) accepted = {id,stamp:stamp()}
    else event.preventDefault()
  })
  target.addEventListener('pagehide',() => {
    if (!accepted || stamp()===accepted.stamp) return
    for (const key of stored(accepted.id)) attempt(() => storage().removeItem(key))
    accepted = null
  })
}

if (typeof window !== 'undefined' && window.addEventListener) guardSignOut(window,{
  account:() => session.account?.accountId, storage:() => sessionStorage, local:() => localStorage, confirm:text => window.confirm(text)
})
