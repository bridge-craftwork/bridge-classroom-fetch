# Privacy Policy — Bridge Craftwork DD

**Last updated:** 20 December 2026

> The published policy is **<https://bridge-craftwork.com/dd/privacy/>**, the
> URL the store listings point at, served from `site/dd/privacy/index.html` in
> bridge-craftwork-site (a copy of `store/dd/privacy-page.html` here). This file
> is the source; change all three together. It is written for users: what the
> extension reads, message by message, is in `docs/data-sources.md` § 3.9, and
> the store reviewers' version is in `store/dd/submission.md`.

## In short

Bridge Craftwork DD follows the boards you play and look back at on Bridge Base
Online, and works out the double-dummy errors on your own device. Nothing
leaves your browser unless you ask: **DD Details** sends one board to be shown
in more detail, and **DD all** asks Bridge Base for an event's boards.

## What it does

- **While you play**, it analyses each board as it ends and tags it in My Table
  with the errors by you, your partner and the opponents.
- **When you look back** at past events in History, it analyses the boards you
  open, from what Bridge Base's page has already loaded.
- **On Bridge Base's hand viewer**, it analyses the board you have open, read
  from the page's address. If the address only names the board, it looks the
  board up from Bridge Base the way the page does, without your login.
- **If you choose DD all**, it asks Bridge Base for the rest of an event's boards
  itself, the way Bridge Base's own page does: one request a second, without your
  login.

It can be hidden or shown from the menu on Bridge Base's deal view, or the hand
viewer's Options. Each feature can also be switched on or off on the extension's
settings page (click its toolbar button).

On the hand viewer it adds two optional links, **Explore auction** and **Open in
Rusty**, to the bridge-craftwork.com auction explorer and bidding page. They are
ordinary links: nothing is sent until you click one.

## What it reads

Only Bridge Base's own record of your boards: the deal, the auction, the play,
the result and the players' Bridge Base usernames, as Bridge Base's page
receives them. It does not read chat, your login or password, or anything else
on the page or in your browser.

## What it keeps

On your device only, and never sent anywhere:

- the analysis of each board, so going back to an event does not repeat the work
  (when storage runs short, about 3,500 boards, the oldest go);
- a tally of errors for each event, for the list of tournaments;
- a short note of the last few events you played (their boards' numbers and
  results, and your seat), so their tags survive a reload and each finds its row
  in your list of tournaments; the oldest goes as new ones start;
- your settings (which features are on, and which convention cards and address
  the Rusty links use), in the browser's synced storage where it has one, so
  they follow you between your devices.

None of this names any player. Removing the extension deletes all of it.

## When anything leaves your browser

- **DD Details**, when you click it, sends that one board — deal, auction, play
  and the players' usernames — to a Bridge Classroom page (bridge-classroom.org
  or bridge-classroom.com), which passes it to the double-dummy viewer at
  bridge-craftwork.com/bridge-solver. The
  [Bridge Classroom privacy policy](https://bridge-classroom.org/privacy#extension)
  covers it from there.
- **DD all**, when you choose it, sends requests to Bridge Base, with your
  username, as Bridge Base's own page does.
- **Explore auction**, when you click it, opens bridge-craftwork.com with the
  board's auction, dealer and vulnerability in the address (its query string).
  **Open in Rusty** opens the same site with the four hands and the auction in
  the part of the address after the `#`, which your browser does not send to the
  server. The cards and address come from your settings.
- **A hand viewer link that only names its board** has that name sent to Bridge
  Base to look the board up, as the page itself does.

Nothing else. No analytics, no telemetry, no advertising, no tracking, and
nothing is sold or shared.

## Permissions

| Permission | Why |
|---|---|
| `storage` | Keeps the analyses and your settings on your device |
| `scripting` | Lets it see your boards as Bridge Base's page receives them, and briefly speed up Bridge Base's card animation when you jump to an error |
| Site access to `www.bridgebase.com`: `/v3/*` and the hand viewer | The pages it works on |

## Source code

Built from the same open-source repository as Bridge Classroom Fetch,
<https://github.com/bridge-craftwork/bridge-classroom-fetch>, released under The
Unlicense.
