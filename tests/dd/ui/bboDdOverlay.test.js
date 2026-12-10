import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  readPanel,
  matchPanels,
  boardOnScreen,
  boardsToTry,
  trickButtons,
  listOnScreen,
  drawDeal,
  clearDeal,
  drawIndex,
  drawTotals,
  drawTable,
  cardsInHands,
  stepToTrick,
  isSlowJump,
  showAnimationTip,
  ANIMATION_TIP_ID,
  alternativesForTrick,
  syncRestart,
  RESTART_ID,
  chipFor,
  syncPopout,
  rankOf,
  POPOUT_ID,
} from '../../../src/dd/ui/bboDdOverlay.js'
import { parseMhList, parseMhHand } from '../../../src/shared/adapters/bbo/parsers/mhXml.js'
import { parseLin } from '../../../src/shared/adapters/bbo/parsers/lin.js'
import { summarizeTrace, solverCard } from '../../../src/dd/lib/ddPlay.js'

const fx = (name) => readFileSync(join(import.meta.dirname, '../../../fixtures/bbo', name), 'utf8')

// The History panel's markup, captured from the live v3 client with board 1 of
// #33873 open. It holds two deal viewers: the visible one, and BBO's hidden
// "My Table" copy with empty hands. jsdom does no layout, so visibility is
// decided here by whether a viewer holds any cards.
const visible = (el) => {
  const viewer = el.closest('deal-viewer') ?? el.querySelector?.('deal-viewer')
  return !viewer || viewer.querySelector('hand-diagram-card') !== null
}

const board1 = parseMhHand(fx('mh-hand-33873-board1.xml'))
const deal1 = parseLin(board1.lin).deal
const list = parseMhList(fx('mh-list-33873-kemistry.xml'))

// The solver's actual answer for board 1 (see tests/dd/background/ddSolver.test.js),
// trimmed to what drawing needs.
const plays = [...board1.lin.matchAll(/pc\|(\w\w)/g)].map((m) => m[1])
const seats = ['W', 'N', 'E', 'S']
const entry1 = {
  contract: '3NT',
  declarer: 'S',
  players: { N: 'kemistry', E: 'missy2727', S: 'aam135', W: 'ARFBridge' },
  trace: plays.map((card, index) => ({ index, card, seat: '?', cost: card === 'SJ' ? 1 : 0 })),
}
entry1.trace[39].seat = 'W'

let doc
beforeEach(() => {
  doc = new DOMParser().parseFromString(
    `<body>${fx('v3-history-33873-board1.html')}</body>`,
    'text/html'
  )
})

describe('rankOf', () => {
  it("reads BBO's card faces", () => {
    expect(rankOf(' K\n')).toBe('K')
    expect(rankOf('10')).toBe('T')
    expect(rankOf('x')).toBeNull()
  })
})

