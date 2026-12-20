import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  createDdSolver,
  isResultKey,
  CACHE_PREFIX,
  TALLY_PREFIX,
  MAX_BOARDS,
  LIVE_TABLE_KEY,
} from '../../../src/dd/background/ddSolver.js'
import { parseMhHand } from '../../../src/shared/adapters/bbo/parsers/mhXml.js'

const root = join(import.meta.dirname, '../../..')
const board = (n) =>
  parseMhHand(readFileSync(join(root, `fixtures/bbo/mh-hand-33873-board${n}.xml`), 'utf8'))

// The real bridge-solver package (fetched by tests/setup/fetchSolverWasm.js).
async function loadSolver() {
  const glue = await import('../../../src/vendor/solver-wasm/bridge_solver_wasm.js')
  glue.initSync({
    module: readFileSync(join(root, 'src/vendor/solver-wasm/bridge_solver_wasm_bg.wasm')),
  })
  return glue
}

function memoryStorage() {
  const data = {}
  return {
    data,
    async get(keys) {
      if (keys === null) return { ...data }
      const out = {}
      for (const k of [].concat(keys)) if (k in data) out[k] = data[k]
      return out
    },
    async set(obj) {
      Object.assign(data, obj)
    },
    async remove(keys) {
      for (const k of [].concat(keys)) delete data[k]
    },
  }
}

