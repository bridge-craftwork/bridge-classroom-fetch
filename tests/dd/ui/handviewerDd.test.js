import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  linOfViewer,
  readHands,
  playedSoFar,
  goTo,
  drawHands,
  drawTrick,
  drawRewind,
  drawCorner,
  rustyLinks,
  parParts,
} from '../../../src/dd/ui/handviewerDd.js'
import { parseMhHand } from '../../../src/shared/adapters/bbo/parsers/mhXml.js'
import { parseLin } from '../../../src/shared/adapters/bbo/parsers/lin.js'
import { DEFAULTS } from '../../../src/dd/lib/settings.js'
import { solverCard } from '../../../src/dd/lib/ddPlay.js'

const fx = (name) => readFileSync(join(import.meta.dirname, '../../../fixtures/bbo', name), 'utf8')
const { lin } = parseMhHand(fx('mh-hand-33873-board1.xml'))
const seatOfCard = {}
for (const [seat, suits] of Object.entries(parseLin(lin).deal)) {
  for (const [suit, ranks] of Object.entries(suits)) {
    for (const r of ranks) seatOfCard[solverCard(suit + r)] = seat
  }
}

// The live hand viewer's hands, #33873 board 1 before the first card.
let doc
beforeEach(() => {
  doc = new DOMParser().parseFromString(fx('handviewer-33873-board1.html'), 'text/html')
})
const find = (rows, code) => rows.flatMap((r) => r.cards).find((c) => c.code === code)

describe('the board in the address', () => {
  const page = 'https://www.bridgebase.com/tools/handviewer.html'
  const never = () => {
    throw new Error('asked for something')
  }

  it('is read from lin=, asking for nothing', async () => {
    expect(await linOfViewer(`${page}?lin=${encodeURIComponent(lin)}`, never)).toBe(lin)
  })

  it('is asked for as the page asks, when the address only names it', async () => {
    const asked = []
    const got = await linOfViewer(`${page}?myhand=M-4748677413-1793548800`, async (url, opts) => {
      asked.push([url, opts.credentials])
      return { ok: true, text: async () => `<lin id="4748677413" err="0">${lin}\n</lin>` }
    })
    expect(got).toBe(lin)
    expect(asked).toEqual([
      ['https://www.bridgebase.com/tools/mh.php?id=M-4748677413-1793548800', 'omit'],
    ])
  })

  it('is null for a vugraph file, loose hands or an odd id', async () => {
    expect(await linOfViewer(`${page}?linurl=x&lin=md|1|`, never)).toBeNull()
    expect(await linOfViewer(`${page}?s=sakq&n=sjt9`, never)).toBeNull()
    expect(await linOfViewer(`${page}?myhand=../x`, never)).toBeNull()
  })
})

describe("reading the viewer's hands", () => {
  it('reads all 52 cards, each in the hand that was dealt it', () => {
    const rows = readHands(doc, seatOfCard)
    expect(rows).toHaveLength(16)
    expect(rows.flatMap((r) => r.cards)).toHaveLength(52)
    expect(playedSoFar(rows)).toBe(0)
  })

  it('counts a played card, in grey or gone', () => {
    find(readHands(doc, seatOfCard), 'S4').el.querySelector('font').setAttribute('color', '808080')
    expect(playedSoFar(readHands(doc, seatOfCard))).toBe(1)
    find(readHands(doc, seatOfCard), 'S8').el.innerHTML = ' '
    expect(playedSoFar(readHands(doc, seatOfCard))).toBe(2)
  })

  it('is null when another deal, or no hand diagram, is on screen', () => {
    expect(readHands(doc, { ...seatOfCard, S4: 'N' })).toBeNull()
    doc.querySelector('.suitHoldingDivStyle').style.visibility = 'hidden'
    expect(readHands(doc, seatOfCard)).toBeNull()
  })
})

