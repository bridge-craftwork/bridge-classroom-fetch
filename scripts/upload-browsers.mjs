#!/usr/bin/env node
// Upload a packaged build to addons.mozilla.org, Edge Add-ons or the Chrome
// Web Store, with its reviewer notes where the store takes them, through their
// APIs.
//
// USAGE
//   node scripts/upload-browsers.mjs fetch|dd firefox|edge|chrome|both|all [--submit] [--release-notes]
//   node scripts/upload-browsers.mjs fetch|dd chrome --status   (read only)
//   (both = firefox and edge; all = those and chrome)
//   node scripts/upload-browsers.mjs fetch|dd firefox --images
//
// Without --submit nothing reaches a reviewer:
//   firefox  the package goes through AMO's validator, and its result is shown
//   edge     the package becomes the product's draft in Partner Center
//   chrome   the package becomes the item's draft in the developer dashboard
// With --submit:
//   firefox  a new listed version is created from it, with the reviewer notes
//            and the source archive: that is AMO's submission for review
//   edge     the draft is published with the reviewer notes ("notes for
//            certification"): that is Edge's submission for review
//   chrome   the draft is published, which submits it for review and
//            publishes on approval. Chrome's API has no field for reviewer
//            notes or test instructions: the ones saved in the dashboard
//            carry over to each new version, so edit them there if they change
// --release-notes also sends the version's release notes to AMO (Edge's API
// has no field for them).
//
// --images sets the AMO listing's icon and screenshots instead, and nothing
// else. AMO shows the icon uploaded to the listing, not the manifest's, so a
// listing without one shows a puzzle piece. Screenshots are added only to a
// listing that has none, so a rerun cannot duplicate them. Edge's API has no
// listing fields at all.
//
// Run scripts/package-stores.sh (EXT=dd for DD) first; this reads
// dist/packages/<name>-<version>-{firefox,edge,source}.zip.
//
// Text: the reviewer notes are the fenced blocks in store/fetch/submission.md
// (Fetch) or store/dd/submission.md (DD), read at run time, so the copy in the
// docs is the copy sent.
//
// CREDENTIALS, from the login Keychain (synced from 1Password item "Browser
// Extension API Keys" by secrets-sync, family-computing/tools/secrets):
//   env/personal/AMO_JWT_ISSUER, AMO_JWT_SECRET, EDGE_CLIENT_ID, EDGE_API_KEY,
//   CWS_SERVICE_ACCOUNT_JSON (the service account's JSON key)
//   and CWS_PUBLISHER_ID (Developer Dashboard > Publisher > Settings).
// Values never reach the terminal.

