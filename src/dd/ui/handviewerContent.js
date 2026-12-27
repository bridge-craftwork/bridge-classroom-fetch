// Bridge Craftwork DD on BBO's hand viewer. Reads the board from the address,
// analyses it on the device and draws the review (handviewerDd.js). Shown or
// hidden with the same setting as in History, from the viewer's Options menu.

import browser from 'webextension-polyfill'
import { linOfViewer, startHandviewerDd } from './handviewerDd.js'
import { ENABLED_KEY } from './ddMenu.js'
import { loadSettings, watchSettings } from '../lib/settings.js'

// The board's cache key. A hash, so nothing stored carries the players' names.
async function keyOf(lin) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(lin))
  return 'hv:' + [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function start() {
  const storage = browser.storage.local
  let enabled = (await storage.get(ENABLED_KEY))[ENABLED_KEY] !== false
  const settings = await loadSettings(browser)
  const lin = await linOfViewer(window.location.href, (...args) => fetch(...args))
  if (!lin) return
  const review = startHandviewerDd({
    doc: document,
    win: window,
    lin,
    settings,
    key: await keyOf(lin),
    sendMessage: (msg) => browser.runtime.sendMessage(msg),
    onToggle: () => storage.set({ [ENABLED_KEY]: !enabled }).catch(() => {}),
  })
  review.setEnabled(enabled)
  watchSettings(browser, (next) => review.setSettings(next))
  storage.onChanged.addListener((changes) => {
    if (!(ENABLED_KEY in changes)) return
    enabled = changes[ENABLED_KEY].newValue !== false
    review.setEnabled(enabled)
  })
  // BBO rewrites a suit at a time and moves everything on a resize, all of it as
  // inline styles; drawing again writes nothing when nothing has changed.
  new MutationObserver(review.render).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'value'],
  })
}

start().catch((err) => console.warn('[bc] hand viewer review:', err?.message ?? err))