describe('marking the cards', () => {
  const summary = { cards: { SJ: { trick: 10, cost: 1, signed: 1 } } }

  it('marks an error with its trick, and takes it away again', () => {
    drawHands(doc, readHands(doc, seatOfCard), summary)
    const { el } = find(readHands(doc, seatOfCard), 'SJ')
    expect(el.dataset.bcDd).toBe('10:1')
    expect(el.textContent).toBe('JT10')
    expect(doc.querySelectorAll('[data-bc-dd-mark]')).toHaveLength(1)
    drawHands(doc, readHands(doc, seatOfCard), null)
    expect(doc.querySelectorAll('[data-bc-dd-mark], .bc-dd-trick')).toHaveLength(0)
    expect(el.style.backgroundColor).toBe('')
  })

  it('puts the badge back when BBO rewrites the suit', () => {
    drawHands(doc, readHands(doc, seatOfCard), summary)
    const { el } = find(readHands(doc, seatOfCard), 'SJ')
    el.innerHTML = '<font color="808080">J</font>'
    drawHands(doc, readHands(doc, seatOfCard), summary)
    expect(el.textContent).toBe('JT10')
  })

  it('does not leave its colours on another card, or on an empty place', () => {
    drawHands(doc, readHands(doc, seatOfCard), summary)
    const { el } = find(readHands(doc, seatOfCard), 'SJ')
    el.innerHTML = ' '
    drawHands(doc, readHands(doc, seatOfCard), summary)
    expect(el.style.backgroundColor).toBe('')
    expect(el.dataset.bcDd).toBeUndefined()
  })

  it('shows alternatives on cards still held, not on those already played', () => {
    const { seat } = { seat: seatOfCard.SK }
    const alts = { [seat]: { SK: { good: true, cost: 0 }, S7: { good: false, cost: 1 } } }
    find(readHands(doc, seatOfCard), 'S7').el.querySelector('font').setAttribute('color', '808080')
    const rows = readHands(doc, seatOfCard)
    drawHands(doc, rows, summary, alts)
    expect(find(rows, 'SK').el.dataset.bcDdMark).toBe('SK:alt:good')
    expect(find(rows, 'S7').el.dataset.bcDdMark).toBeUndefined()
  })
})

describe('the trick on the table', () => {
  const summary = {
    cards: {
      S4: { trick: 1, lead: true, won: false, cost: 0, signed: 0 },
      SA: { trick: 1, lead: false, won: true, cost: 0, signed: 0 },
      SQ: { trick: 1, lead: false, won: false, cost: 2, signed: -2 },
    },
  }

  it('marks the lead, the winner and an error, whose badge is not read as its rank', () => {
    const table = [...doc.querySelectorAll('.trickCardStyle')]
    ;['♠4', '♠Q', '♠A'].forEach((text, i) => {
      table[i].innerHTML = `<font>${text[0]}</font><font>${text[1]}</font>`
      table[i].style.visibility = 'visible'
    })
    drawTrick(doc, summary, 4)
    drawTrick(doc, summary, 4)
    expect(table.map((c) => c.title)).toEqual([
      'Led',
      "Declarer's side lost 2 tricks",
      'Won the trick',
      '',
    ])
    expect(table[1].querySelectorAll('.bc-dd-cost')).toHaveLength(1)
    expect(table.map((c) => c.querySelectorAll('.bc-dd-lead').length)).toEqual([1, 0, 0, 0])
    drawTrick(doc, null, 4)
    expect(table.every((c) => !c.title && !c.querySelector('.bc-dd-cost, .bc-dd-lead'))).toBe(true)
  })
})

describe('Rewind', () => {
  it('is coloured while a trick shows, and given back its own look after', () => {
    const d = new DOMParser().parseFromString(
      '<input type="button" id="rewindButton" style="width: 5em;">',
      'text/html'
    )
    const button = d.getElementById('rewindButton')
    drawRewind(d, true)
    drawRewind(d, true)
    expect(button.style.color).toBe('rgb(255, 255, 255)')
    expect(button.title).toMatch(/another trick/)
    drawRewind(d, false)
    expect(button.style.cssText).toBe('width: 5em;')
    expect(button.title).toBe('')
  })
})

// BBO's viewer as its source has it: Next deals one card and the rest of the
// trick on a timer; a second press finishes the trick first, then starts another.
function fakeViewer({ cards, cardByCard = false, at = 0 }) {
  const v = { at, auto: false, next: {}, prev: {} }
  const finish = () => {
    if (v.auto) v.at = Math.min(cards, Math.ceil(v.at / 4) * 4)
    v.auto = false
  }
  const sync = () => {
    v.next.disabled = v.at >= cards
    v.prev.disabled = v.at <= 0
  }
  v.next.click = () => {
    finish()
    if (v.at < cards) v.at++
    v.auto = !cardByCard && v.at % 4 !== 0
    sync()
  }
  v.prev.click = () => {
    finish()
    do v.at--
    while (!cardByCard && v.at % 4 !== 0)
    sync()
  }
  sync()
  return v
}