describe('reading the hand diagram', () => {
  it('reads each panel by suit, matching rows to symbols', () => {
    const panel = [...doc.querySelectorAll('hand-diagram-panel')].find((p) =>
      p.querySelector('hand-diagram-card')
    )
    const codes = readPanel(panel).map((c) => c.code)
    expect(codes).toHaveLength(13)
    expect(codes).toContain('CK')
    expect(codes).toContain('HT')
  })

  it("ties every panel to its seat in board 1's deal", () => {
    const matched = matchPanels(doc, deal1, visible)
    expect(matched.hands.map((h) => h.seat).sort()).toEqual(['E', 'N', 'S', 'W'])
    expect(matched.hands.every((h) => h.cards.length === 13)).toBe(true)
  })

  it("finds History's viewer when the player's table comes first", () => {
    // Seated at a table, BBO shows two viewers, the table's first. Model it with a
    // copy of the viewer holding some other deal: two cards swapped between hands.
    const history = [...doc.querySelectorAll('deal-viewer')].find(visible)
    const table = history.cloneNode(true)
    const faces = [...table.querySelectorAll('hand-diagram-panel')]
      .map((p) => p.querySelector('.handDiagramCardClass'))
      .filter(Boolean)
    const [a, b] = [faces[0].firstChild, faces[1].firstChild]
    ;[a.textContent, b.textContent] = [b.textContent, a.textContent]
    history.before(table)
    expect(matchPanels(doc, deal1, visible).viewer).toBe(history)
  })

  it("prefers History's whole deal to the same board's last cards lingering at the table", () => {
    // 8 Nov 2026: a board just finished stays at the table as a few cards, each in
    // its right hand, so the table fits too. Model it with a copy of the viewer
    // keeping one card per hand.
    const history = [...doc.querySelectorAll('deal-viewer')].find(visible)
    const table = history.cloneNode(true)
    for (const panel of table.querySelectorAll('hand-diagram-panel')) {
      const cards = [...panel.querySelectorAll('hand-diagram-card')]
      for (const card of cards.slice(1)) card.remove()
    }
    history.before(table)
    expect(matchPanels(doc, deal1, visible).viewer).toBe(history)
  })

  it("prefers History's viewer to the same whole deal shown at the table for review", () => {
    // 8 Nov 2026: at the end of a board the table shows all four hands, as many
    // cards as History. The table comes first; History's, later, wins the tie.
    const history = [...doc.querySelectorAll('deal-viewer')].find(visible)
    history.before(history.cloneNode(true))
    expect(matchPanels(doc, deal1, visible).viewer).toBe(history)
  })

  it("keeps to History's viewer once stepped into the play, with the full deal still at the table", () => {
    // 8 Nov 2026: History showing fewer cards than the table's review must not
    // hand the board to the table.
    const history = [...doc.querySelectorAll('deal-viewer')].find(visible)
    history.before(history.cloneNode(true))
    for (const panel of history.querySelectorAll('hand-diagram-panel')) {
      panel.querySelector('hand-diagram-card')?.remove()
    }
    expect(matchPanels(doc, deal1, visible).viewer).toBe(history)
  })

  it("takes the trick buttons nearest History's viewer", () => {
    const history = [...doc.querySelectorAll('deal-viewer')].find(visible)
    const own = trickButtons(doc, visible, history)
    expect(own.next.textContent.trim()).toBe('Next trick')
    // A table's pair, earlier in the page, is passed over.
    const decoy = doc.createElement('div')
    decoy.innerHTML = '<button>Previous trick</button><button>Next trick</button>'
    doc.body.prepend(decoy)
    expect(trickButtons(doc, visible, history)).toEqual(own)
    expect(trickButtons(doc, visible).next.parentElement).toBe(decoy)
  })

  it('falls back to Previous card / Next card when BBO shows those', () => {
    const history = [...doc.querySelectorAll('deal-viewer')].find(visible)
    for (const b of doc.querySelectorAll('button')) {
      b.textContent = b.textContent.replace(/^(Previous|Next) trick$/, '$1 card')
    }
    const found = trickButtons(doc, visible, history)
    expect(found.unit).toBe('card')
    expect(found.next.textContent.trim()).toBe('Next card')
    expect(found.prev.textContent.trim()).toBe('Previous card')
  })

  it('refuses to draw on a different deal', () => {
    const board5 = parseLin(parseMhHand(fx('mh-hand-33873-board5.xml')).lin).deal
    expect(matchPanels(doc, board5, visible)).toBeNull()
  })
})

