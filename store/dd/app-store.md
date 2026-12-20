# Bridge Craftwork DD — App Store listing

Read by `scripts/app-store-listing.mjs dd`, as `store/fetch/app-store.md` is for Fetch. The text
follows `store/dd/submission.md`, with no other browser named.

## Name
Bridge Craftwork DD

## Subtitle
Double-dummy review for BBO

## Promotional text
Double-dummy review of every board you play on Bridge Base Online, right in its
History panel. The solver runs on your Mac; nothing is sent anywhere.

## Description
See where the tricks went. Bridge Craftwork DD adds double-dummy review to the
History panel of Bridge Base Online's web client, right where you already look
back over your boards.

While you play, each board is analysed as it ends: open My Table in BBO's
History and your boards are already tagged. That works for pairs and teams
events, instant tournaments and robot daylongs.

Open an event in BBO's History and, for every board you open:
• The cards that cost a trick are marked in the hands, with the trick they were played to.
• Click one and the viewer steps to that trick. The hand that erred shows what it should have played: the double-dummy best cards in green, the rest in red.
• On the table, the card that led and the card that won each trick are marked, since the hands no longer say who won the trick before.
• A double-dummy table shows what every seat can make in every strain, with the contract played in green and the par contracts in bold. The result at the table sits beside the deal.
• Each board in the list is tagged with the errors by you, your partner and the opponents, or "clean". The event's totals sit beside BBO's own score.
• A DD Details button opens the board in the detailed double-dummy viewer, by way of Bridge Classroom.
• BBO's hand viewer gets the same review: open a board there and its error cards are marked, a click goes straight to the trick, and the double-dummy table and par sit in the corner.

On the list of Recent tournaments, each event you have analysed shows its tally
as me-partner-opponents, so you can see how your results line up with the
errors on each side, including the event you have just played. A * means some
of its boards are still to do. DD all fills in a whole event, and the DD menu
fills in today, the last 7 or 30 days, or everything listed.

The double-dummy solver runs inside the extension, on your Mac. Nothing is sent
to a server for analysis. Boards are read from what BBO's own page has already
received, in History or at the table. Only DD all asks BBO for boards: it
requests them from BBO's public History pages, one a second, without your login.
(A hand viewer link that only names its board is looked up the way the viewer
itself does.) Analyses stay on your Mac, so going back to an event is instant.

Hide or show it any time from the menu on BBO's deal view, or the hand
viewer's Options.

To start, open the app and turn on the extension in Safari, then allow it on
www.bridgebase.com and bridge-classroom.org when Safari asks.

No analytics, no tracking, no accounts. Open source.

## Promotional text (iOS)
Double-dummy review of any board in Bridge Base Online's hand viewer, right in
Safari. The solver runs on your device; nothing is sent anywhere.

## Description (iOS)
See where the tricks went. Bridge Craftwork DD is a Safari extension that adds
double-dummy review to Bridge Base Online's hand viewer, the page that opens when
someone shares a link to a board.

Open a board and:
• The cards that cost a trick are marked in the hands, with the trick they were played to.
• Tap one and the viewer goes straight to that trick. The hand that erred shows what it should have played: the double-dummy best cards in green, the rest in red.
• On the table, the card that led and the card that won the trick are marked.
• A double-dummy table shows what each side can make in every strain, with the contract played in green and the par result below it.

The double-dummy solver runs inside the extension, on your iPhone or iPad. Nothing
is sent to a server for analysis. The board is read from the page's own address; a
link that only names its board is looked up from BBO the way the viewer itself
does, without your login.

Hide or show it any time from the viewer's Options menu.

To start, open the app and follow its three steps: turn on the extension in
Settings, open the sample board, then allow the extension on www.bridgebase.com
from Safari's page menu.

No analytics, no tracking, no accounts. Open source.

## Keywords
bridge,double dummy,BBO,analysis,cardplay,declarer,defense,par,tricks,review

## URLs
Support URL: https://bridge-craftwork.com/dd/
Privacy policy URL: https://bridge-craftwork.com/dd/privacy/

## Copyright
2026 Bridge Craftwork

## App Review notes (macOS)
In Safari, after enabling the extension in Safari > Settings > Extensions, also
allow it on two websites, using the extension's button in the toolbar on each:
www.bridgebase.com, where the review is drawn, and bridge-classroom.org, which
receives a board when you click DD Details. Safari asks per website. Until it
is granted on www.bridgebase.com, nothing appears, with no error. Until it is
granted on bridge-classroom.org, DD Details opens a page saying the extension
did not respond; allow it there and reload that page, and the board arrives.

