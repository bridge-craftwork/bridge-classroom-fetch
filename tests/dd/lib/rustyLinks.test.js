import { describe, it, expect } from 'vitest'
import { buildRustyLinks, shortCall, pbnHand, cardsFor } from '../../../src/dd/lib/rustyLinks.js'
import { DEFAULTS, normalizeSettings } from '../../../src/dd/lib/settings.js'
import { parseLin } from '../../../src/shared/adapters/bbo/parsers/lin.js'

// Board 3 of a Brill daily: South opens 1C, East-West vulnerable.
const BOARD3 =
  'pn|Rusty,Brill,Brill,Brill|st||md|1SJ73HQJT5DKCAKJ65,SKQ82HA983DA65CQT,ST6HK42DQ8742C987,|rh||ah|Board 3|sv|e|' +
  'mb|1C|mb|d|mb|p|mb|1S|mb|p|mb|2S|mb|p|mb|p|mb|p|'
const BBO_BOARD3_OPEN =
  'https://bridge-craftwork.com/rusty-bidding-bot/#deal=N%3AT6.K42.Q8742.987+A954.76.JT93.432+J73.QJT5.K.AKJ65+KQ82.A983.A65.QT&dealer=S&vul=EW&auction=1C+X+P+1S+P+2S+P+P+P&ns=Brill-GIB-BBO&ew=Brill-GIB-BBO&scoring=IMP&xray=1'

// Doubles and redoubles: dealer W, 1NT (X) XX, all pass; both vulnerable.
const REDOUBLED =
  'pn|a,b,c,d|md|2SAKQ2H32D432C5432,S854HAKQ54DAKC876,SJ97H98DQJ105CAKQ9,|sv|b|' +
  'mb|1N|mb|d|mb|r|mb|p|mb|p|mb|p|'
// Passed out, nobody vulnerable, no player names.
const PASSED_OUT =
  'md|4SAKQJT98H765D4C32,S765H432DAKQC654,SH98AKQJTD765CAKQ,|sv|o|mb|p|mb|p|mb|p|mb|p|'

const urlsFor = (lin, over = {}) =>
  buildRustyLinks(lin, normalizeSettings({ ...DEFAULTS, ...over }))

describe('calls', () => {
  it('are written as Rusty writes them', () => {
    expect(['PASS', 'X', 'XX', '1NT', '3NT', '7S', '2C'].map(shortCall)).toEqual([
      'P',
      'X',
      'XX',
      '1N',
      '3N',
      '7S',
      '2C',
    ])
  })
})

describe('hands', () => {
  it('are S.H.D.C, high cards first, T for ten, voids empty', () => {
    const { deal } = parseLin(BOARD3)
    expect(pbnHand(deal.S)).toBe('J73.QJT5.K.AKJ65')
    expect(pbnHand({ S: [], H: ['2', 'A', '10'], D: [], C: ['K'] })).toBe('.AT2..K')
  })
})

describe('board 3: the worked example', () => {
  const { explore, open } = urlsFor(BOARD3)
  it('opens in Rusty on the same deal, auction and X-ray', () => {
    expect(open).toBe(BBO_BOARD3_OPEN)
    const frag = new URLSearchParams(new URL(open).hash.slice(1))
    expect(frag.get('deal')).toBe(
      'N:T6.K42.Q8742.987 A954.76.JT93.432 J73.QJT5.K.AKJ65 KQ82.A983.A65.QT'
    )
    expect(frag.get('xray')).toBe('1')
  })
  it('the deal is in the fragment, never in the query', () => {
    expect(new URL(open).search).toBe('')
  })
  it('explores the auction, joined by dashes', () => {
    const u = new URL(explore)
    expect(u.origin + u.pathname).toBe(
      'https://bridge-craftwork.com/rusty-bidding-bot/explorer.html'
    )
    expect(Object.fromEntries(u.searchParams)).toEqual({
      ns: 'Brill-GIB-BBO',
      ew: 'Brill-GIB-BBO',
      dealer: 'S',
      vul: 'EW',
      scoring: 'IMP',
      auction: '1C-X-P-1S-P-2S-P-P-P',
    })
    expect(u.hash).toBe('')
  })
})

describe('doubles and redoubles', () => {
  const { explore, open } = urlsFor(REDOUBLED)
  it('are X and XX', () => {
    expect(new URL(explore).searchParams.get('auction')).toBe('1N-X-XX-P-P-P')
    expect(new URLSearchParams(new URL(open).hash.slice(1)).get('auction')).toBe('1N X XX P P P')
  })
  it('carry dealer and vulnerability both ways', () => {
    const u = new URL(explore).searchParams
    expect(u.get('dealer')).toBe('W')
    expect(u.get('vul')).toBe('All')
  })
})

describe('a passed-out board', () => {
  it('is four passes, and a deal that adds up', () => {
    const { explore, open } = urlsFor(PASSED_OUT)
    expect(new URL(explore).searchParams.get('auction')).toBe('P-P-P-P')
    const frag = new URLSearchParams(new URL(open).hash.slice(1))
    expect(frag.get('auction')).toBe('P P P P')
    expect(frag.get('vul')).toBe('None')
    expect(frag.get('deal').split(/[: ]/)).toHaveLength(5)
  })
})

describe('a board with no auction yet', () => {
  it('leaves the auction out', () => {
    const lin = 'md|1SAKQJT98H765D4C32,S765H432DAKQC654,SH98AKQJTD765CAKQ,|sv|o|'
    const { explore, open } = urlsFor(lin)
    expect(new URL(explore).searchParams.has('auction')).toBe(false)
    expect(new URLSearchParams(new URL(open).hash.slice(1)).has('auction')).toBe(false)
  })
})

describe('which cards', () => {
  it('Brill or Rusty among the players means Brill-GIB-BBO both sides', () => {
    expect(cardsFor(BOARD3, DEFAULTS)).toEqual({ ns: 'Brill-GIB-BBO', ew: 'Brill-GIB-BBO' })
    expect(cardsFor('pn|x,Brill,y,z|md|1S|', DEFAULTS).ns).toBe('Brill-GIB-BBO')
  })
  it('other players get the settings', () => {
    const s = normalizeSettings({ nsCard: '21GF-GIB', ewCard: 'Standard-Modern-Precision-KK' })
    expect(cardsFor(REDOUBLED, s)).toEqual({ ns: '21GF-GIB', ew: 'Standard-Modern-Precision-KK' })
    expect(cardsFor(PASSED_OUT, s)).toEqual({ ns: '21GF-GIB', ew: 'Standard-Modern-Precision-KK' })
  })
  it('the auto rule can be switched off', () => {
    expect(cardsFor(BOARD3, normalizeSettings({ autoBrill: false })).ns).toBe('21GF-DEFAULT')
  })
})

describe('the settings reach the URLs', () => {
  it('scoring and base URL', () => {
    const { explore, open } = urlsFor(REDOUBLED, {
      scoring: 'MP',
      baseUrl: 'http://localhost:8080',
    })
    expect(explore.startsWith('http://localhost:8080/explorer.html?')).toBe(true)
    expect(new URL(explore).searchParams.get('scoring')).toBe('MP')
    expect(open.startsWith('http://localhost:8080/#deal=')).toBe(true)
  })
  it('a bad LIN gives no links', () => {
    expect(buildRustyLinks('nonsense', DEFAULTS)).toBeNull()
  })
})