describe('drawing the deal', () => {
  it('numbers and marks only the error card, and does it only once', () => {
    const { hands } = matchPanels(doc, deal1, visible)
    const summary = summarizeTrace(entry1.trace, { declarer: 'S', mySeat: 'N' })
    drawDeal(hands, summary, doc)
    // Only the error is numbered.
    const badges = doc.querySelectorAll('.bc-dd-trick')
    expect(badges).toHaveLength(1)
    const sj = hands.flatMap((h) => h.cards).find((c) => c.code === 'SJ').el
    expect(sj.querySelector('.bc-dd-trick').textContent).toBe('T10')
    // West defends, so the badge reads +1: the defence gave a trick back.
    expect(sj.title).toBe('Defence gave back 1 trick — trick 10. Click to go to the trick.')
    // A one-trick error, the usual case, has no badge; the chip says it.
    expect(sj.querySelector('.bc-dd-cost')).toBeNull()
    expect(sj.style.backgroundColor).not.toBe('')

    // Redrawing changes nothing — what keeps the mutation observer quiet.
    const before = doc.body.innerHTML
    drawDeal(hands, summary, doc)
    expect(doc.body.innerHTML).toBe(before)

    // And the faces still read as cards once badged.
    expect(matchPanels(doc, deal1, visible)).not.toBeNull()

    clearDeal(doc)
    expect(doc.querySelectorAll('.bc-dd-trick')).toHaveLength(0)
    expect(doc.querySelectorAll('[data-bc-dd]')).toHaveLength(0)
  })
})

describe('the board list', () => {
  it('chips a board with errors, from the user’s seat', () => {
    const entries = new Map([[list.boards[0].resultkey, entry1]])
    drawIndex(doc, list, entries, 'kemistry', visible)
    const chips = doc.querySelectorAll('.bc-dd-chip')
    expect(chips).toHaveLength(1)
    // kemistry was dummy; only the side that erred gets a line.
    const lines = [...chips[0].children].map((l) =>
      [...l.children].map((c) => c.textContent).join(' ')
    )
    expect(lines).toEqual(['opp 1'])
    // Centred on the visible 46px row, not the taller cell.
    expect(chips[0].style.top).toBe('23px')
    // Three lines filling the row: 14px lines, 13px type.
    expect(chips[0].style.fontSize).toBe('13px')
    expect(
      chips[0].closest('result-list-item').querySelector('.cellClass').textContent.trim()
    ).toBe('1')
  })

  it('tags a checked board with no errors as clean, so it reads differently from an unchecked one', () => {
    const none = { errors: 0, tricks: 0 }
    expect(chipFor({ me: none, partner: none, opps: none }, 0)).toMatchObject({ clean: true })
    expect(chipFor(null, 0)).toMatchObject({ clean: true })
    const doc2 = doc
    const clean = { ...entry1, trace: entry1.trace.map((t) => ({ ...t, cost: 0 })) }
    drawIndex(doc2, list, new Map([[list.boards[0].resultkey, clean]]), 'kemistry', visible)
    expect(doc2.querySelector('.bc-dd-chip').textContent).toBe('clean')
  })

  it('shows nothing for a board not yet analysed', () => {
    drawIndex(doc, list, new Map(), 'kemistry', visible)
    expect(doc.querySelectorAll('.bc-dd-chip')).toHaveLength(0)
  })
})

