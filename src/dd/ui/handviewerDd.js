// The double-dummy review on BBO's hand viewer (tools/handviewer.html): the same
// marks as in History (bboDdOverlay.js), on a page built quite differently.
//
//   • every card that cost a trick is marked with its trick; clicking it goes there
//   • with that trick on the table, what the hand could have played instead
//   • the table and par in the corner under West, in place of BBO Helper's
//
// The viewer is BBO's older page: four .handDivStyle in the order S, W, N, E, each
// card a .cardDivStyle placed by inline `left`, rewritten whole whenever its suit
// changes. Played cards stay in the hand in grey, unless its Options hide them.
// The marks are put back after each rewrite, and the cards spaced out again to
// make room for them. Checked against the live page, 20 Dec 2026.

import { parseLin, deriveContract } from '../../shared/adapters/bbo/parsers/lin.js'
import { summarizeTrace, solverCard, trumpOf } from '../lib/ddPlay.js'
import { buildDdRows, collapseDdRows } from '../lib/ddTable.js'
import {
  alternativesForTrick,
  altMark,
  costPill,
  costText,
  errorMark,
  rankOf,
  suitIn,
  BADGE_CLASS,
  CHEVRON_CLASS,
  PILL_CLASS,
  COST_CHIP,
  LEAD_BG,
  LEAD_BAR,
  WON_BG,
} from './bboDdOverlay.js'
import { buildTable, ensureStyle, DD_TABLE_CLASS, OWNS_CLASS } from './ddTableView.js'
import { toggleLabel, TOGGLE_ITEM_ID } from './ddMenu.js'
import { buildRustyLinks } from '../lib/rustyLinks.js'
import { DEFAULTS } from '../lib/settings.js'

export const LINKS_CLASS = 'bc-dd-links'

const PLAYED_GREY = /^#?808080$/
const RED = '#d32f2f'

// ── Reading the page ─────────────────────────────────────────────────────────

/** The LIN behind a hand viewer address, or null: carried whole in `lin=`, or
 *  named by `myhand=`, which is asked for exactly as the page itself asks. Other
 *  forms (a vugraph file, hands given one by one, the deal editor) are left alone. */
export async function linOfViewer(href, fetchImpl) {
  const params = new URL(href).searchParams
  if (params.get('linurl')) return null
  const id = params.get('myhand')
  if (id) {
    if (!/^[\w-]{1,60}$/.test(id)) return null
    const res = await fetchImpl(`https://www.bridgebase.com/tools/mh.php?id=${id}`, {
      credentials: 'omit',
    })
    if (!res.ok) return null
    const doc = new DOMParser().parseFromString(await res.text(), 'application/xml')
    const lin = doc.documentElement?.tagName === 'lin' ? doc.documentElement.textContent.trim() : ''
    return lin.includes('md|') ? lin : null
  }
  const lin = params.get('lin')
  return lin?.includes('md|') ? lin : null
}

/** The four hands on screen, [{ seat, row, cards: [{ el, code, played }] }] one per
 *  suit, or null when they do not hold this deal: pictures of cards, hidden hands,
 *  or another deal. `seatOfCard` is the deal. */
export function readHands(doc, seatOfCard) {
  const rows = []
  const hands = doc.querySelectorAll('#theDiv .handDivStyle')
  if (hands.length !== 4) return null
  for (const hand of hands) {
    for (const row of hand.querySelectorAll('.suitHoldingDivStyle')) {
      const suit = suitIn(row.parentElement.querySelector('.suitSymbolDivStyle')?.textContent)
      if (!suit) return null
      if (row.style.visibility === 'hidden') return null
      const cards = []
      for (const el of row.querySelectorAll('.cardDivStyle')) {
        const font = el.querySelector('font')
        const rank = font && rankOf(font.textContent)
        if (!rank) continue
        cards.push({ el, code: suit + rank, played: PLAYED_GREY.test(font.getAttribute('color')) })
      }
      const seats = new Set(cards.map((c) => seatOfCard[c.code]))
      if (seats.size > 1 || seats.has(undefined)) return null
      rows.push({ seat: [...seats][0] ?? null, row, cards })
    }
  }
  return rows.some((r) => r.cards.length) ? rows : null
}