describe('createDdSolver', () => {
  let storage, loads, solver, clock
  beforeEach(() => {
    storage = memoryStorage()
    loads = 0
    clock = Date.UTC(2026, 10, 1)
    solver = createDdSolver({
      loadSolver: () => {
        loads++
        return loadSolver()
      },
      storage,
      now: () => clock,
    })
  })

  it('board 1: 3NT makes 10 double-dummy, and the one error is West’s ♠J', async () => {
    const { hk, lin } = board(1)
    const entry = await solver.trace(hk, lin)
    expect(entry.contract).toBe('3NT')
    expect(entry.declarer).toBe('S')
    expect(entry.contract_tricks).toBe(10)
    expect(entry.trace).toHaveLength(52)
    expect(entry.trace.filter((t) => t.cost > 0)).toEqual([
      { index: 39, seat: 'W', card: 'SJ', cost: 1 },
    ])
  })

  it('board 5 (claimed after five tricks) is analysed as far as it was played', async () => {
    const { hk, lin } = board(5)
    const entry = await solver.trace(hk, lin)
    expect(entry.contract).toBe('6S')
    expect(entry.trace).toHaveLength(20)
  })

  it('solves a board once, then answers from the cache', async () => {
    const { hk, lin } = board(1)
    const first = await solver.trace(hk, lin)
    const again = await createDdSolver({
      loadSolver: () => {
        throw new Error('should not load')
      },
      storage,
    }).trace(hk, 'unused')
    // The table is kept only from a solver with par; the analysis always.
    const analysis = ({ table, ...rest }) => rest
    expect(analysis(again)).toEqual(analysis(first))
    expect(loads).toBe(1)
  })

  it('looks up only what is cached', async () => {
    const one = board(1),
      five = board(5)
    await solver.trace(one.hk, one.lin)
    const got = await solver.lookup([one.hk, five.hk, 'not a key'])
    expect(Object.keys(got)).toEqual([one.hk])
  })

  it('keeps no time limit, and removes entries from an older version', async () => {
    const ancient = CACHE_PREFIX + 'h/2/1-2-3/2020-01-01 10:00:00'
    const old = CACHE_PREFIX + 'h/3/1-2-3/2026-10-30 10:00:00'
    storage.data[ancient] = { v: 2, t: Date.UTC(2020, 0, 1), trace: [] }
    storage.data[old] = { v: 1, t: clock, trace: [], players: { N: 'someone' } }
    storage.data.unrelated = 1
    const { hk, lin } = board(1)
    await solver.trace(hk, lin)
    await new Promise((r) => setTimeout(r, 0))
    expect(Object.keys(storage.data).sort()).toEqual(
      [ancient, CACHE_PREFIX + hk, 'unrelated'].sort()
    )
  })

  it('stores no player names', async () => {
    const { hk, lin } = board(1)
    const entry = await solver.trace(hk, lin, { tkey: '33873-1793548800', number: 1, mySeat: 'N' })
    expect(entry.players).toBeUndefined()
    expect(JSON.stringify(storage.data)).not.toMatch(/kemistry|aam135|missy2727|ARFBridge/i)
  })

  it('tallies a board against the event, from the seat it was given', async () => {
    const { hk, lin } = board(1) // the one error is West's
    const tkey = '33873-1793548800'
    await solver.trace(hk, lin, { tkey, number: 1, mySeat: 'N' })
    let t = await solver.tallies([tkey])
    expect(t[tkey].b[1]).toEqual([0, 0, 1])
    await solver.trace(hk, lin, { tkey, number: 1, mySeat: 'W' })
    t = await solver.tallies([tkey])
    expect(t[tkey].b[1]).toEqual([1, 0, 0])
  })

  it('keeps a tally when the board behind it is removed', async () => {
    const { hk, lin } = board(1)
    const tkey = '33873-1793548800'
    await solver.trace(hk, lin, { tkey, number: 1, mySeat: 'N' })
    await storage.remove(CACHE_PREFIX + hk)
    const t = await solver.tallies([tkey])
    expect(t[tkey].b[1]).toEqual([0, 0, 1])
  })

  it('an event: notes the board count and tallies what is already cached', async () => {
    const { hk, lin } = board(1)
    const tkey = '33873-1793548800'
    await solver.trace(hk, lin)
    const out = await solver.event(tkey, [
      { number: 1, resultkey: hk, mySeat: 'N' },
      { number: 2, resultkey: 'h/9/33873-1793548800-1/2026-11-01 16:08:40', mySeat: 'N' },
    ])
    expect(out.tally.total).toBe(2)
    expect(out.tally.b).toEqual({ 1: [0, 0, 1] })
    expect(Object.keys(out.entries)).toEqual([hk])
  })

  it('accepts a daylong, whose key is a different shape and which has no boards', async () => {
    const tkey = 'ARDARD:6f377b74.bf00.11f1.8901.ac1f6b5a106e-1791014401'
    const out = await solver.event(tkey, [])
    expect(out.tally).toEqual({ total: 0, b: {} })
  })

  it('tally changes made at the same moment do not lose one another', async () => {
    const tkey = '33873-1793548800'
    const { hk, lin } = board(1)
    const five = board(5)
    await Promise.all([
      solver.trace(hk, lin, { tkey, number: 1, mySeat: 'N' }),
      solver.trace(five.hk, five.lin, { tkey, number: 5, mySeat: 'N' }),
    ])
    const t = await solver.tallies([tkey])
    expect(Object.keys(t[tkey].b).sort()).toEqual(['1', '5'])
  })

  it('removes the oldest boards past the limit, leaving tallies alone', async () => {
    for (let i = 0; i < MAX_BOARDS + 10; i++) {
      storage.data[`${CACHE_PREFIX}h/${i}/1-2-3/2026-01-01 10:00:00`] = { v: 2, t: i, trace: [] }
    }
    storage.data[`${TALLY_PREFIX}1-2`] = { v: 1, total: 1, b: { 1: [0, 0, 0] } }
    const { hk, lin } = board(1)
    await solver.trace(hk, lin)
    await new Promise((r) => setTimeout(r, 0))
    const keys = Object.keys(storage.data)
    expect(keys.filter((k) => k.startsWith(CACHE_PREFIX)).length).toBe(MAX_BOARDS)
    expect(keys).not.toContain(`${CACHE_PREFIX}h/0/1-2-3/2026-01-01 10:00:00`)
    expect(keys).toContain(`${TALLY_PREFIX}1-2`)
  })

  it('a full cache makes room and tries again', async () => {
    for (let i = 0; i < 3100; i++) {
      storage.data[`${CACHE_PREFIX}h/${i}/1-2-3/2026-01-01 10:00:00`] = { v: 2, t: i, trace: [] }
    }
    const set = storage.set
    let refused = 0
    storage.set = async (obj) => {
      if (refused++ === 0) throw new Error('QUOTA_BYTES quota exceeded')
      return set(obj)
    }
    const { hk, lin } = board(1)
    await solver.trace(hk, lin)
    expect(storage.data[CACHE_PREFIX + hk]).toBeDefined()
  })

  it('a cache that refuses every write still returns the analysis', async () => {
    storage.set = async () => {
      throw new Error('QUOTA_BYTES quota exceeded')
    }
    const { hk, lin } = board(1)
    const entry = await solver.trace(hk, lin, { tkey: '33873-1793548800', number: 1, mySeat: 'N' })
    expect(entry.contract).toBe('3NT')
  })

  it('refuses a key that is not a BBO resultkey', async () => {
    await expect(solver.trace('../../etc', board(1).lin)).rejects.toThrow('resultkey')
    expect(isResultKey('h/4748677413/33873-1793548800-50407802/2026-11-01 16:04:55')).toBe(true)
  })

  it("accepts an instant tournament's and a finished daylong's keys, seen 8 Nov 2026", () => {
    expect(isResultKey('h/4751965667/SB:kemistry-1794151716-1/2026-11-08 15:31:33')).toBe(true)
    expect(isResultKey('ARD/INSTANCE-T52462824-R1-B5-I2/kemistry/52462824')).toBe(true)
    expect(isResultKey('ARD/../../x/1')).toBe(false)
    expect(isResultKey('h/1/../x/2026-11-08')).toBe(false)
  })

  it('tallies every board of an instant tournament and a daylong, not none', async () => {
    for (const [tkey, hk] of [
      ['SB:kemistry-1794151716', 'h/4751965667/SB:kemistry-1794151716-1/2026-11-08 15:31:33'],
      [
        'ARDARD:9ca06e6d.da89.11f1.8901.ac1f6b5a106e-1794041999',
        'ARD/INSTANCE-T52462824-R1-B1-I1/kemistry/52462824',
      ],
    ]) {
      const { tally } = await solver.event(tkey, [{ number: 1, resultkey: hk, mySeat: 'S' }])
      expect(tally.total).toBe(1)
    }
  })

  it("accepts the event being played: the game connection's and a daylong's keys, seen 7 Nov 2026", () => {
    expect(isResultKey('live:d~t~52031~1~16~0')).toBe(true)
    expect(isResultKey('ard:9ca06e6d-da89-11f1-8901-ac1f6b5a106e:1:4')).toBe(true)
    expect(isResultKey('ard:../x:1:4')).toBe(false)
    expect(isResultKey('live:a/b')).toBe(false)
  })

  it("remembers the event being played, without names, so My Table's tags survive a reload", async () => {
    const key = 'live:d~t~52031~1~16~0'
    await solver.trace(key, board(1).lin)
    await solver.noteLive('52031~1', {
      number: 16,
      resultkey: key,
      result: '2SSx+1',
      mySeat: 'E',
      players: { N: 'someone' },
    })
    const table = await solver.liveTable()
    expect(table.event).toBe('52031~1')
    expect(table.boards).toEqual([
      { number: 16, resultkey: key, result: '2SSx+1', mySeat: 'E', robotPartner: false },
    ])
    expect(table.entries[key].contract).toBe('3NT')
    expect(JSON.stringify(storage.data[LIVE_TABLE_KEY])).not.toContain('someone')

    // Another event starts afresh; twelve hours on, nothing is offered.
    await solver.noteLive('52032~1', { number: 1, resultkey: 'live:d~t~52032~1~1~0', result: null })
    expect((await solver.liveTable()).boards.map((b) => b.number)).toEqual([1])
    clock += 13 * 60 * 60 * 1000
    expect(await solver.liveTable()).toBeNull()
  })

  describe("the event just played, in its row (18 Nov 2026: today's row was blank)", () => {
    const tkey = '33873-1793548800'
    const live = 'live:d~t~52031~1~1~0'
    const started = Date.UTC(2026, 10, 1, 15, 0)
    const row = { tkey, started, ended: started + 56 * 60000 }
    const older = {
      tkey: '33870-1793500000',
      started: started - 4 * 3600000,
      ended: started - 3 * 3600000,
    }

    async function play() {
      clock = started + 5 * 60000
      await solver.trace(live, board(1).lin)
      await solver.noteLive('52031~1', { number: 1, resultkey: live, result: '3NS+2', mySeat: 'N' })
    }

    it('counts the boards analysed while playing in the row whose times hold them', async () => {
      await play()
      clock = started + 20 * 3600000 // that evening, past My Table's twelve hours
      expect(await solver.attachLive([older, row])).toBe(tkey)
      const tally = (await solver.tallies([tkey]))[tkey]
      expect(tally.total).toBeNull()
      expect(tally.b[1]).toEqual([0, 0, 1]) // West's ♠J, an opponent's
      expect((await solver.tallies([older.tkey]))[older.tkey]).toBeUndefined()
    })

    it('ties no row when none was running then', async () => {
      await play()
      expect(await solver.attachLive([older])).toBeNull()
      expect(await solver.attachLive([{ ...row, ended: null }])).toBeNull()
    })

    it('stays with the row it was tied to, and adds boards analysed later', async () => {
      await play()
      await solver.attachLive([row])
      const live2 = 'live:d~t~52031~1~5~0'
      await solver.trace(live2, board(5).lin)
      await solver.noteLive('52031~1', { number: 5, resultkey: live2, result: null, mySeat: 'N' })
      expect(await solver.attachLive([older, row])).toBe(tkey)
      const tally = (await solver.tallies([tkey]))[tkey]
      expect(Object.keys(tally.b).sort()).toEqual(['1', '5'])
    })

    it("carries the analysis to History's key when the board list is seen, solving nothing", async () => {
      await play()
      await solver.attachLive([row])
      const before = loads
      const { hk } = board(1)
      const { entries, tally } = await solver.event(tkey, [
        { number: 1, resultkey: hk, result: '3NS+2', mySeat: 'N' },
        { number: 2, resultkey: board(5).hk, result: '2SE-1', mySeat: 'N' },
      ])
      expect(entries[hk].contract).toBe('3NT')
      expect(storage.data[CACHE_PREFIX + hk]).toBeDefined()
      expect(tally).toMatchObject({ total: 2, b: { 1: [0, 0, 1] } })
      expect(loads).toBe(before)
    })

    // The list on hand while playing is the one loaded before the event began,
    // so the event's own row is not in it yet (20 Dec 2026).
    it('is not tied to a daylong that was open at the time', async () => {
      const daylong = {
        tkey: 'ARDARD:9ca06e6d.da89.11f1.8901.ac1f6b5a106e-1794041999',
        started: started - 8 * 3600000,
        ended: started + 17 * 3600000,
      }
      await play()
      expect(await solver.attachLive([daylong])).toBeNull()
      expect(await solver.attachLive([daylong, row])).toBe(tkey)
      expect((await solver.tallies([daylong.tkey]))[daylong.tkey]).toBeUndefined()
    })

    it('is not tied to the event that ended just before it', async () => {
      const before = {
        tkey: '33871-1793545200',
        started: started - 3600000,
        ended: started - 4 * 60000,
      }
      await play()
      expect(await solver.attachLive([before])).toBeNull()
      expect(await solver.attachLive([before, row])).toBe(tkey)
    })

    it('is kept when another event is played before the list is opened', async () => {
      await play()
      clock = started + 65 * 60000
      const next = 'live:d~t~52032~1~1~0'
      await solver.trace(next, board(5).lin)
      await solver.noteLive('52032~1', { number: 1, resultkey: next, result: null, mySeat: 'N' })
      const later = {
        tkey: '33879-1793552400',
        started: started + 3600000,
        ended: started + 116 * 60000,
      }
      expect(await solver.attachLive([row, later])).toBe(later.tkey)
      const { hk } = board(1)
      const { entries } = await solver.event(tkey, [
        { number: 1, resultkey: hk, result: '3NS+2', mySeat: 'N' },
      ])
      expect(entries[hk].contract).toBe('3NT')
      expect((await solver.liveTable()).event).toBe('52032~1')
    })

    it('moves from a wrong row an earlier version tied it to', async () => {
      const wrong = {
        tkey: '33871-1793545200',
        started: started - 3600000,
        ended: started - 4 * 60000,
      }
      await play()
      storage.data[LIVE_TABLE_KEY].tkey = wrong.tkey
      storage.data[TALLY_PREFIX + wrong.tkey] = {
        v: 2,
        total: 12,
        b: { 1: [0, 0, 1], 2: [1, 0, 0] },
        live: { 1: { k: live, r: '3NS+2' } },
      }
      expect(await solver.attachLive([wrong, row])).toBe(tkey)
      const got = await solver.tallies([tkey, wrong.tkey])
      expect(got[tkey].b[1]).toEqual([0, 0, 1])
      expect(got[wrong.tkey].b).toEqual({ 2: [1, 0, 0] })
      expect(got[wrong.tkey].live).toEqual({})
    })

    it('carries nothing over when the results disagree', async () => {
      await play()
      await solver.attachLive([row])
      const { hk } = board(1)
      const { entries } = await solver.event(tkey, [
        { number: 1, resultkey: hk, result: '4SS=', mySeat: 'N' },
      ])
      expect(entries[hk]).toBeUndefined()
    })
  })

  it('refuses a live board with a bad event or key', async () => {
    await expect(solver.noteLive('../x', { number: 1, resultkey: 'live:a~b' })).rejects.toThrow()
    await expect(solver.noteLive('52031~1', { number: 1, resultkey: '../x' })).rejects.toThrow()
    expect(storage.data[LIVE_TABLE_KEY]).toBeUndefined()
  })

  describe('the table and par', () => {
    // A stand-in solver, to count solves and to have par or not. The play
    // analysis is the real one's.
    function fakeSolver({ withPar }) {
      const calls = { table: 0, par: 0 }
      let real = null
      class Analyzer {
        constructor() {
          this.real = new real.Analyzer()
        }
        dd_play(request) {
          return this.real.dd_play(request)
        }
        dd_table() {
          calls.table++
          return JSON.stringify({
            tricks: [
              [1, 2, 3, 4, 5],
              [6, 7, 8, 9, 10],
              [1, 2, 3, 4, 5],
              [6, 7, 8, 9, 10],
            ],
            total: 13,
          })
        }
        free() {
          this.real.free?.()
        }
      }
      if (withPar) {
        Analyzer.prototype.par = function (dealstr, vul) {
          calls.par++
          calls.vul = vul
          return JSON.stringify({ score_ns: 0, optimum_score: 'NS 430', par_contract: 'NS 3N+1' })
        }
      }
      return {
        calls,
        loadSolver: async () => {
          real ??= await loadSolver()
          return { Analyzer }
        },
      }
    }

    it('solves the table with the analysis and keeps it there', async () => {
      const fake = fakeSolver({ withPar: true })
      const s = createDdSolver({ loadSolver: fake.loadSolver, storage, now: () => clock })
      const { hk, lin } = board(1)
      const entry = await s.trace(hk, lin)
      expect(entry.trace).toHaveLength(52)
      expect(entry.table).toMatchObject({ par: 'NS 3N+1', parScore: 'NS 430' })
      expect(storage.data[CACHE_PREFIX + hk].table.par).toBe('NS 3N+1')
      expect(await s.table(hk, lin)).toEqual(entry.table)
      expect(fake.calls.table).toBe(1)
    })

    it('adds the table to an analysis cached without one, when asked again', async () => {
      const fake = fakeSolver({ withPar: true })
      const s = createDdSolver({ loadSolver: fake.loadSolver, storage, now: () => clock })
      const { hk, lin } = board(1)
      await s.trace(hk, lin)
      delete storage.data[CACHE_PREFIX + hk].table // as cached before tables were
      expect((await s.trace(hk, lin)).table.par).toBe('NS 3N+1')
      expect(storage.data[CACHE_PREFIX + hk].table.par).toBe('NS 3N+1')
    })

    it('keeps the analysis when the table fails', async () => {
      const fake = fakeSolver({ withPar: true })
      const { hk, lin } = board(1)
      const broken = async () => {
        const { Analyzer } = await fake.loadSolver()
        Analyzer.prototype.dd_table = () => {
          throw new Error('boom')
        }
        return { Analyzer }
      }
      const s2 = createDdSolver({ loadSolver: broken, storage, now: () => clock })
      const entry = await s2.trace(hk, lin)
      expect(entry.trace).toHaveLength(52)
      expect(entry.table).toBeUndefined()
      expect(storage.data[CACHE_PREFIX + hk].trace).toHaveLength(52)
    })

    it("board 1's real table, solved in WASM", async () => {
      const { hk, lin } = board(1)
      const t = await solver.table(hk, lin)
      expect(t.tricks).toEqual([
        [10, 10, 9, 8, 10],
        [3, 3, 4, 5, 3],
        [10, 10, 9, 8, 10],
        [3, 3, 4, 5, 3],
      ])
    })

    it("adds the table and par to the board's cached analysis, then answers from it", async () => {
      const fake = fakeSolver({ withPar: true })
      const s = createDdSolver({ loadSolver: fake.loadSolver, storage, now: () => clock })
      const { hk, lin } = board(1)
      await solver.trace(hk, lin) // the real analysis, cached
      delete storage.data[CACHE_PREFIX + hk].table // as cached before tables were
      expect(await s.table(hk, lin)).toEqual({
        tricks: expect.any(Array),
        par: 'NS 3N+1',
        parScore: 'NS 430',
      })
      expect(fake.calls.vul).toBe('None')
      expect(storage.data[CACHE_PREFIX + hk].table.par).toBe('NS 3N+1')
      expect(storage.data[CACHE_PREFIX + hk].trace).toHaveLength(52)
      await s.table(hk, lin)
      expect(fake.calls.table).toBe(1)
    })

    it('draws without par on a solver that has none, and does not keep that', async () => {
      const fake = fakeSolver({ withPar: false })
      const s = createDdSolver({ loadSolver: fake.loadSolver, storage, now: () => clock })
      const { hk, lin } = board(1)
      await solver.trace(hk, lin)
      delete storage.data[CACHE_PREFIX + hk].table
      expect((await s.table(hk, lin)).par).toBeNull()
      expect(storage.data[CACHE_PREFIX + hk].table).toBeUndefined()
    })

    it('refuses a bad key', async () => {
      await expect(solver.table('../x', board(1).lin)).rejects.toThrow()
    })
  })

  it('caches a passed-out board as having nothing to analyse', async () => {
    const entry = await solver.trace(
      'h/9/1-2-3/2026-11-01 10:00:00',
      'md|3S2,S3,S4,|mb|p|mb|p|mb|p|mb|p|'
    )
    expect(entry).toMatchObject({ contract: null, trace: [] })
    expect(loads).toBe(0)
  })

  it("gives the alternatives at an error: West's spade J, where only the heart Q held 10", async () => {
    const node = await solver.alternatives(board(1).lin, 39)
    expect(node).toMatchObject({ index: 39, seat: 'W', card: 'SJ', cost: 1 })
    expect(node.alternatives).toEqual([
      { card: 'SK', tricks: 11, cost: 1 },
      { card: 'SJ', tricks: 11, cost: 1 },
      { card: 'HA', tricks: 11, cost: 1 },
      { card: 'HQ', tricks: 10, cost: 0 },
    ])
    expect(await solver.alternatives(board(1).lin, 52)).toBeNull()
  })
})