describe('which list is on screen', () => {
  const resultCells = () =>
    [...doc.querySelectorAll('result-list-item')].map((r) =>
      r.querySelectorAll('.cellClass')[1].querySelector('.innerClass')
    )

  it('knows the list it loaded, with suit symbols and NT as BBO draws them', () => {
    expect(listOnScreen(doc, list, visible)).toBe(true)
  })

  it("refuses another event's list: My Table, seen 6 Nov 2026", () => {
    // Same board numbers, other results.
    const cells = resultCells()
    for (const [i, cell] of cells.entries()) cell.textContent = i % 2 ? '1NTN=' : '3♣W='
    expect(listOnScreen(doc, list, visible)).toBe(false)
  })

  it('refuses a list whose boards are still being played', () => {
    for (const cell of resultCells()) cell.textContent = ''
    expect(listOnScreen(doc, list, visible)).toBe(false)
  })

  it('refuses a list without a board shown on screen', () => {
    const short = { ...list, boards: list.boards.slice(1) }
    expect(listOnScreen(doc, short, visible)).toBe(false)
  })

  it("takes My Table's list a board at a time, checking the boards it knows", () => {
    // Only the boards opened so far are known; the rest are skipped, not failed.
    const opened = { boards: list.boards.slice(2, 4) }
    expect(listOnScreen(doc, opened, visible)).toBe(false)
    expect(listOnScreen(doc, opened, visible, { partial: true })).toBe(true)
    const wrong = { boards: [{ ...list.boards[2], result: '7NS=' }] }
    expect(listOnScreen(doc, wrong, visible, { partial: true })).toBe(false)
  })

  it('waits for BBO to write in a board it already knows, without dropping the rest', () => {
    // Built from the polls, a board is known before BBO shows it (8 Nov 2026).
    resultCells()[3].textContent = ''
    const known = { boards: list.boards.slice(0, 4) }
    expect(listOnScreen(doc, known, visible, { partial: true })).toBe(true)
  })

  it('matches a daylong\'s passed-out "P" to the "Pass" on screen, seen 7 Nov 2026', () => {
    resultCells()[0].textContent = 'Pass'
    const passed = { boards: [{ ...list.boards[0], result: 'P' }] }
    expect(listOnScreen(doc, passed, visible, { partial: true })).toBe(true)
  })

  it('lets one odd spelling through', () => {
    resultCells()[0].textContent = 'Passed out'
    expect(listOnScreen(doc, list, visible)).toBe(true)
  })
})

describe('which board is on screen', () => {
  // The table's viewer, outside History, holding the board just finished.
  function addTable(doc) {
    const shown = [...doc.querySelectorAll('deal-viewer')].find(visible)
    const table = doc.createElement('div')
    table.className = 'table-area'
    table.appendChild(shown.cloneNode(true))
    doc.body.appendChild(table)
    return { shown, table: table.firstChild }
  }

  it("draws on History's viewer, not the table's, when both show a known board (11 Nov 2026)", () => {
    const { shown } = addTable(doc)
    const hand = { hk: 'h1', deal: deal1 }
    // The table's copy comes later on the page, which the old rule preferred.
    const found = boardOnScreen(doc, [hand], visible)
    expect(found.matched.viewer).toBe(shown)
  })

  it('takes an earlier board shown in History over the latest board at the table', () => {
    const { shown, table } = addTable(doc)
    // `latest` differs from board 1 by a card moved between two hands, and the
    // table shows only the two hands it does not touch: it fits the table alone.
    const other = JSON.parse(JSON.stringify(deal1))
    const suit = ['S', 'H', 'D', 'C'].find((s) => other.N[s].length)
    other.E[suit].push(other.N[suit].shift())
    const panels = [...table.querySelectorAll('hand-diagram-panel')]
    for (const panel of panels) {
      const first = readPanel(panel)?.[0]?.code
      const holder =
        first &&
        ['N', 'E'].find((s) => deal1[s][first[0]].some((r) => solverCard(first[0] + r) === first))
      if (holder) panel.remove()
    }
    const latest = { hk: 'latest', deal: other }
    const earlier = { hk: 'earlier', deal: deal1 }
    const found = boardOnScreen(doc, [latest, earlier], visible)
    expect(found.hand.hk).toBe('earlier')
    expect(found.matched.viewer).toBe(shown)
  })

  it('keeps the board already showing when the hands left fit another too (23 Nov 2026)', () => {
    const shown = [...doc.querySelectorAll('deal-viewer')].find(visible)
    // `other` differs from board 1 by a card moved from North to East. With
    // those two hands played out of view, the two seats left fit both deals,
    // as four single cards did at trick 12.
    const other = JSON.parse(JSON.stringify(deal1))
    const suit = ['S', 'H', 'D', 'C'].find((s) => other.N[s].length)
    other.E[suit].push(other.N[suit].shift())
    for (const panel of [...shown.querySelectorAll('hand-diagram-panel')]) {
      const first = readPanel(panel)?.[0]?.code
      const holder =
        first &&
        ['N', 'E'].find((s) => deal1[s][first[0]].some((r) => solverCard(first[0] + r) === first))
      if (holder) panel.remove()
    }
    const board = { hk: 'board', deal: deal1 }
    const latest = { hk: 'latest', deal: other }
    // Loaded later, so tried first: the bug.
    expect(boardOnScreen(doc, boardsToTry(null, latest, [board, latest]), visible).hand.hk).toBe(
      'latest'
    )
    // Shown before the hands ran short: kept.
    expect(boardOnScreen(doc, boardsToTry(board, latest, [board, latest]), visible).hand.hk).toBe(
      'board'
    )
  })

  it('tries the board shown last, then the last loaded, then the rest, once each', () => {
    const a = { hk: 'a' }
    const b = { hk: 'b' }
    const c = { hk: 'c' }
    expect(boardsToTry(c, b, [a, b, c]).map((h) => h.hk)).toEqual(['c', 'b', 'a'])
    expect(boardsToTry(null, null, [a, b]).map((h) => h.hk)).toEqual(['a', 'b'])
  })

  it("falls back to the table's viewer when History shows no known board", () => {
    const { shown, table } = addTable(doc)
    shown.remove()
    const found = boardOnScreen(doc, [{ hk: 'h1', deal: deal1 }], visible)
    expect(found.matched.viewer).toBe(table)
  })
})

