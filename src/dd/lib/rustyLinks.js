// The two links from a hand viewer board to Rusty (the bidding engine at
// bridge-craftwork.com/rusty-bidding-bot): its auction explorer, and its "Bid a
// deal" page with X-ray on. Built from the board's LIN alone; nothing is sent
// anywhere until the user clicks one.
//
//   Explore auction  → explorer.html?ns=&ew=&dealer=&vul=&scoring=&auction=A-B-C
//                      (the board goes in the query string)
//   Open in Rusty    → #deal=N:..&dealer=&vul=&auction=A B C&ns=&ew=&scoring=&xray=1
//                      (the board goes in the fragment, which a browser never
//                      sends to a server)

import { parseLin, parseLinPlayers } from '../../shared/adapters/bbo/parsers/lin.js'
import { BRILL_CARD, DEFAULT_BASE_URL, normalizeBaseUrl } from './settings.js'

const VUL = { None: 'None', NS: 'NS', EW: 'EW', Both: 'All' }
const RANKS = 'AKQJT98765432'
const SUIT_ORDER = ['S', 'H', 'D', 'C']

/** A call as Rusty writes it: P, X, XX, 1N, 3S. */
export function shortCall(call) {
  if (call === 'PASS') return 'P'
  if (call === 'X' || call === 'XX') return call
  return call.replace(/NT$/, 'N')
}

/** One hand as "S.H.D.C", high cards first, T for ten. A void is empty. */
export function pbnHand(hand) {
  return SUIT_ORDER.map((suit) =>
    hand[suit]
      .map((r) => (r === '10' ? 'T' : r))
      .sort((a, b) => RANKS.indexOf(a) - RANKS.indexOf(b))
      .join('')
  ).join('.')
}

/** "N:<N> <E> <S> <W>". */
export function pbnDeal(deal) {
  return `N:${['N', 'E', 'S', 'W'].map((seat) => pbnHand(deal[seat])).join(' ')}`
}

/** The cards to bid with: Brill-GIB-BBO both ways when a player is named Brill
 *  or Rusty (the Brill daily mails' links do), else the settings' cards. */
export function cardsFor(linStr, settings) {
  const names = Object.values(parseLinPlayers(linStr) ?? {}).filter(Boolean)
  if (settings.autoBrill && names.some((n) => /brill|rusty/i.test(n))) {
    return { ns: BRILL_CARD, ew: BRILL_CARD }
  }
  return { ns: settings.nsCard, ew: settings.ewCard }
}

/** { explore, open } URLs for the board in `linStr`, or null when it has none.
 *  `settings` is a complete settings object (normalizeSettings). */
export function buildRustyLinks(linStr, settings) {
  let board
  try {
    board = parseLin(linStr)
  } catch {
    return null
  }
  const base = normalizeBaseUrl(settings.baseUrl) ?? DEFAULT_BASE_URL
  const { ns, ew } = cardsFor(linStr, settings)
  const calls = board.auction.map(shortCall)
  const vul = VUL[board.vulnerability] ?? 'None'

  const explore = new URL('explorer.html', base)
  explore.searchParams.set('ns', ns)
  explore.searchParams.set('ew', ew)
  explore.searchParams.set('dealer', board.dealer)
  explore.searchParams.set('vul', vul)
  explore.searchParams.set('scoring', settings.scoring)
  if (calls.length) explore.searchParams.set('auction', calls.join('-'))

  const frag = new URLSearchParams()
  frag.set('deal', pbnDeal(board.deal))
  frag.set('dealer', board.dealer)
  frag.set('vul', vul)
  if (calls.length) frag.set('auction', calls.join(' '))
  frag.set('ns', ns)
  frag.set('ew', ew)
  frag.set('scoring', settings.scoring)
  frag.set('xray', '1')
  const open = new URL(base)
  open.hash = frag.toString()

  return { explore: explore.toString(), open: open.toString() }
}
