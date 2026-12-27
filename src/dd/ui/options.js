// The options page: one control per setting (src/dd/lib/settings.js), saved as
// it is changed.

import browser from 'webextension-polyfill'
import {
  DEFAULTS,
  STOCK_CARDS,
  loadSettings,
  normalizeSettings,
  saveSettings,
  watchSettings,
} from '../lib/settings.js'

const FIELDS = [
  'historyReview',
  'handviewerReview',
  'handviewerTable',
  'exploreLink',
  'openInRustyLink',
  'autoBrill',
  'nsCard',
  'ewCard',
  'scoring',
  'baseUrl',
]
const $ = (id) => document.getElementById(id)

function show(settings) {
  for (const key of FIELDS) {
    const el = $(key)
    if (el.type === 'checkbox') el.checked = settings[key]
    else if (document.activeElement !== el) el.value = settings[key]
  }
}

function read() {
  const raw = {}
  for (const key of FIELDS) raw[key] = $(key).type === 'checkbox' ? $(key).checked : $(key).value
  return normalizeSettings(raw)
}

let timer
function flash(text) {
  $('status').textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => ($('status').textContent = ''), 1500)
}

async function save() {
  await saveSettings(browser, read())
  flash('Saved')
}

async function start() {
  for (const card of STOCK_CARDS) {
    const option = document.createElement('option')
    option.value = card
    $('cards').append(option)
  }
  show(await loadSettings(browser))
  for (const key of FIELDS) {
    // Text is saved when the field is left, so half-typed values are not.
    $(key).addEventListener($(key).type === 'text' ? 'change' : 'input', save)
  }
  $('reset').addEventListener('click', async () => {
    await saveSettings(browser, DEFAULTS)
    show(DEFAULTS)
    flash('Reset')
  })
  watchSettings(browser, show)
}

start()