describe('the DD Details button', () => {
  it('sits under BBO’s deal menu, once', () => {
    const { viewer } = matchPanels(doc, deal1, visible)
    let clicks = 0
    const btn = syncPopout(doc, viewer, () => clicks++)
    expect(syncPopout(doc, viewer, () => clicks++)).toBe(btn)
    expect(doc.querySelectorAll(`#${POPOUT_ID}`)).toHaveLength(1)
    expect(btn.style.top).toBe('52px')
    btn.click()
    expect(clicks).toBe(1)
    syncPopout(doc, null)
    expect(doc.getElementById(POPOUT_ID)).toBeNull()
  })
})

describe('event totals', () => {
  it("sit in the footer, left of BBO's own totals and in their size", () => {
    const clean = { ...entry1, trace: entry1.trace.map((t) => ({ ...t, cost: 0 })) }
    const entries = new Map([
      [list.boards[0].resultkey, entry1],
      [list.boards[1].resultkey, clean],
    ])
    drawTotals(doc, list, entries, 'kemistry', visible)
    const el = doc.querySelector('.bc-dd-totals')
    expect(el.textContent).toBe('DD errorsme 0pd 0opp 1')
    expect(el.style.fontSize).toBe('22px')
    expect(el.title).toMatch(/2 of 12 boards/)
    // In the same row as BBO's 60.2%.
    expect(el.parentElement.textContent).toContain('60.2%')

    drawTotals(doc, list, new Map(), 'kemistry', visible)
    expect(doc.querySelector('.bc-dd-totals')).toBeNull()
  })
})

// A stand-in for BBO's viewer, behaving as measured on #33879: Next trick
// animates its trick a card per tick; Previous trick goes back a whole trick
// at once and is disabled at the start. A press mid-animation is ignored here;
// stepToTrick never makes one.
function fakeViewer({ lastCard = 52, played: start = 0 } = {}) {
  let played = start
  let animatingTo = null
  const tick = () => {
    if (animatingTo != null && played < animatingTo) played++
    if (played === animatingTo) animatingTo = null
  }
  const prev = {
    clicks: 0,
    get disabled() {
      return played === 0 && animatingTo == null
    },
    click() {
      prev.clicks++
      animatingTo = null
      played = Math.max(0, Math.ceil(played / 4) * 4 - 4)
    },
  }
  const next = {
    clicks: 0,
    get disabled() {
      return played >= lastCard
    },
    click() {
      next.clicks++
      if (animatingTo != null) return
      animatingTo = Math.min(lastCard, (Math.floor(played / 4) + 1) * 4)
      tick()
    },
  }
  return {
    prev,
    next,
    cards: () => 52 - played,
    sleep: async () => tick(),
    get played() {
      return played
    },
  }
}