import { execFileSync } from 'node:child_process'
import { createHmac, createSign, randomUUID } from 'node:crypto'
import { existsSync, openAsBlob, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

// Edge's product id is the GUID on the extension's Overview page in Partner
// Center, not the store id in the listing's URL. Not secret.
const APPS = {
  fetch: {
    name: 'bridge-classroom-fetch',
    manifest: 'manifests/fetch.json',
    icon: 'icons/fetch/icon-128.png',
    screenshots: 'store/fetch/screenshots/listing-1280',
    guid: 'bridge-classroom-fetch@bridge-classroom.org',
    edgeProduct: '82845df7-c00f-4f0e-98a7-b4d974c9c1c7', // store id 0RDCKDRFVZHS
    chromeItem: 'cpokagdkdagcojoogocjheefiicacnca',
    doc: 'store/fetch/submission.md',
    notes: { heading: '## Notes for reviewers', block: 0 },
    amoExtra: { heading: '**For addons.mozilla.org, add**', block: 0 },
    releaseNotes: { heading: '## Release notes', block: 0 },
  },
  dd: {
    name: 'bridge-craftwork-dd',
    manifest: 'manifests/dd.json',
    icon: 'icons/dd/icon-128.png',
    screenshots: 'store/dd/screenshots/listing-1280',
    guid: 'bridge-craftwork-dd@bridge-classroom.org',
    edgeProduct: 'e333c1ec-a2a4-488a-b3df-78d823995dd7', // store id 0RDCKF299KZ1
    chromeItem: 'afaopnjobibdnpfaplcfemliaoejpjgl',
    doc: 'store/dd/submission.md',
    // The section's first block is Chrome's 500-character version.
    notes: { heading: '## Notes for reviewers', block: 1 },
    amoExtra: { heading: '**For addons.mozilla.org, add**', block: 0 },
    releaseNotes: { heading: '## Release notes', block: 0 },
  },
}

const [appKey, storeArg, ...flags] = process.argv.slice(2)
const app = APPS[appKey]
const stores = { both: ['firefox', 'edge'], all: ['firefox', 'edge', 'chrome'] }[storeArg] ?? [
  storeArg,
]
const SUBMIT = flags.includes('--submit')
const RELEASE_NOTES = flags.includes('--release-notes')
const IMAGES = flags.includes('--images')
const STATUS = flags.includes('--status')
const unknown = flags.filter(
  (f) => !['--submit', '--release-notes', '--images', '--status'].includes(f)
)
if (IMAGES && (storeArg !== 'firefox' || SUBMIT || RELEASE_NOTES)) {
  console.error('--images is for firefox alone, without --submit or --release-notes')
  process.exit(2)
}
if (STATUS && (storeArg !== 'chrome' || SUBMIT || RELEASE_NOTES || IMAGES)) {
  console.error('--status is for chrome alone, and reads only')
  process.exit(2)
}
if (!app || !stores.every((s) => ['firefox', 'edge', 'chrome'].includes(s)) || unknown.length) {
  console.error(
    'usage: node scripts/upload-browsers.mjs fetch|dd firefox|edge|chrome|both|all [--submit] [--release-notes]'
  )
  process.exit(2)
}

const version = JSON.parse(readFileSync(join(ROOT, app.manifest), 'utf8')).version
const pkg = (kind) => {
  const file = join(ROOT, 'dist/packages', `${app.name}-${version}-${kind}.zip`)
  if (!existsSync(file)) fail(`${basename(file)} is missing; run scripts/package-stores.sh`)
  return file
}

function fail(msg) {
  console.error(`error: ${msg}`)
  process.exit(1)
}

function keychain(name) {
  try {
    return execFileSync(
      'security',
      ['find-generic-password', '-a', process.env.USER, '-s', `env/personal/${name}`, '-w'],
      {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }
    ).trim()
  } catch {
    fail(`Keychain item env/personal/${name} is missing; run secrets-sync`)
  }
}

/** The `block`th fenced block after the line starting with `heading`. */
function fenced(spec) {
  const text = readFileSync(join(ROOT, app.doc), 'utf8')
  const start = text.split('\n').findIndex((l) => l.startsWith(spec.heading))
  if (start < 0) fail(`${app.doc}: no "${spec.heading}"`)
  const rest = text
    .split('\n')
    .slice(start + 1)
    .join('\n')
  const blocks = [...rest.matchAll(/^```[^\n]*\n([\s\S]*?)\n```$/gm)].map((m) => m[1])
  if (!blocks[spec.block]) fail(`${app.doc}: no block ${spec.block} after "${spec.heading}"`)
  return blocks[spec.block].trim()
}

const notes = fenced(app.notes)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ── addons.mozilla.org ──────────────────────────────────────────────────────

const AMO = 'https://addons.mozilla.org/api/v5'
const AMO_NOTES_MAX = 3000
const DEAL_REDIRECT = 'https://bridge-craftwork.github.io/bridge-classroom-fetch/demo/deal'
let amoCreds
function amoAuth() {
  amoCreds ??= { iss: keychain('AMO_JWT_ISSUER'), secret: keychain('AMO_JWT_SECRET') }
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ iss: amoCreds.iss, jti: randomUUID(), iat: now, exp: now + 240 })}`
  const sig = createHmac('sha256', amoCreds.secret).update(body).digest('base64url')
  return { Authorization: `JWT ${body}.${sig}` }
}

async function amo(method, path, body) {
  let res
  for (let attempt = 0; ; attempt++) {
    const headers = amoAuth()
    if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json'
    res = await fetch(`${AMO}${path}`, {
      method,
      headers,
      body: body instanceof FormData ? body : body && JSON.stringify(body),
    })
    // AMO throttles bursts of writes, and says how long to wait.
    if (res.status !== 429 || attempt >= 5) break
    const wait = Number(/available in (\d+) second/.exec(await res.text())?.[1] ?? 60)
    console.log(`    throttled; waiting ${wait + 2}s`)
    await sleep((wait + 2) * 1000)
  }
  const text = await res.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = { raw: text.slice(0, 500) }
  }
  if (!res.ok) fail(`AMO ${method} ${path}: ${res.status} ${JSON.stringify(json)}`)
  return json
}

async function firefox() {
  // AMO takes 3,000 characters, and the hand viewer URL is about 900 of them,
  // the deal being encoded in it. Our redirect to the same URL stands in, as in
  // Chrome's 500-character box.
  const full = app.amoExtra ? `${notes}\n\n${fenced(app.amoExtra)}` : notes
  const amoNotes = full.replace(
    /https:\/\/www\.bridgebase\.com\/tools\/handviewer\.html\?\S+/g,
    `${DEAL_REDIRECT}\n(a redirect to BBO's hand viewer, with the deal encoded in the URL)`
  )
  if (amoNotes.length > AMO_NOTES_MAX)
    fail(`reviewer notes are ${amoNotes.length} characters; AMO takes ${AMO_NOTES_MAX}`)
  console.log(`==> Firefox: ${app.guid} ${version}`)
  const existing = await fetch(`${AMO}/addons/addon/${encodeURIComponent(app.guid)}/`, {
    headers: amoAuth(),
  })
  if (existing.status === 404)
    fail(
      `${app.guid} is not on addons.mozilla.org yet. A first listing needs its description, categories and screenshots: create it in the Developer Hub.`
    )
  const listed = (await existing.json()).current_version?.version
  console.log(`    listed now: ${listed ?? 'none'}`)
  if (listed === version) fail(`${version} is already the listed version`)

  const form = new FormData()
  form.append('upload', await openAsBlob(pkg('firefox')), basename(pkg('firefox')))
  form.append('channel', 'listed')
  const upload = await amo('POST', '/addons/upload/', form)
  console.log(`    uploaded ${basename(pkg('firefox'))}, validating`)
  let state = upload
  for (let i = 0; !state.processed && i < 60; i++) {
    await sleep(5000)
    state = await amo('GET', `/addons/upload/${upload.uuid}/`)
  }
  if (!state.processed) fail('AMO validation did not finish in five minutes')
  const v = state.validation ?? {}
  console.log(
    `    validation: ${v.errors ?? '?'} errors, ${v.warnings ?? '?'} warnings, ${v.notices ?? '?'} notices`
  )
  for (const m of v.messages ?? []) {
    if (m.type === 'error' || m.type === 'warning')
      console.log(`      ${m.type}: ${m.message} ${m.file ?? ''}`)
  }
  if (!state.valid) fail('AMO rejected the package')

  console.log(`    reviewer notes: ${amoNotes.length} characters`)
  if (!SUBMIT) {
    console.log('    valid; not submitted (rerun with --submit)')
    return
  }
  const create = new FormData()
  create.append('upload', upload.uuid)
  create.append('approval_notes', amoNotes)
  create.append('source', await openAsBlob(pkg('source')), basename(pkg('source')))
  const created = await amo(
    'POST',
    `/addons/addon/${encodeURIComponent(app.guid)}/versions/`,
    create
  )
  console.log(
    `    version ${created.version} created (id ${created.id}), with the source archive and reviewer notes`
  )
  if (RELEASE_NOTES) {
    const text = fenced(app.releaseNotes)
    await amo('PATCH', `/addons/addon/${encodeURIComponent(app.guid)}/versions/${created.id}/`, {
      release_notes: { 'en-US': text },
    })
    console.log(`    release notes set (${text.length} characters)`)
  }
  console.log('    submitted for review')
}

