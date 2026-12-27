import { describe, it, expect } from 'vitest'
import {
  DEFAULTS,
  SETTINGS_KEY,
  loadSettings,
  saveSettings,
  normalizeBaseUrl,
  normalizeSettings,
  watchSettings,
} from '../../../src/dd/lib/settings.js'

const area = (initial = {}, { failing = false } = {}) => {
  const data = { ...initial }
  return {
    data,
    get: async (k) => {
      if (failing) throw new Error('sync is off')
      return k in data ? { [k]: data[k] } : {}
    },
    set: async (o) => {
      if (failing) throw new Error('sync is off')
      Object.assign(data, o)
    },
  }
}

describe('defaults', () => {
  it('keep every existing feature on, and turn the new links on', () => {
    const s = normalizeSettings(undefined)
    expect(s).toEqual(DEFAULTS)
    expect(s.historyReview && s.handviewerReview && s.handviewerTable).toBe(true)
    expect(s.exploreLink && s.openInRustyLink).toBe(true)
    expect(s.nsCard).toBe('21GF-DEFAULT')
    expect(s.ewCard).toBe('21GF-DEFAULT')
    expect(s.scoring).toBe('IMP')
    expect(s.baseUrl).toBe('https://bridge-craftwork.com/rusty-bidding-bot/')
    expect(s.autoBrill).toBe(true)
  })
})

describe('normalizing what storage held', () => {
  it('fills a missing field from its default and keeps the rest', () => {
    const s = normalizeSettings({ exploreLink: false, nsCard: 'Brill-GIB-BBO' })
    expect(s.exploreLink).toBe(false)
    expect(s.nsCard).toBe('Brill-GIB-BBO')
    expect(s.openInRustyLink).toBe(true)
    expect(s.ewCard).toBe('21GF-DEFAULT')
  })
  it('drops a wrong value without losing the others', () => {
    const s = normalizeSettings({
      historyReview: 'no',
      nsCard: '../etc/passwd',
      ewCard: '',
      scoring: 'rubber',
      baseUrl: 'javascript:alert(1)',
      handviewerTable: false,
      surprise: 1,
    })
    expect(s).toEqual({ ...DEFAULTS, handviewerTable: false })
  })
  it('reads junk as the defaults', () => {
    for (const junk of [null, 5, 'x', []]) expect(normalizeSettings(junk)).toEqual(DEFAULTS)
  })
  it('stamps no version of its own on an older, versionless object', () => {
    expect(normalizeSettings({ scoring: 'MP' }).version).toBe(DEFAULTS.version)
  })
})

describe('the base URL', () => {
  it('ends in a slash and has no query or fragment', () => {
    expect(normalizeBaseUrl('https://example.org/rusty?x=1#y')).toBe('https://example.org/rusty/')
  })
  it('allows http only to this machine', () => {
    expect(normalizeBaseUrl('http://localhost:8080')).toBe('http://localhost:8080/')
    expect(normalizeBaseUrl('http://127.0.0.1:8080/x/')).toBe('http://127.0.0.1:8080/x/')
    expect(normalizeBaseUrl('http://example.org/')).toBeNull()
    expect(normalizeBaseUrl('ftp://localhost/')).toBeNull()
    expect(normalizeBaseUrl('nonsense')).toBeNull()
  })
})

describe('loading and saving', () => {
  it('reads sync first, then local, then the defaults', async () => {
    const sync = area({ [SETTINGS_KEY]: { scoring: 'MP' } })
    const local = area({ [SETTINGS_KEY]: { scoring: 'IMP', nsCard: '21GF-GIB' } })
    expect((await loadSettings({ storage: { sync, local } })).scoring).toBe('MP')
    expect((await loadSettings({ storage: { sync: area(), local } })).nsCard).toBe('21GF-GIB')
    expect(await loadSettings({ storage: { sync: area(), local: area() } })).toEqual(DEFAULTS)
  })
  it('falls back to local where sync is unavailable', async () => {
    const local = area()
    const browser = { storage: { sync: area({}, { failing: true }), local } }
    await saveSettings(browser, { ...DEFAULTS, exploreLink: false })
    expect((await loadSettings(browser)).exploreLink).toBe(false)
    expect(local.data[SETTINGS_KEY].exploreLink).toBe(false)
  })
  it('an old install with nothing stored behaves as before', async () => {
    const browser = { storage: { local: area({ 'dd-overlay-enabled': true }) } }
    expect(await loadSettings(browser)).toEqual(DEFAULTS)
  })
  it('tells a watcher the new settings', () => {
    let listener
    const browser = {
      storage: {
        onChanged: { addListener: (f) => (listener = f), removeListener: () => {} },
      },
    }
    const seen = []
    watchSettings(browser, (s) => seen.push(s))
    listener({ other: { newValue: 1 } })
    listener({ [SETTINGS_KEY]: { newValue: { exploreLink: false } } })
    expect(seen).toHaveLength(1)
    expect(seen[0].exploreLink).toBe(false)
    expect(seen[0].openInRustyLink).toBe(true)
  })
})