describe('stepToTrick', () => {
  it('goes forward from where the viewer is, one press per trick', async () => {
    const v = fakeViewer({ played: 8 })
    expect(await stepToTrick({ ...v, trick: 7 })).toBe(7)
    expect(v.played).toBe(28)
    expect(v.next.clicks).toBe(5)
    expect(v.prev.clicks).toBe(0)
  })

  it('goes back with Previous, without replaying from the start', async () => {
    const v = fakeViewer({ played: 40 })
    expect(await stepToTrick({ ...v, trick: 4 })).toBe(4)
    expect(v.played).toBe(16)
    expect(v.next.clicks).toBe(0)
  })

  it('lets a trick still animating land before counting from it', async () => {
    const v = fakeViewer({ played: 12 })
    v.next.click() // trick 4 under way
    expect(await stepToTrick({ ...v, trick: 6 })).toBe(6)
    expect(v.played).toBe(24)
  })

  it('stops where a claimed board stops', async () => {
    const v = fakeViewer({ lastCard: 18 }) // claimed during trick 5
    await stepToTrick({ ...v, trick: 9 })
    expect(v.played).toBe(18)
  })
})

// BBO's card-at-a-time buttons: each press moves one card, at once.
function fakeCardViewer({ lastCard = 52, played: start = 0 } = {}) {
  let played = start
  const prev = {
    clicks: 0,
    get disabled() {
      return played === 0
    },
    click() {
      prev.clicks++
      played = Math.max(0, played - 1)
    },
  }
  const next = {
    clicks: 0,
    get disabled() {
      return played >= lastCard
    },
    click() {
      next.clicks++
      played = Math.min(lastCard, played + 1)
    },
  }
  return {
    prev,
    next,
    cards: () => 52 - played,
    sleep: async () => {},
    unit: 'card',
    get played() {
      return played
    },
  }
}

describe('stepToTrick, a card at a time', () => {
  it('goes forward to the end of the trick', async () => {
    const v = fakeCardViewer()
    expect(await stepToTrick({ ...v, trick: 3 })).toBe(3)
    expect(v.played).toBe(12)
    expect(v.next.clicks).toBe(12)
  })

  it('goes back from mid-trick', async () => {
    const v = fakeCardViewer({ played: 30 })
    expect(await stepToTrick({ ...v, trick: 5 })).toBe(5)
    expect(v.played).toBe(20)
    expect(v.prev.clicks).toBe(10)
  })

  it('stops where a claimed board stops', async () => {
    const v = fakeCardViewer({ lastCard: 18 })
    await stepToTrick({ ...v, trick: 9 })
    expect(v.played).toBe(18)
  })
})

describe('the animation tip', () => {
  it('calls a jump slow only when the animation held each card up', () => {
    expect(isSlowJump(24 * 60, 24)).toBe(false) // animation off: a poll a card
    expect(isSlowJump(24 * 400, 24)).toBe(true) // animation on
    expect(isSlowJump(2000, 2)).toBe(false) // too short to judge
  })

  it('shows once on the page, says where the setting is, and goes when dismissed', () => {
    showAnimationTip(doc)
    showAnimationTip(doc)
    const tips = doc.querySelectorAll(`#${ANIMATION_TIP_ID}`)
    expect(tips).toHaveLength(1)
    expect(tips[0].textContent).toContain('Settings')
    tips[0].querySelector('button').click()
    expect(doc.getElementById(ANIMATION_TIP_ID)).toBeNull()
  })
})

describe('the trick on the table', () => {
  it('marks nothing before any card is played, though BBO keeps cards there', () => {
    const { viewer } = matchPanels(doc, deal1, visible)
    const summary = summarizeTrace(entry1.trace, { declarer: 'S', mySeat: 'N' })
    drawTable(viewer, summary, visible)
    expect(viewer.querySelectorAll('[data-bc-dd-table]')).toHaveLength(0)
  })

  it('counts the cards still in the hands', () => {
    const { viewer } = matchPanels(doc, deal1, visible)
    expect(cardsInHands(viewer, visible)).toBe(52)
  })
})

