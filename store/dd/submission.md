# Bridge Craftwork DD — submission answers, paste-ready

Version **1.1.3**: submitted to Chrome, Edge and Firefox on 22 December 2026;
**Firefox approved and public** by 24 December. The Mac App Store serves 1.1.2,
released 24 December; Mac 1.1.3 (build 202612240700) was submitted to Apple
on 24 December and is waiting for review. The iPhone and iPad app, 1.1.2 (build 202612201725, which already has
1.1.3's two changes), is on sale by 22 December, so iOS gets no 1.1.3. Built
with `EXT=dd scripts/package-stores.sh`, which writes
`dist/packages/bridge-craftwork-dd-1.1.3-{chrome,edge,firefox,source}.zip` and
refreshes the Xcode project's resources in `safari/dd/`.

Modelled on Fetch's [store/fetch/submission.md](../../store/fetch/submission.md),
which has been through review once; where this differs, it says why.

**Before submitting, see [Blockers](#blockers) at the end.**

| Store | Status |
|---|---|
| Chrome Web Store | **1.0.0 published**, [listing](https://chromewebstore.google.com/detail/bridge-craftwork-dd/afaopnjobibdnpfaplcfemliaoejpjgl); **1.1.0 submitted 23 Nov**, pending review. **1.1.0 published** by 9 Dec. **1.1.1 submitted 9 Dec** through the Chrome Web Store API (`scripts/upload-browsers.mjs dd chrome --submit`, its first use): PENDING_REVIEW. **1.1.1 published** by 10 Dec (the API's `fetchStatus`: PUBLISHED 1.1.1, nothing pending). **1.1.2 published** by 20 Dec. **1.1.3 submitted 22 Dec** through the API: PENDING_REVIEW |
| Edge | **1.1.0 published**, [listing](https://microsoftedge.microsoft.com/addons/detail/oehjjelleedfafdeffbcmnigmolhemem) (Edge's public API, 27 Nov: version 1.1.0, Productivity). Submitted 23 Nov, a first listing, from Partner Center (the API refuses a first submission); product id e333c1ec-a2a4-488a-b3df-78d823995dd7, store id 0RDCKF299KZ1, crx id oehjjelleedfafdeffbcmnigmolhemem. **1.1.1 submitted 9 Dec** through the API (`scripts/upload-browsers.mjs dd edge --submit`). **1.1.1 published** by 14 Dec (Edge's public API: 1.1.1). **1.1.2 published** by 20 Dec. **1.1.3 submitted 22 Dec** through the API, with notes for certification |
| Firefox | **1.1.0 approved and public**, [listing](https://addons.mozilla.org/en-US/firefox/addon/bridge-craftwork-dd/) (AMO's API, 27 Nov: status public, last updated 26 Nov). Submitted 23 Nov, a first listing, created in the Developer Hub. Listing icon and four screenshots uploaded through the API (`scripts/upload-browsers.mjs dd firefox --images`). **1.1.1 submitted 9 Dec** through the API, with source, reviewer notes and release notes; version id 6834659. **1.1.1 approved and public** 10 Dec (AMO's API: current version 1.1.1). (The first try got a 403 until the Firefox Add-on Distribution Agreement was accepted again at https://addons.mozilla.org/en-US/developers/addon/api/key/). **1.1.2 approved and public** by 20 Dec. **1.1.3 submitted 22 Dec** through the API, version id 6906553; **approved and public** by 24 Dec (AMO's API: current version 1.1.3) |
| Mac App Store | **1.1.0 build 202611230714 submitted 23 Nov**, a first listing. **Approved, Ready for Distribution, 11 Dec**, [listing](https://apps.apple.com/app/bridge-craftwork-dd/id6838192935) (iTunes lookup: 1.1.0). **1.1.1 build 202612111910 uploaded 11 Dec** (`scripts/upload-apple.sh dd`); **submitted for review 11 Dec**, export compliance answered "None of the algorithms" (HTTPS through the OS only). Builds after this one declare `ITSAppUsesNonExemptEncryption = NO`, so App Store Connect stops asking. **1.1.1 approved and on sale** by 14 Dec (iTunes lookup: 1.1.1). **1.1.2 submitted 20 Dec; released 24 Dec.** **1.1.3 build 202612240700 uploaded 24 Dec** and attached to a new 1.1.3 version (`app-store-listing.mjs dd --new-version --platform MAC_OS`); **submitted for review 24 Dec**: WAITING_FOR_REVIEW |
| App Store (iPhone, iPad) | **1.1.2 build 202612201725 submitted 21 Dec**, the first iOS release, on the same listing as the Mac; **approved and on sale** by 22 Dec. It already carries 1.1.3's hand viewer changes, so there is no iOS 1.1.3 |

---

## Store listing

**Name**

```
Bridge Craftwork DD
```

**Short summary / subtitle** — 130 chars, inside Chrome's 132 limit. The same
text is the manifest description; `package-stores.sh` refuses a longer one.

```
Double-dummy review in Bridge Base Online's History panel: every card that cost a trick, and what should have been played instead.
```

**Description**

```
See where the tricks went. Bridge Craftwork DD adds double-dummy review to the History panel of Bridge Base Online's web client, right where you already look back over your boards.

While you play, each board is analysed as it ends: open My Table in BBO's History and your boards are already tagged. That works for pairs and teams events, instant tournaments and robot daylongs.

Open an event in BBO's History and, for every board you open:
• The cards that cost a trick are marked in the hands, with the trick they were played to.
• Click one and the viewer steps to that trick. The hand that erred shows what it should have played: the double-dummy best cards in green, the rest in red.
• On the table, the card that led and the card that won each trick are marked, since the hands no longer say who won the trick before.
• A double-dummy table shows what every seat can make in every strain, with the contract played in green and the par contracts in bold. The result at the table sits beside the deal.
• Each board in the list is tagged with the errors by you, your partner and the opponents, or "clean". The event's totals sit beside BBO's own score.
• A DD Details button opens the board in the detailed double-dummy viewer, by way of Bridge Classroom.
• BBO's hand viewer gets the same review: open a board there and its error cards are marked, a click goes straight to the trick, and the double-dummy table and par sit in the corner.

On the list of Recent tournaments, each event you have analysed shows its tally as me-partner-opponents, so you can see how your results line up with the errors on each side, including the event you have just played. A * means some of its boards are still to do. DD all fills in a whole event, and the DD menu fills in today, the last 7 or 30 days, or everything listed.

The double-dummy solver runs inside the extension, on your device. Nothing is sent to a server for analysis. Boards are read from what BBO's own page has already received, in History or at the table. Only DD all asks BBO for boards: it requests them from BBO's public History pages, one a second, without your login. (A hand viewer link that only names its board is looked up the way the viewer itself does.) Analyses stay on your device, so going back to an event is instant.

Hide or show it any time from the menu on BBO's deal view, or the hand viewer's Options.

No analytics, no tracking, no accounts. Open source.
```

**Category** — Productivity (Chrome, Edge) · Other (Firefox) · Utilities (Mac
App Store), as Fetch.

**Privacy policy URL**

```
https://bridge-craftwork.com/dd/privacy/
```

**Homepage URL**

```
https://bridge-craftwork.com/dd/
```

**Support URL**: the product page, which gives the support email (GitHub
issues until 28 Nov 2026: a programmer's interface, Rick said).

```
https://bridge-craftwork.com/dd/
```

**Support email** (Chrome, Edge, Firefox)

```
bridge.craftwork@gmail.com
```

**Official URL** (Chrome): leave as None, as Fetch does. It only offers verified
domains.

---

## Single purpose

```
Show a double-dummy review of the boards the user opens in Bridge Base Online's History panel and hand viewer.
```

---

## Permission justifications

**storage**

```
Keeps the double-dummy analysis of each board and a small per-event error tally on the user's device, so returning to an event does not repeat the work and the list of tournaments keeps its numbers. While the user plays, it also keeps a short note of the last few events played (each board's number, key and result, and the user's seat), the oldest dropped as new ones start, so the tags survive a reload and the event can be matched to its row in the list of tournaments. It remembers whether the user has hidden the display, whether the list shows dates, and the settings page's choices (which features are on, the convention cards and address for the two Rusty links), in storage.sync where the browser has it so they follow the user between devices. The oldest analyses are deleted when space runs short. Nothing stored names a player, and nothing stored is transmitted anywhere.
```

**scripting**

```
Registers one small script on www.bridgebase.com/v3/ that runs in the page's own context, because only there can it see the data BBO's page receives about the user's games. It passes the extension a copy of: the History panel's responses (the user's list of events, an event's board list, a board's play); during a pairs or teams event, each board the user opens in My Table as BBO sends it over its game connection, and the username from BBO's sign-in message; during a robot game, the event's boards as the page loads them, the robot game's own answers (the deal, the robots' calls and cards, the final hands and result), and from the page's own requests only the board's id and the user's own calls and cards. Session passwords and tokens in those messages are left out of the copy. It makes no requests of its own, changes nothing BBO sends or receives, and ignores everything else, chat included. Its one other job: while the user's click is stepping BBO's viewer to a particular trick, it shortens BBO's card-animation delays so the step takes a moment instead of two seconds a trick, and restores them when the step ends (or after 15 seconds at most). It is registered with scripting.registerContentScripts rather than declared in the manifest so the browser injects it directly.
```

**Host permissions** — one host.

```
www.bridgebase.com/v3/ — Bridge Base Online's web client, whose History panel the review is drawn on. No other host permission is requested. Two things the user chooses send anything: DD Details opens the board on bridge-classroom.org, and that page passes it to the viewer at bridge-craftwork.com/bridge-solver; DD all requests the event's boards from webutil.bridgebase.com, BBO's public History endpoints, which allow any origin, one request a second and without cookies.
```

**Content script on `www.bridgebase.com/tools/handviewer.html`** — no host
permission is requested beyond the same site's. If a field asks:

```
Draws the same double-dummy review on Bridge Base Online's hand viewer, the page BBO opens for a single board. The board is read from the page's own address; if the address only names the board, it is looked up from BBO without cookies, as the page itself does. It steps the viewer with the page's own Next and Previous buttons.
```

**Content script on `bridge-classroom.org` / `.com`** — no host permission is
requested; the match is for the hand-off page alone. If a field asks:

```
Delivers the one board the user chose with DD Details to the Bridge Classroom page that opens, which shows its detailed analysis. Runs only on that page.
```

**Remote code** — answer **No**.

```
No remote code. The double-dummy solver is WebAssembly bundled in the package (assets/bridge_solver_wasm_bg-*.wasm, from the open-source bridge-solver project, MIT licence) and compiled locally. That is why the manifest's extension_pages content security policy includes 'wasm-unsafe-eval': it permits WebAssembly compilation only, not eval, and only of files inside the package.
```

---

## Data use

**Collected** — tick **Website content** and **Personally identifiable
information**, as Fetch does, and for the same reason: "collect" in every
store's sense means *leaves the device*. One path does. DD Details sends the
board, its play and the four players' **BBO usernames** to bridge-classroom.org,
which passes them to bridge-craftwork.com/bridge-solver.
A username identifies a person. Everything else stays on the device.

Firefox's manifest already declares `personallyIdentifyingInfo` and
`websiteContent` (`vite.config.js`), so the two stores agree.

Not ticked: Health, Financial, Authentication (never reads credentials),
Personal communications, Location, Web history, User activity. As Fetch.

**Certifications** — all three can be affirmed: not sold; not used for
unrelated purposes; not used for creditworthiness or lending.

**If a free-text field is offered**

```
The extension analyses, on the user's device, the bridge boards the user opens in Bridge Base Online's History panel, from the copy of that data BBO's own page has already loaded, or the boards the user asks for with DD all, which it requests from BBO's public History endpoints without cookies, or a board open in BBO's hand viewer. The analyses and per-event error tallies are kept in extension storage on the device and name no player. Nothing leaves the device for us or a third party unless the user clicks DD Details on a board, which opens that one board, with the players' BBO usernames, on bridge-classroom.org, which passes it to the viewer at bridge-craftwork.com/bridge-solver. No analytics, no telemetry, no third-party endpoint. The hand viewer also shows two optional links to bridge-craftwork.com (Explore auction, Open in Rusty); nothing is sent until the user clicks one, and Open in Rusty carries the deal in the URL fragment, which the browser does not send to a server.
```

---

## Notes for reviewers

Paste for Firefox (3,000 characters at most, counting each line break as two)
and Apple. Chrome's test instructions field takes 500
characters, so use the short version there:

```
No account needed: open
https://www.bridgebase.com/tools/handviewer.html?myhand=M-4748677413-1793548800
The red card is an error; click it. Table and par at lower left.
The rest needs a BBO account with played boards, which we can't supply. Demo:
https://bridge-craftwork.github.io/bridge-classroom-fetch/demo/dd/bridge-craftwork-dd.mp4
With an account: www.bridgebase.com/v3/ > History > Recent tournaments > any event.
```

The full version:

```
To see the review without an account, open this board in BBO's public hand viewer:
https://www.bridgebase.com/tools/handviewer.html?myhand=M-4748677413-1793548800
The red card cost a trick. Click it: the viewer goes to that trick and shows the better cards in green. A double-dummy table with par is at the lower left. Options has "Hide Bridge Craftwork DD".

The rest of the extension works inside Bridge Base Online's History panel, which requires a signed-in BBO account with played boards. We cannot supply one: BBO allows one active session per account, and a new account has no History.

A short recording of the whole extension in use, on a real BBO account, is here:
https://bridge-craftwork.github.io/bridge-classroom-fetch/demo/dd/bridge-craftwork-dd.mp4

To see it with your own account, if you have one with recent tournament play:
1. Sign in at https://www.bridgebase.com/v3/ and open the History tab on the right.
2. Open Recent tournaments, then any event. Boards that have errors get a tag in the Result column; checked boards with none say "clean".
3. The board shown below has its error cards marked in the hands. Click one: the viewer steps to that trick, and the player who erred has their alternatives marked green (best) and red.
4. The menu button (three lines) on the board has "Hide Bridge Craftwork DD", which removes everything; "Show" brings it back.
5. DD Details opens the board on bridge-classroom.org, which passes it to the viewer at bridge-craftwork.com/bridge-solver.
6. "DD all" above Results analyses the whole event. On the Recent tournaments list, the last column is headed DD: analysed events show errors as me-partner-opponents, and its menu runs a date range.

The solver runs locally (bundled WebAssembly). The only requests the extension makes are DD all's, to BBO's public History endpoints, one a second and without cookies, and, for a hand viewer link that only names its board, the one the viewer itself makes to look it up.
```

**Apple: add this.** As with Fetch, a reviewer who skips it sees nothing. The
second site is easy to miss: on a real Mac, 2 Nov 2026, DD Details failed with
"The extension did not respond" while everything on BBO worked.



```
In Safari, after enabling the extension in Settings > Extensions, also allow it on two websites, using the extension's button in the toolbar on each: www.bridgebase.com, where the review is drawn, and bridge-classroom.org, which receives a board when you click DD Details. Safari asks per website. Until it is granted on www.bridgebase.com, nothing appears, with no error. Until it is granted on bridge-classroom.org, DD Details opens a page saying the extension did not respond; allow it there and reload that page, and the board arrives.
```

**For addons.mozilla.org, add** — after the full version, in the same field.
Its source archive is the whole repository, which builds Fetch by default:

```
Build: ./build.sh dd (runs npm ci, then EXT=dd BROWSER=firefox npx vite build) — output in dist/dd-firefox. We have verified that this reproduces the uploaded package byte for byte from the attached source archive. The archive also builds our other add-on, Bridge Classroom Fetch; the dd argument selects this one.

The WebAssembly double-dummy solver (assets/bridge_solver_wasm_bg-*.wasm) is not compiled by this build. scripts/fetch-solver-wasm.mjs downloads it from release v2.3.0 of our open-source solver, https://github.com/bridge-craftwork/bridge-solver (MIT OR Apache-2.0), and stops unless its SHA-256 matches scripts/solver-wasm.release.json. Its Rust source is that repository's wasm/ at tag v2.3.0, built by the release workflow with wasm-pack build wasm --release --target web. BUILD.md has the details.
```

---

## Release notes — 1.1.3

The same text goes in the Mac App Store's "What's New".

```
On BBO's hand viewer, the card that led to the trick is easier to see, with a wider band and a pointer, and Rewind is lit while a trick is showing, as the way back to choose another.
```

---

## Release notes — 1.1.2

The same text goes in the Mac App Store's "What's New".

```
New: the review now works on BBO's hand viewer too. Error cards are marked, a click goes straight to the trick and shows the better plays, and a double-dummy table with par sits in the corner. Hide or show it from the viewer's Options menu.
Fixed: boards analysed while you played could be missing their tags when you opened the event in History later.
```

---

## Release notes — 1.1.1

A fix to 1.1.0. The same text goes in the Mac App Store's "What's New".

```
Clicking an error card now goes to its trick when BBO is set to Advance Card by Card, as well as Trick by Trick. Before, it did nothing in that mode.
```

---

## Release notes — 1.1.0

The update from 1.0.0, which Chrome published early in November 2026.

```
Boards are now analysed while you play: My Table is tagged as each board ends, in pairs and teams events, instant tournaments and robot daylongs. A double-dummy table on each board shows the contract played in green and par in bold, with the result beside the deal. Your Recent tournaments list shows errors by you, your partner and the opponents for each event, the one just played included; DD all analyses a whole event, and the DD menu runs a date range. Analyses stay on your device with no time limit and store no player names.
```

---

## Assets

| | |
|---|---|
| Icon | `icons/dd/icon-128.png`; Edge's 300×300 store logo is `icons/dd/icon-300.png` |
| Mac app icon | rendered into the Xcode project's asset catalog by `node scripts/render-icons.mjs --ext dd` |
| Screenshots | `store/dd/screenshots/listing-1280/`, 1280×800 (Chrome, Edge, Firefox); `store/dd/screenshots/`, 2560×1600 (Mac App Store); see that folder's README |
| Privacy page | live at https://bridge-craftwork.com/dd/privacy/, from `bridge-craftwork-site/site/dd/privacy/index.html` (copy of `store/dd/privacy-page.html`) |

---

## Blockers

Things only Rick can do, in the order they block:

1. ~~Approve the icon~~ — **approved**, 2 Nov 2026 (`icons/dd/`: Fetch's
   mortarboard with a red DD badge).
2. ~~Publish the privacy page~~ — **done**, live at
   <https://bridge-craftwork.com/dd/privacy/> (bridge-craftwork-site#12,
   2 Nov 2026).
3. ~~Test in Safari on a Mac~~ — **passed**, 2 Nov 2026 (Rick). The hand
   diagram needed a fix first (`75f8ea2`), and DD Details needs the
   per-website permission on bridge-classroom.org, as the Apple notes say.
4. ~~Test in Firefox~~ — **passed**, 2 Nov 2026 (Rick, temporary add-on,
   including the fast trick jumps).
5. ~~Publish the reviewer demo~~ — **done**, live and linked in the reviewer notes
   (bridge-classroom-fetch#10, 2 Nov 2026). Re-record with
   `tools/record-dd-demo.mjs` after visible changes.
6. ~~Republish the privacy page~~ — **done**, now names bridge-craftwork.com too
   (bridge-craftwork-site#13, 2 Nov 2026).
7. ~~Mac App Store record~~ — **created**, 22 Nov 2026 (app id 6838192935),
   for `org.bridge-classroom.bridge-craftwork-dd`. Deleting a record takes its
   bundle id with it; the record can be restored from Apps ▸ ⋯ ▸ Removed Apps,
   which is how this one came back. Build 202611222231 uploaded by
   `scripts/upload-apple.sh dd`; the listing filled in by
   `scripts/app-store-listing.mjs dd` from `store/dd/app-store.md`.

### Before submitting 1.1.0

8. ~~Screenshots~~ — **retaken**, 22 Nov 2026, from event #9428: the double-dummy
   table and the result are in `dd-1-event.png`. Upload the new set to each
   store's listing with the package. **Demo** — **re-recorded**, 22 Nov 2026, with a
   caption for the double-dummy table; live once this reaches `main` (GitHub
   Pages serves it).
9. **Safari** — **passed**, 22 Nov 2026 (Rick, on a Mac): the double-dummy
   table, the result, DD all, the DD column and My Table. The first try ran a
   1 Nov debug build that Safari still had registered and showed none of
   them; rebuild before testing. **Firefox**: still a quick look to do.
10. **Republish the privacy page** on bridge-craftwork-site from
    `store/dd/privacy-page.html`: the note about the event being played no
    longer says twelve hours, which it never did in practice. The note is
    replaced by the next event, so it can still match its row later.