/** How many cards have been played, by what is left in the hands. */
export function playedSoFar(rows) {
  return 52 - rows.reduce((n, r) => n + r.cards.filter((c) => !c.played).length, 0)
}

// ── Going to a trick ─────────────────────────────────────────────────────────

/** Puts the viewer at `target` cards played, with its own Next and Previous.
 *
 *  Next deals out a trick over two seconds, but a second press finishes it at
 *  once, so pressing without pause runs through the play instantly. That leaves
 *  the viewer one card into the trick after; Previous then takes that card back.
 *  Works the same when it is set to advance a card at a time. Returns whether it
 *  got there. */
export function goTo({ next, prev, played, target }) {
  for (let i = 0; i < 120 && played() < target && !next.disabled; i++) next.click()
  for (let i = 0; i < 120 && played() > target && !prev.disabled; i++) prev.click()
  return played() === target
}

// ── Drawing ──────────────────────────────────────────────────────────────────

function unmark(el) {
  for (const added of el.querySelectorAll(`.${BADGE_CLASS}, .${PILL_CLASS}`)) added.remove()
  Object.assign(el.style, { backgroundColor: '', borderRadius: '', cursor: '' })
  delete el.dataset.bcDd
  delete el.dataset.bcDdMark
  el.removeAttribute('title')
}

/** Mark the cards: errors with their trick, alternatives in green and red.
 *  Idempotent, though BBO reuses one element for different cards and empties it
 *  each time, taking the badge but leaving our colours. */
export function drawHands(doc, rows, summary, alternatives = null) {
  for (const { seat, row, cards } of rows) {
    const held = new Map(cards.map((c) => [c.el, c]))
    let changed = false
    for (const el of row.querySelectorAll('.cardDivStyle')) {
      const card = held.get(el)
      const alt = card && !card.played ? alternatives?.[seat]?.[card.code] : null
      const mark = alt ? altMark(alt) : card ? errorMark(summary?.cards[card.code]) : null
      const want = mark ? `${card.code}:${mark.key}` : ''
      const intact = !want.includes(':error:') || el.querySelector(`.${BADGE_CLASS}`)
      if ((el.dataset.bcDdMark ?? '') === want && intact) continue
      if (el.dataset.bcDdMark !== undefined) unmark(el)
      changed = true
      if (!mark) continue
      el.dataset.bcDdMark = want
      mark.apply(el, doc)
      const badge = el.querySelector(`.${BADGE_CLASS}`)
      if (badge) badge.style.margin = '0 1px'
    }
    if (changed || row.querySelector('[data-bc-dd-mark]')) spaceOut(row, cards)
  }
}

// BBO places each card by the width of those before it, measured without our
// badges, so a marked suit is placed again, in smaller type if it must be. BBO's
// own size is kept to go back to; a size that is not ours is BBO's new one.
const sizes = new WeakMap() // suit row → { base, ours }
function spaceOut(row, cards) {
  if (!cards.length) return
  const now = Number.parseFloat(cards[0].el.style.fontSize)
  if (!now) return
  const held = sizes.get(row)
  const base = held && held.ours === now ? held.base : now
  let size = base
  for (; ; size -= 1) {
    let left = 0
    for (const { el } of cards) {
      if (Number.parseFloat(el.style.fontSize) !== size) el.style.fontSize = `${size}px`
      if (Number.parseFloat(el.style.left) !== left) el.style.left = `${left}px`
      left += el.clientWidth + 1
    }
    if (size <= 8 || left <= row.clientWidth) break
  }
  sizes.set(row, { base, ours: size })
}