// Trick 1 of board 1 played: its four cards leave the hands and land on the
// table, in BBO's markup. West led S4; North's S8 is made the error here so
// the table shows both marks at once.
function playTrick1(doc, viewer) {
  const SYM = { S: '♠', H: '♥', D: '♦', C: '♣' }
  const first4 = plays.slice(0, 4)
  for (const panel of viewer.querySelectorAll('hand-diagram-panel')) {
    for (const { el, code } of readPanel(panel) ?? []) {
      if (first4.includes(code)) el.closest('hand-diagram-card').remove()
    }
  }
  const table = [...viewer.querySelectorAll('.handDiagramCurrentTrickClass')]
  first4.forEach((code, i) => {
    table[i].querySelector('.innerDivClass').innerHTML =
      `<span>${SYM[code[0]]}</span>${code[1] === 'T' ? '10' : code[1]}`
  })
  return table
}

describe('the trick on the table, once played', () => {
  it('marks the lead, the winner and the error as the bridge-solver site does', () => {
    const { viewer } = matchPanels(doc, deal1, visible)
    const table = playTrick1(doc, viewer)
    const trace = entry1.trace.map((t) =>
      t.card === 'S8' ? { ...t, seat: 'N', cost: 1 } : { ...t, cost: 0 }
    )
    drawTable(viewer, summarizeTrace(trace, { declarer: 'S', mySeat: 'N', trump: 'N' }), visible)
    const face = (c) => c.querySelector('.innerDivClass').lastChild.textContent
    const marks = Object.fromEntries(
      table.map((c) => [c.querySelector('span').textContent + face(c), c.dataset.bcDdTable ?? ''])
    )
    expect(marks).toEqual({ '♠4': 'lead', '♠8': 'error', '♠Q': '', '♠A': 'won' })
    expect(table[0].style.boxShadow).toMatch(/inset 3px/)
    expect(table[0].querySelector('.bc-dd-lead')).not.toBeNull()
    // One trick: no badge, and the rank stays where BBO put it.
    expect(table[1].querySelector('.bc-dd-cost')).toBeNull()
    expect(table[1].querySelector('.innerDivClass').style.marginLeft).toBe('')

    // Redrawing reads the cards back through our own badge and changes nothing.
    const before = viewer.innerHTML
    drawTable(viewer, summarizeTrace(trace, { declarer: 'S', mySeat: 'N', trump: 'N' }), visible)
    expect(viewer.innerHTML).toBe(before)

    clearDeal(doc)
    expect(table[0].style.boxShadow).toBe('')
    expect(viewer.querySelectorAll('.bc-dd-lead, .bc-dd-cost')).toHaveLength(0)
    expect(doc.querySelectorAll('[data-bc-dd-table]')).toHaveLength(0)
  })
})

describe('Restart', () => {
  it("takes DD Details' place under the menu, and goes when there is nothing to restart", () => {
    const { viewer } = matchPanels(doc, deal1, visible)
    let n = 0
    const btn = syncRestart(doc, viewer, () => n++)
    // DD Details' own spot: a second row would cover BBO Helper's par box.
    expect(btn.style.top).toBe('52px')
    btn.click()
    expect(n).toBe(1)
    syncRestart(doc, viewer, null)
    expect(doc.getElementById(RESTART_ID)).toBeNull()
  })
})

describe('the cost badge', () => {
  it('appears only when an error cost more than one trick, signed by its effect on declarer', () => {
    const { viewer } = matchPanels(doc, deal1, visible)
    const table = playTrick1(doc, viewer)
    // North is dummy to South's 3NT: the declaring side gave two away.
    const trace = entry1.trace.map((t) =>
      t.card === 'S8' ? { ...t, seat: 'N', cost: 2 } : { ...t, cost: 0 }
    )
    drawTable(viewer, summarizeTrace(trace, { declarer: 'S', mySeat: 'N', trump: 'N' }), visible)
    expect(table[1].querySelector('.bc-dd-cost').textContent).toBe('−2')
    clearDeal(doc)
    expect(viewer.querySelectorAll('.bc-dd-cost')).toHaveLength(0)
    expect(table[1].querySelector('.innerDivClass').style.marginLeft).toBe('')
  })
})