To see the review without an account, open this board in BBO's public hand viewer:
https://www.bridgebase.com/tools/handviewer.html?myhand=M-4748677413-1793548800
The card that cost a trick is marked red with its trick number. Click it: the
viewer goes to that trick, and the hand that erred shows the better cards in
green. A double-dummy table with par is at the lower left. Options has "Hide
Bridge Craftwork DD".

The rest works inside Bridge Base Online's History panel, which requires
a signed-in BBO account with played boards. We cannot supply one: BBO allows
only one active session per account, so a shared login would sign reviewers out
of one another, and a newly created account has no History to review.

A short recording of the whole extension in use, on a real BBO account, is here:
https://bridge-craftwork.github.io/bridge-classroom-fetch/demo/dd/bridge-craftwork-dd.mp4

To see it with your own account, if you have one with recent tournament play:
1. Sign in at https://www.bridgebase.com/v3/ and open the History tab on the right.
2. Open Recent tournaments, then any event. Boards that have errors get a tag in the Result column; checked boards with none say "clean".
3. The board shown below has its error cards marked in the hands. Click one: the viewer steps to that trick, and the player who erred has their alternatives marked green (best) and red.
4. The menu button (three lines) on the board has "Hide Bridge Craftwork DD", which removes everything; "Show" brings it back.
5. DD Details opens the board on bridge-classroom.org, which passes it to the viewer at bridge-craftwork.com/bridge-solver.
6. "DD all" above Results analyses the whole event. On the Recent tournaments list, the last column is headed DD: analysed events show errors as me-partner-opponents, and its menu runs a date range.

The solver runs locally (bundled WebAssembly). The only requests the extension
makes are DD all's, to BBO's public History endpoints, one a second and without
cookies, and, for a hand viewer link that only names its board, the one the
viewer itself makes to look it up.

## App Review notes (iOS)
No account is needed to test this extension.

On iPhone and iPad, enabling the extension in Settings is not sufficient on its
own. Safari also requires per-website permission before any extension can run on a
page, and until it is granted nothing appears and no error is shown.

1. In Settings, open Apps > Safari > Extensions > Bridge Craftwork DD and turn on Allow Extension.
2. Open the app and tap Open a Sample Board. It opens a board in BBO's public hand viewer, in Safari. If Safari is not the default browser, paste the address below into Safari.
3. Open the page menu beside the address (on iPhone the address bar is usually at the BOTTOM of the screen), tap Bridge Craftwork DD and choose Always Allow.
4. Reload the page.

Two cards are then marked red, with "T9" beside them, and a double-dummy table
with par appears at the lower left. Tap a marked card: the viewer goes to trick 9
and the better plays are shown in green. Options has "Hide Bridge Craftwork DD".

The solver runs on the device (bundled WebAssembly). The sample board is carried
whole in its address:

https://www.bridgebase.com/tools/handviewer.html?lin=pn%7CSouth%2CWest%2CNorth%2CEast%7Cst%7C%7Cmd%7C1S3HQJT3DAK92CQ954%2CSQT86542H6DTCJ832%2CSJ9HAK9874DJ87CK7%2CSAK7H52DQ6543CAT6%7Csv%7Cb%7Crh%7C%7Cah%7CSample%20board%7Cmb%7C1D%7Cmb%7C3S%7Cmb%7C4H%7Cmb%7C4S%7Cmb%7CP%7Cmb%7CP%7Cmb%7CP%7Cpc%7CHA%7Cpc%7CH2%7Cpc%7CH3%7Cpc%7CH6%7Cpc%7CHK%7Cpc%7CH5%7Cpc%7CHT%7Cpc%7CS2%7Cpc%7CS4%7Cpc%7CS9%7Cpc%7CSA%7Cpc%7CS3%7Cpc%7CS7%7Cpc%7CHJ%7Cpc%7CSQ%7Cpc%7CSJ%7Cpc%7CC2%7Cpc%7CC7%7Cpc%7CCT%7Cpc%7CCQ%7Cpc%7CDA%7Cpc%7CDT%7Cpc%7CD7%7Cpc%7CD3%7Cpc%7CDK%7Cpc%7CS5%7Cpc%7CD8%7Cpc%7CD4%7Cpc%7CCJ%7Cpc%7CCK%7Cpc%7CCA%7Cpc%7CC4%7Cpc%7CC6%7Cpc%7CC5%7Cpc%7CC8%7Cpc%7CH4%7Cpc%7CC3%7Cpc%7CH7%7Cpc%7CSK%7Cpc%7CC9%7Cmc%7C10%7C