/** Mark the cards on the table: which led, which won, which was an error. */
export function drawTrick(doc, summary, played) {
  const showing = Math.ceil(played / 4)
  for (const el of doc.querySelectorAll('#theDiv .trickCardStyle')) {
    const text = el.querySelector(`.${PILL_CLASS}`) ? el.dataset.bcDdCard : el.textContent
    const suit = suitIn(text)
    const rank = rankOf(String(text).replace(/[♠♥♦♣\s\uFE0E\uFE0F]/gu, ''))
    const info = suit && rank ? summary?.cards[suit + rank] : null
    const here = !!info && info.trick === showing && el.style.visibility !== 'hidden'
    const error = here && info.cost > 0
    const won = here && info.won && played % 4 === 0
    const want = here
      ? [info.lead && 'lead', won && 'won', error && 'error'].filter(Boolean).join()
      : ''
    const key = want && `${suit}${rank}:${want}`
    const pill = error && Math.abs(info.signed) > 1
    if ((el.dataset.bcDdTable ?? '') === key && (!pill || el.querySelector(`.${PILL_CLASS}`)))
      continue
    for (const added of el.querySelectorAll(`.${PILL_CLASS}, .${CHEVRON_CLASS}`)) added.remove()
    Object.assign(el.style, { backgroundColor: '', backgroundImage: '', boxShadow: '' })
    el.removeAttribute('title')
    delete el.dataset.bcDdTable
    if (!key) continue
    el.dataset.bcDdTable = key
    el.dataset.bcDdCard = text
    if (info.lead) {
      // In em, not px: the viewer scales its cards to the window, and a fixed
      // 4px bar all but vanished on an iPad's large cards. The chevron is the
      // one the live table draws, sized the same way.
      el.style.backgroundColor = LEAD_BG
      el.style.boxShadow = `inset 0.12em 0 0 ${LEAD_BAR}`
      const chevron = doc.createElement('span')
      chevron.className = CHEVRON_CLASS
      Object.assign(chevron.style, {
        position: 'absolute',
        left: '0.12em',
        top: '50%',
        transform: 'translateY(-50%)',
        width: '0.16em',
        height: '0.5em',
        background: LEAD_BAR,
        clipPath: 'polygon(0 0, 0 100%, 100% 50%)',
        pointerEvents: 'none',
      })
      el.append(chevron)
    }
    if (won) el.style.backgroundColor = WON_BG
    if (error) el.style.backgroundImage = `linear-gradient(${COST_CHIP}, ${COST_CHIP})`
    if (pill) {
      const badge = costPill(doc, info.signed)
      Object.assign(badge.style, {
        position: 'absolute',
        top: '-0.6em',
        right: '-0.6em',
        margin: '0',
      })
      el.append(badge)
    }
    el.title = [info.lead && 'Led', won && 'Won the trick', error && costText(info.signed)]
      .filter(Boolean)
      .join(' · ')
  }
}

/** BBO's Rewind, coloured while a trick is showing: on a small screen it is not
 *  obvious that it is the way back to the start, where every mark can be
 *  tapped again. Its own look comes back when the play is rewound or the marks
 *  are off. */
export function drawRewind(doc, show) {
  const button = doc.getElementById('rewindButton')
  if (!button) return
  const lit = button.dataset.bcDdRewind !== undefined
  if (show === lit) return
  if (show) {
    button.dataset.bcDdRewind = button.style.cssText
    Object.assign(button.style, {
      backgroundColor: LEAD_BAR,
      borderColor: LEAD_BAR,
      color: '#fff',
    })
    button.title = 'Back to the start, to choose another trick'
  } else {
    button.style.cssText = button.dataset.bcDdRewind
    delete button.dataset.bcDdRewind
    button.removeAttribute('title')
  }
}

const GLYPH = { C: '♣', D: '♦', H: '♥', S: '♠', N: 'NT', NT: 'NT' }