// ── Edge Add-ons ────────────────────────────────────────────────────────────

const EDGE = 'https://api.addons.microsoftedge.microsoft.com/v1'
let edgeHeaders
async function edge_(method, path, body, type) {
  edgeHeaders ??= {
    Authorization: `ApiKey ${keychain('EDGE_API_KEY')}`,
    'X-ClientID': keychain('EDGE_CLIENT_ID'),
  }
  const res = await fetch(`${EDGE}${path}`, {
    method,
    headers: { ...edgeHeaders, ...(type && { 'Content-Type': type }) },
    body,
  })
  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = { raw: text.slice(0, 500) }
  }
  if (!res.ok) fail(`Edge ${method} ${path}: ${res.status} ${JSON.stringify(json)}`)
  return { location: res.headers.get('location'), json }
}

async function edgeWait(path, what) {
  for (let i = 0; i < 60; i++) {
    const { json } = await edge_('GET', path)
    if (json?.status !== 'InProgress') {
      if (json?.status !== 'Succeeded')
        fail(
          `Edge ${what}: ${json?.status} ${json?.message ?? ''} ${JSON.stringify(json?.errors ?? '')}`
        )
      return json
    }
    await sleep(5000)
  }
  fail(`Edge ${what} did not finish in five minutes`)
}

async function edge() {
  console.log(`==> Edge: ${app.name} ${version}`)
  if (!app.edgeProduct)
    fail(
      `no Edge product id for ${appKey}: copy it from the extension's Overview page in Partner Center into APPS.${appKey}.edgeProduct`
    )
  const base = `/products/${app.edgeProduct}/submissions`
  const up = await edge_(
    'POST',
    `${base}/draft/package`,
    await openAsBlob(pkg('edge')),
    'application/zip'
  )
  await edgeWait(`${base}/draft/package/operations/${up.location}`, 'package upload')
  console.log(`    ${basename(pkg('edge'))} is the draft in Partner Center`)
  console.log(`    notes for certification: ${notes.length} characters`)
  if (!SUBMIT) {
    console.log('    not submitted (rerun with --submit, or press Publish in Partner Center)')
    return
  }
  const pub = await edge_('POST', base, JSON.stringify({ notes }), 'application/json')
  await edgeWait(`${base}/operations/${pub.location}`, 'publish')
  console.log('    submitted for review')
}

