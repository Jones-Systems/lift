import { escape as h } from './charts.mjs'
import { opensOnWeb } from './home.mjs'
import { renderBlocks } from './pieces.mjs'

export function screenView(root, ctx) {
  const screen = (ctx.config ?? ctx.uiConfig)?.screens?.find(item => item.id === ctx.screenId)
  const blocks = screen?.blocks ?? []
  root.innerHTML = `<h1 class="report-title">${h(screen?.title ?? 'Screen not found')}</h1><div></div>`
  const body = root.querySelector('div')
  if (blocks.some(block => !block.hidden && opensOnWeb(block))) return renderBlocks(body, blocks, ctx)
  body.innerHTML = `<section class="report-welcome"><p>${screen ? 'Choose what you’d like to see here.' :
    'This screen may have moved. You can find your screens in Studio.'}</p><a href="/studio/">Open Studio</a></section>`
}