/** The solver's par ("EW 5SX-1", "EW -200") as text to draw, [{ text, color }]:
 *  "Par: EW 5♠x−1 (−200)". Null when there is none. */
export function parParts(par, parScore) {
  if (typeof par !== 'string' || !par.trim()) return null
  const out = [{ text: 'Par: ' }]
  par.split(';').forEach((part, i) => {
    const m = /^\s*(NS|EW|[NESW])\s+([1-7])(NT|N|[CDHS])(X{0,2})(=|[+-]\d+)?\s*$/i.exec(part)
    if (!m) return
    const strain = m[3].toUpperCase()
    if (i) out.push({ text: ', ' })
    out.push({ text: `${m[1].toUpperCase()} ${m[2]}` })
    out.push({ text: GLYPH[strain], color: strain === 'D' || strain === 'H' ? RED : undefined })
    out.push({ text: m[4].toLowerCase() + (m[5] ?? '').replace('-', '−') })
  })
  if (out.length === 1) return null
  const score = /(-?\d+)\s*$/.exec(parScore ?? '')?.[1]
  if (score) out.push({ text: ` (${score.replace('-', '−')})` })
  return out
}

/** The links under the table: [{ text, href, title }] as anchors that open in a
 *  new tab. */
export function buildLinks(doc, links) {
  const row = doc.createElement('div')
  row.className = LINKS_CLASS
  Object.assign(row.style, {
    display: 'flex',
    gap: '0.6em',
    justifyContent: 'center',
    padding: '0.25em 0.4em',
    fontSize: '0.8em',
    fontWeight: '700',
    whiteSpace: 'nowrap',
  })
  for (const { text, href, title } of links) {
    const a = doc.createElement('a')
    a.textContent = text
    a.href = href
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.title = title ?? ''
    Object.assign(a.style, { color: '#1a5fb4', textDecoration: 'underline', cursor: 'pointer' })
    row.append(a)
  }
  return row
}

/** The links the settings ask for, for the board in `lin`; null for none. */
export function rustyLinks(lin, settings) {
  const urls = buildRustyLinks(lin, settings)
  if (!urls) return null
  const links = []
  if (settings.exploreLink) {
    links.push({
      text: 'Explore auction',
      href: urls.explore,
      title: "Open this auction in Rusty's auction explorer, to try other calls",
    })
  }
  if (settings.openInRustyLink) {
    links.push({
      text: 'Open in Rusty',
      href: urls.open,
      title: 'Open this deal and auction in Rusty, with its reasoning (X-ray) on',
    })
  }
  return links.length ? links : null
}

/** Our table and par in the corner under West's hand, in place of BBO Helper's.
 *  `pending`: ours is on its way, so theirs is hidden already. */
