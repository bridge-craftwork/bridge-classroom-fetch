import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseHTML } from 'linkedom'
import { startDdOverlay } from '../../../src/dd/ui/bboDdOverlay.js'
import { createDdSolver } from '../../../src/dd/background/ddSolver.js'
import { parseMhHand, parseMhList } from '../../../src/shared/adapters/bbo/parsers/mhXml.js'

const root = join(import.meta.dirname, '../../..')
const fixture = (name) => readFileSync(join(root, 'fixtures/bbo', name), 'utf8')
const TAG = 'bridge-classroom-bbo'

// The overlay and the background together, on BBO's real answers for #33873.
async function setUp() {
  const data = {}
  const storage = {
    async get(keys) {
      if (keys === null) return { ...data }
      return Object.fromEntries(
        [].concat(keys).flatMap((k) => (k in data ? [[k, structuredClone(data[k])]] : []))
      )
    },
    async set(obj) {
      Object.assign(data, structuredClone(obj))
    },
    async remove(keys) {
      for (const k of [].concat(keys)) delete data[k]
    },
  }
  const glue = await import('../../../src/vendor/solver-wasm/bridge_solver_wasm.js')
  glue.initSync({
    module: readFileSync(join(root, 'src/vendor/solver-wasm/bridge_solver_wasm_bg.wasm')),
  })
  const list = parseMhList(fixture('mh-list-33873-kemistry.xml'))
  const { lin } = parseMhHand(fixture('mh-hand-33873-board1.xml'))
  // Board 1, analysed while it was played, five minutes into the event.
  const solver = createDdSolver({
    loadSolver: async () => glue,
    storage,
    now: () => (1793548800 + 300) * 1000,
  })
  const live = 'live:d~t~33873~1~1~0'
  await solver.trace(live, lin)
  await solver.noteLive('33873~1', { number: 1, resultkey: live, result: '3NS+2', mySeat: 'N' })

  const answers = {
    'dd-event': async (m) => ({ type: m.type, ...(await solver.event(m.tkey, m.boards)) }),
    'dd-tallies': async (m) => ({ type: m.type, tallies: await solver.tallies(m.tkeys) }),
    'dd-live-attach': async (m) => ({ type: m.type, tkey: await solver.attachLive(m.events) }),
    'dd-live-table': async (m) => ({ type: m.type, table: null }),
  }
  let listener
  const win = {
    addEventListener: (type, fn) => (listener = fn),
    postMessage: () => {},
    requestAnimationFrame: () => {},
    location: { origin: 'https://www.bridgebase.com' },
  }
  const { document } = parseHTML('<html><body></body></html>')
  const overlay = startDdOverlay({
    doc: document,
    win,
    sendMessage: (m) => answers[m.type](m),
  })
  const bbo = {
    events: { kind: 'events', body: fixture('tfind-kemistry.xml') },
    list: {
      kind: 'list',
      requestBody: 'username=kemistry',
      body: fixture('mh-list-33873-kemistry.xml'),
    },
  }
  return {
    key: list.boards[0].resultkey,
    entries: overlay.state.entries,
    sends: (kind) => listener({ source: win, data: { source: TAG, ...bbo[kind] } }),
    settle: () => new Promise((r) => setTimeout(r, 50)),
  }
}

describe("an event's own boards, analysed while it was played, in History", () => {
  it('are there when the event is opened after the list of events', async () => {
    const { key, entries, sends, settle } = await setUp()
    sends('events')
    await settle()
    sends('list')
    await settle()
    expect(entries.get(key)?.contract).toBe('3NT')
  })

  // #4492, 20 Dec 2026: the board list was seen before the event was tied to its
  // row, and BBO sends that list once a visit, so boards 4 to 12 stayed blank.
  it('are there when the board list comes first', async () => {
    const { key, entries, sends, settle } = await setUp()
    sends('list')
    await settle()
    expect(entries.has(key)).toBe(false)
    sends('events')
    await settle()
    expect(entries.get(key)?.contract).toBe('3NT')
  })

  it('are there when both come at once', async () => {
    for (const order of [
      ['list', 'events'],
      ['events', 'list'],
    ]) {
      const { key, entries, sends, settle } = await setUp()
      order.forEach(sends)
      await settle()
      expect(entries.get(key)?.contract).toBe('3NT')
    }
  })
})
