// Bridge Craftwork DD's settings: which features are on, and how the two Rusty
// links on the hand viewer are built. One object under one key, kept in
// storage.sync where the browser has it (so it follows the user between
// devices) and storage.local where it does not.
//
// The in-page "Hide / Show Bridge Craftwork DD" item (ddMenu.js) is a separate,
// older switch in storage.local; it still turns the whole extension off for the
// moment. These settings are the per-feature choices on the options page.

export const SETTINGS_KEY = 'dd-settings'
export const SETTINGS_VERSION = 1

export const DEFAULT_BASE_URL = 'https://bridge-craftwork.com/rusty-bidding-bot/'
export const BRILL_CARD = 'Brill-GIB-BBO'
export const STOCK_CARDS = [
  '21GF-DEFAULT',
  '21GF-GIB',
  'Brill-GIB-BBO',
  'Standard-Modern-Precision-KK',
]

export const DEFAULTS = Object.freeze({
  version: SETTINGS_VERSION,
  // Existing features: on, so nothing changes for current users.
  historyReview: true, // the review in BBO's History panel (v3 client)
  handviewerReview: true, // marks on the cards in the hand viewer
  handviewerTable: true, // the double-dummy table and par under West
  // New links on the hand viewer: on.
  exploreLink: true,
  openInRustyLink: true,
  // How they are built.
  nsCard: '21GF-DEFAULT',
  ewCard: '21GF-DEFAULT',
  autoBrill: true, // players named Brill or Rusty → Brill-GIB-BBO both sides
  scoring: 'IMP',
  baseUrl: DEFAULT_BASE_URL,
})

const BOOLEANS = [
  'historyReview',
  'handviewerReview',
  'handviewerTable',
  'exploreLink',
  'openInRustyLink',
  'autoBrill',
]
const CARD_RE = /^[\w.+-]{1,60}$/

/** The base URL, made safe to build on: https (or http to this machine, for a
 *  local build of Rusty's site), no query or fragment, ending in a slash.
 *  Null when it is none of those. */
export function normalizeBaseUrl(value) {
  if (typeof value !== 'string') return null
  let url
  try {
    url = new URL(value.trim())
  } catch {
    return null
  }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return null
  url.search = ''
  url.hash = ''
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  return url.toString()
}

/** Whatever storage held (nothing, an older shape, junk) as a complete,
 *  valid settings object. Each field that is missing or wrong falls back to its
 *  default on its own, so a newer or damaged value never loses the rest. */
export function normalizeSettings(raw) {
  const out = { ...DEFAULTS }
  if (!raw || typeof raw !== 'object') return out
  for (const key of BOOLEANS) if (typeof raw[key] === 'boolean') out[key] = raw[key]
  for (const key of ['nsCard', 'ewCard']) {
    const card = typeof raw[key] === 'string' ? raw[key].trim() : ''
    if (CARD_RE.test(card)) out[key] = card
  }
  if (raw.scoring === 'IMP' || raw.scoring === 'MP') out.scoring = raw.scoring
  const base = normalizeBaseUrl(raw.baseUrl)
  if (base) out.baseUrl = base
  return out
}

/** The stored settings, from sync and then local, normalised. Never throws. */
export async function loadSettings(browser) {
  for (const area of [browser.storage?.sync, browser.storage?.local]) {
    if (!area) continue
    try {
      const got = (await area.get(SETTINGS_KEY))[SETTINGS_KEY]
      if (got) return normalizeSettings(got)
    } catch {
      // Sync can be off or unavailable; the next area is the answer then.
    }
  }
  return normalizeSettings(null)
}

/** Keeps `settings` (a complete object) in sync, falling back to local. */
export async function saveSettings(browser, settings) {
  const value = { ...normalizeSettings(settings), version: SETTINGS_VERSION }
  try {
    await browser.storage.sync.set({ [SETTINGS_KEY]: value })
    // Local too, so a browser whose sync is signed out still has them.
    await browser.storage.local.set({ [SETTINGS_KEY]: value }).catch(() => {})
  } catch {
    await browser.storage.local.set({ [SETTINGS_KEY]: value })
  }
  return value
}

/** Calls `onChange(settings)` whenever the settings change in either area. */
export function watchSettings(browser, onChange) {
  const listener = (changes) => {
    if (SETTINGS_KEY in changes) onChange(normalizeSettings(changes[SETTINGS_KEY].newValue))
  }
  browser.storage.onChanged.addListener(listener)
  return () => browser.storage.onChanged.removeListener(listener)
}