async function firefoxImages() {
  const id = encodeURIComponent(app.guid)
  console.log(`==> Firefox listing images: ${app.guid}`)
  const icon = new FormData()
  icon.append('icon', await openAsBlob(join(ROOT, app.icon)), basename(app.icon))
  const after = await amo('PATCH', `/addons/addon/${id}/`, icon)
  console.log(`    icon: ${app.icon} → ${after.icon_url}`)
  // Resumable: a listing with some already gets the rest, in order. One with
  // as many as there are files is left alone.
  const shots = readdirSync(join(ROOT, app.screenshots))
    .filter((f) => f.endsWith('.png'))
    .sort()
  const have = after.previews?.length ?? 0
  if (have) console.log(`    screenshots: the listing has ${have} already`)
  for (const [i, name] of shots.entries()) {
    if (i < have) continue
    const form = new FormData()
    form.append('image', await openAsBlob(join(ROOT, app.screenshots, name)), name)
    form.append('position', String(i))
    await amo('POST', `/addons/addon/${id}/previews/`, form)
    console.log(`    screenshot ${i + 1}: ${name}`)
  }
}

// ── Chrome Web Store (API v2, service account) ─────────────────────────────

const CWS = 'https://chromewebstore.googleapis.com'
let cwsToken
async function cwsAuth() {
  if (cwsToken) return cwsToken
  // The key file's JSON, pasted into a 1Password field; base64 is accepted too.
  const raw = keychain('CWS_SERVICE_ACCOUNT_JSON')
  let key
  try {
    key = JSON.parse(
      raw.trimStart().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')
    )
  } catch {
    fail("env/personal/CWS_SERVICE_ACCOUNT_JSON is not the service account's JSON key")
  }
  if (!key.client_email || !key.private_key)
    fail('CWS_SERVICE_ACCOUNT_JSON lacks client_email or private_key')
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/chromewebstore',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`
  const sig = createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url')
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${sig}`,
    }),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json.access_token)
    fail(`Google token: ${res.status} ${json.error ?? ''} ${json.error_description ?? ''}`)
  return (cwsToken = json.access_token)
}

async function cws(method, path, body, type) {
  const res = await fetch(`${CWS}${path}`, {
    method,
    headers: { Authorization: `Bearer ${await cwsAuth()}`, ...(type && { 'Content-Type': type }) },
    body,
  })
  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = { raw: text.slice(0, 500) }
  }
  if (!res.ok)
    fail(`Chrome ${method} ${path}: ${res.status} ${JSON.stringify(json?.error ?? json)}`)
  return json
}

const revision = (rev) =>
  rev
    ? `${rev.state} ${(rev.distributionChannels ?? []).map((c) => c.crxVersion).join(', ')}`
    : 'none'

async function chrome() {
  console.log(`==> Chrome: ${app.name} ${version}`)
  const item = `/publishers/${keychain('CWS_PUBLISHER_ID')}/items/${app.chromeItem}`
  const before = await cws('GET', `/v2${item}:fetchStatus`)
  console.log(`    published: ${revision(before.publishedItemRevisionStatus)}`)
  console.log(`    submitted: ${revision(before.submittedItemRevisionStatus)}`)
  if (STATUS) return
  let up = await cws(
    'POST',
    `/upload/v2${item}:upload`,
    await openAsBlob(pkg('chrome')),
    'application/zip'
  )
  // The docs name the in-progress state both IN_PROGRESS and UPLOAD_IN_PROGRESS.
  for (let i = 0; i < 60 && /IN_PROGRESS/.test(up.uploadState ?? ''); i++) {
    await sleep(5000)
    const st = await cws('GET', `/v2${item}:fetchStatus`)
    up = { ...up, uploadState: st.lastAsyncUploadState }
  }
  if (up.uploadState !== 'SUCCEEDED') fail(`Chrome upload: ${up.uploadState} ${JSON.stringify(up)}`)
  console.log(
    `    ${basename(pkg('chrome'))} uploaded${up.crxVersion ? ` as ${up.crxVersion}` : ''}: the draft in the dashboard`
  )
  if (!SUBMIT) {
    console.log(
      '    not submitted (rerun with --submit, or press Submit for review in the dashboard)'
    )
    return
  }
  const pub = await cws(
    'POST',
    `/v2${item}:publish`,
    JSON.stringify({ publishType: 'DEFAULT_PUBLISH' }),
    'application/json'
  )
  for (const w of pub.warningInfo?.warnings ?? [])
    console.log(`    warning: ${w.reason} ${w.description ?? ''}`)
  console.log(`    submitted for review: ${pub.state}`)
}

if (IMAGES) await firefoxImages()
else for (const store of stores) await { firefox, edge, chrome }[store]()