describe('going to a trick', () => {
  for (const cardByCard of [false, true]) {
    it(`gets there from anywhere, ${cardByCard ? 'a card' : 'a trick'} at a time`, () => {
      for (const cards of [52, 38]) {
        for (let at = 0; at <= cards; at += cardByCard ? 3 : 4) {
          for (let trick = 1; trick <= Math.ceil(cards / 4); trick++) {
            const v = fakeViewer({ cards, cardByCard, at })
            const target = Math.min(4 * trick, cards)
            expect(goTo({ next: v.next, prev: v.prev, played: () => v.at, target })).toBe(true)
            expect(v.at).toBe(target)
            expect(v.auto && v.at < cards).toBe(false)
          }
        }
      }
    })
  }
})

describe('the corner', () => {
  const table = {
    tricks: [
      [7, 8, 11, 3, 5],
      [6, 5, 2, 10, 3],
      [7, 8, 11, 3, 5],
      [6, 5, 2, 10, 3],
    ],
    par: 'EW 5SX-1',
    parScore: 'EW -200',
  }
  const at = { contract: '4S', declarer: 'W', pending: false }

  it('writes par as the solver gives it', () => {
    const text = (...a) =>
      parParts(...a)
        ?.map((p) => p.text)
        .join('')
    expect(text('EW 5SX-1', 'EW -200')).toBe('Par: EW 5♠x−1 (−200)')
    expect(text('NS 3N+1', 'NS 430')).toBe('Par: NS 3NT+1 (430)')
    expect(text('NS 4S=; NS 4H=', 'NS 420')).toBe('Par: NS 4♠=, NS 4♥= (420)')
    expect(text(null, null)).toBeUndefined()
  })

  it("takes the place of BBO Helper's, from before ours arrives until it is hidden", () => {
    const theirs = doc.createElement('div')
    theirs.id = 'bhDoubleDummy'
    const felt = doc.getElementById('theDiv')
    felt.append(theirs)
    drawCorner(doc, null, { ...at, pending: true })
    expect(felt.classList.contains('bc-dd-owns')).toBe(true)
    drawCorner(doc, table, at)
    drawCorner(doc, table, at)
    expect(felt.querySelectorAll('.bc-dd-table')).toHaveLength(1)
    expect(felt.querySelector('.bc-dd-table').textContent).toContain('Par: EW 5♠x−1 (−200)')
    expect(doc.getElementById('bc-dd-table-style').textContent).toContain('#bhDoubleDummy')
    drawCorner(doc, null, at)
    expect(felt.querySelector('.bc-dd-table')).toBeNull()
    expect(felt.classList.contains('bc-dd-owns')).toBe(false)
  })

  const lin1 =
    'md|1SJ73HQJT5DKCAKJ65,SKQ82HA983DA65CQT,ST6HK42DQ8742C987,|sv|e|mb|1C|mb|p|mb|p|mb|p|'

  it('puts the links under the table, opening in a new tab, and moves them with the settings', () => {
    const felt = doc.getElementById('theDiv')
    const both = rustyLinks(lin1, DEFAULTS)
    expect(both.map((l) => l.text)).toEqual(['Explore auction', 'Open in Rusty'])
    drawCorner(doc, table, { ...at, links: both })
    const anchors = [...felt.querySelectorAll('.bc-dd-table .bc-dd-links a')]
    expect(anchors.map((a) => a.textContent)).toEqual(['Explore auction', 'Open in Rusty'])
    expect(anchors.every((a) => a.target === '_blank' && a.rel.includes('noopener'))).toBe(true)
    expect(anchors[0].href).toContain('/explorer.html?')
    expect(anchors[1].href).toContain('#deal=')

    // One link off: the box is drawn again with the one.
    const one = rustyLinks(lin1, { ...DEFAULTS, exploreLink: false })
    drawCorner(doc, table, { ...at, links: one })
    expect(felt.querySelectorAll('.bc-dd-table')).toHaveLength(1)
    expect([...felt.querySelectorAll('.bc-dd-links a')].map((a) => a.textContent)).toEqual([
      'Open in Rusty',
    ])
  })

  it('keeps the links when the table is off, and drops them when both are', () => {
    const felt = doc.getElementById('theDiv')
    drawCorner(doc, null, { ...at, links: rustyLinks(lin1, DEFAULTS) })
    expect(felt.querySelector('.bc-dd-table .bc-dd-links')).not.toBeNull()
    expect(felt.querySelector('.bc-dd-table table')).toBeNull()
    expect(rustyLinks(lin1, { ...DEFAULTS, exploreLink: false, openInRustyLink: false })).toBeNull()
    drawCorner(doc, null, { ...at, links: null })
    expect(felt.querySelector('.bc-dd-table')).toBeNull()
  })
})