describe('what the error should have been', () => {
  // The solver's real answer at board 1's trick-10 error (ddSolver.test.js).
  const node39 = {
    index: 39,
    seat: 'W',
    card: 'SJ',
    cost: 1,
    alternatives: [
      { card: 'SK', tricks: 11, cost: 1 },
      { card: 'SJ', tricks: 11, cost: 1 },
      { card: 'HA', tricks: 11, cost: 1 },
      { card: 'HQ', tricks: 10, cost: 0 },
    ],
  }
  const trace = [{ index: 39, seat: 'W', card: 'SJ', cost: 1 }]

  it('marks the cards the player held instead, while that trick is showing', () => {
    const alts = alternativesForTrick(trace, 10, new Map([[39, node39]]))
    // The card played is on the table, not in the hand.
    expect(alts).toEqual({
      W: {
        SK: { good: false, cost: 1 },
        HA: { good: false, cost: 1 },
        HQ: { good: true, cost: 0 },
      },
    })
    expect(alternativesForTrick(trace, 9, new Map([[39, node39]]))).toEqual({})
    expect(alternativesForTrick(trace, 10, new Map([[39, 'pending']]))).toEqual({})
  })

  it('draws them over the error marks in that hand, and takes them away again', () => {
    const { hands } = matchPanels(doc, deal1, visible)
    const summary = summarizeTrace(entry1.trace, { declarer: 'S', mySeat: 'N' })
    const alts = alternativesForTrick(trace, 10, new Map([[39, node39]]))
    drawDeal(hands, summary, doc, alts)
    const west = hands.find((h) => h.seat === 'W').cards
    const el = (code) => west.find((c) => c.code === code).el
    expect(el('HQ').title).toBe('Would have been double-dummy best here')
    // Red alone says one trick; a number only for more.
    expect(el('HA').querySelector('.bc-dd-trick')).toBeNull()
    expect(el('HA').title).toBe('Would also have lost 1 trick')
    // Not a card to jump from: it is no error of its own.
    expect(el('HQ').dataset.bcDd).toBeUndefined()

    drawDeal(hands, summary, doc, null)
    expect(el('HQ').title).toBe('')
    expect(el('SJ').querySelector('.bc-dd-trick').textContent).toBe('T10')
  })
})

// Differences seen between engines: the symbol may carry a variation selector,
// and a custom element holding only positioned children may have no box.
describe('reading the diagram across engines', () => {
  it('reads suit symbols that carry a variation selector', () => {
    const panel = [...doc.querySelectorAll('hand-diagram-panel')].find((p) =>
      p.querySelector('hand-diagram-card')
    )
    const before = readPanel(panel).map((c) => c.code)
    for (const sym of panel.querySelectorAll('.suitSymbolClass')) {
      sym.textContent = sym.textContent.trim() + '︎'
    }
    expect(readPanel(panel).map((c) => c.code)).toEqual(before)
  })

  it('counts an element with no box of its own as visible when a child has one', () => {
    const viewer = [...doc.querySelectorAll('deal-viewer')].find((v) =>
      v.querySelector('hand-diagram-card')
    )
    const rects = (n) => () => ({ length: n })
    // jsdom has no layout: give the panels and viewer no box, their children one.
    for (const el of [viewer, ...viewer.querySelectorAll('hand-diagram-panel')]) {
      el.getClientRects = rects(0)
      for (const child of el.children) child.getClientRects = rects(1)
    }
    for (const other of doc.querySelectorAll('deal-viewer')) {
      if (other !== viewer) other.getClientRects = rects(0)
    }
    expect(matchPanels(doc, deal1)).not.toBeNull()
  })
})