export function drawCorner(doc, table, { contract, declarer, pending, links = null }) {
  const felt = doc.getElementById('theDiv')
  if (!felt) return
  const rows = collapseDdRows(buildDdRows(table?.tricks, { contract, declarer, par: table?.par }))
  felt.classList.toggle(OWNS_CLASS, !!(rows || pending))
  ensureStyle(doc)
  let box = felt.querySelector(`.${DD_TABLE_CLASS}`)
  // What the box holds: the table (once there is one) and the links. A box that
  // holds something else is drawn again.
  const sig = [rows ? 'table' : '', ...(links ?? []).map((l) => l.href)].join(' ')
  if (box && box.dataset.bcDdSig !== sig) {
    box.remove()
    box = null
  }
  if (!rows && !links) return
  if (!box) {
    box = doc.createElement('div')
    box.className = DD_TABLE_CLASS
    box.dataset.bcDdSig = sig
    Object.assign(box.style, {
      position: 'absolute',
      border: '1px solid #808080',
      background: '#fff',
      fontFamily: 'arial, sans-serif',
      lineHeight: '1.15',
    })
    if (rows) {
      const grid = buildTable(doc, rows, contract ?? '')
      // The page has no doctype, and tables there do not inherit their type size.
      Object.assign(grid.style, { fontSize: 'inherit', lineHeight: 'inherit', width: '100%' })
      box.append(grid)
    }
    const par = rows ? parParts(table.par, table.parScore) : null
    if (par) {
      const line = doc.createElement('div')
      Object.assign(line.style, { padding: '0.25em 0.4em', fontSize: '0.85em', fontWeight: '700' })
      line.style.whiteSpace = 'nowrap'
      for (const { text, color } of par) {
        const span = doc.createElement('span')
        span.textContent = text
        if (color) span.style.color = color
        line.append(span)
      }
      box.append(line)
    }
    if (links) box.append(buildLinks(doc, links))
    felt.append(box)
  }
  const [south, west] = felt.querySelectorAll('.handDivStyle')
  if (!south || !west) return
  const top = west.offsetTop + west.offsetHeight
  const bottom = Math.max(south.offsetTop + south.offsetHeight, top)
  const layout = [top, bottom, west.offsetLeft, west.offsetWidth, south.offsetLeft].join()
  if (box.dataset.bcDdLayout === layout) return
  box.dataset.bcDdLayout = layout
  const wide = Math.min(west.offsetWidth, south.offsetLeft - west.offsetLeft)
  for (let size = 40; size >= 9; size -= 1) {
    box.style.fontSize = `${size}px`
    if (box.offsetWidth <= 0.94 * wide && box.offsetHeight <= 0.92 * (bottom - top)) break
  }
  box.style.left = `${Math.round(west.offsetLeft + (wide - box.offsetWidth) / 2)}px`
  box.style.top = `${Math.round(top + (bottom - top - box.offsetHeight) / 2)}px`
}

/** "Hide / Show Bridge Craftwork DD" in the viewer's Options menu, beside BBO's. */
export function syncOptionsItem(doc, enabled, onToggle) {
  const like = doc.getElementById('cardbycard')
  if (!like) return
  let cell = doc.getElementById(TOGGLE_ITEM_ID)
  if (!cell) {
    const row = like.closest('tr').cloneNode(true)
    cell = row.cells[0]
    cell.id = TOGGLE_ITEM_ID
    cell.addEventListener('mouseenter', () => (cell.style.backgroundColor = '#99CCCC'))
    cell.addEventListener('mouseleave', () => (cell.style.backgroundColor = '#E2E1B5'))
    // Not stopped: the page closes its menu on any click.
    cell.addEventListener('click', onToggle)
    like.closest('tr').parentElement.append(row)
  }
  if (cell.textContent !== toggleLabel(enabled)) cell.textContent = toggleLabel(enabled)
}

// ── Putting it together ──────────────────────────────────────────────────────

/** Starts the review of the board in `lin`. `key` is what its analysis is cached
 *  under. Returns { render, schedule, setEnabled, setSettings }. */
export function startHandviewerDd({
  doc,
  win,
  lin,
  key,
  sendMessage,
  onToggle = () => {},
  settings: initial = DEFAULTS,
}) {
  const { deal, auction, dealer, play } = parseLin(lin)
  const { contract, declarer } = deriveContract(auction, dealer)
  const seatOfCard = {}
  for (const [seat, suits] of Object.entries(deal)) {
    for (const [suit, ranks] of Object.entries(suits)) {
      for (const r of ranks) seatOfCard[solverCard(suit + r)] = seat
    }
  }
  let enabled = true
  let settings = initial
  let links = rustyLinks(lin, settings)
  let entry = null
  let failed = false
  let summary = null
  let jumping = false
  const nodes = new Map() // play index → dd_play_node's answer

  // Play lets the user try other cards; its button then reads Exit. The marks
  // are about what was played, so they stand aside.
  const exploring = () => doc.getElementById('playButton')?.value === 'Exit'

  let queued = false
  function schedule() {
    if (queued) return
    queued = true
    win.requestAnimationFrame(() => {
      queued = false
      render()
    })
  }

  function alternativesAt(played) {
    if (!played || (played % 4 !== 0 && played !== play.length)) return null
    const showing = Math.ceil(played / 4)
    for (const t of entry.trace) {
      if (Math.floor(t.index / 4) + 1 !== showing || !(t.cost > 0) || nodes.has(t.index)) continue
      nodes.set(t.index, null)
      sendMessage({ type: 'dd-node', lin, node: t.index })
        .then((res) => {
          if (res?.type === 'dd-node') nodes.set(t.index, res.node)
          schedule()
        })
        .catch(() => {})
    }
    return alternativesForTrick(entry.trace, showing, nodes)
  }

  function render() {
    if (jumping) return
    syncOptionsItem(doc, enabled, onToggle)
    const table = enabled && settings.handviewerTable
    drawCorner(doc, table ? entry?.table : null, {
      contract,
      declarer,
      pending: table && !entry && !failed,
      links: enabled ? links : null,
    })
    const rows = readHands(doc, seatOfCard)
    const on = enabled && settings.handviewerReview && !!summary && !exploring()
    if (rows) {
      const played = playedSoFar(rows)
      drawHands(doc, rows, on ? summary : null, on ? alternativesAt(played) : null)
      drawTrick(doc, on ? summary : null, played)
      drawRewind(doc, on && played > 0)
    } else {
      drawTrick(doc, null, 0)
      drawRewind(doc, false)
    }
  }

  function jumpTo(trick) {
    const next = doc.getElementById('nextButton')
    const prev = doc.getElementById('undoButton')
    if (!next || !prev) return
    // BBO's DD numbers ask its server again at every card, so they are put away
    // for the length of the jump and brought back at the end of it.
    const dd = doc.getElementById('gibButton')
    const numbers = !!dd && !dd.disabled && !!doc.querySelector('#theDiv > .gibDivStyle')
    if (numbers) dd.click()
    jumping = true
    try {
      goTo({
        next,
        prev,
        target: Math.min(4 * trick, play.length),
        played: () => {
          const rows = readHands(doc, seatOfCard)
          if (!rows) throw new Error('the hands are not on screen')
          return playedSoFar(rows)
        },
      })
    } catch (err) {
      console.warn('[bc] could not go to the trick:', err?.message ?? err)
    } finally {
      jumping = false
      if (numbers && !dd.disabled) dd.click()
      render()
    }
  }

  doc.addEventListener(
    'click',
    (e) => {
      const card =
        enabled &&
        settings.handviewerReview &&
        !exploring() &&
        e.target?.closest?.('.cardDivStyle[data-bc-dd]')
      if (!card) return
      e.stopPropagation()
      jumpTo(Number.parseInt(card.dataset.bcDd, 10))
    },
    true
  )

  let asked = null
  function analyse() {
    asked ??= sendMessage({ type: 'dd-trace', resultkey: key, lin })
      .then((res) => {
        if (res?.type !== 'dd-trace') throw new Error(res?.error ?? 'no analysis')
        entry = res.entry
        if (entry.contract) {
          summary = summarizeTrace(entry.trace, {
            declarer: entry.declarer,
            mySeat: null,
            trump: trumpOf(entry.contract),
          })
        }
      })
      .catch((err) => {
        failed = true
        console.warn('[bc] double-dummy on the hand viewer:', err?.message ?? err)
      })
      .finally(schedule)
    return asked
  }

  const analysing = () => enabled && (settings.handviewerReview || settings.handviewerTable)

  function setEnabled(on) {
    enabled = !!on
    schedule()
    return analysing() ? analyse() : Promise.resolve()
  }

  /** New settings: features come and go without a reload. */
  function setSettings(next) {
    settings = next
    links = rustyLinks(lin, settings)
    schedule()
    return analysing() ? analyse() : Promise.resolve()
  }
  return { render, schedule, setEnabled, setSettings }
}
