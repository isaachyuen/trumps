# Trumps Next Session Handoff

## Latest playtest handoff

### Latest changes

- Defending bots prefer leading a side suit. They draw trump if they hold more than the total unseen trump count and at least two trumps that beat every unseen trump. They use their own hand and public plays.
- The Table menu saves Standard, Fast or Reduced motion per browser. Fast shortens the deal and trick flights while keeping the same shared game timing.

- The desktop player row now sits under the fan. The crown tilts left of the avatar and the turn prompt follows the score. Compact phones keep separate prompt positions for touch clearance. Check long names and touch previews on a physical tablet.
- PRs #39 and #40 put trump and bid choices directly on the felt, show the trick target on the bid button and enlarge opponents’ face-down hands.

- The eligible declarer sees the kitty sorted into the 16-card fan during trump choice and reveal. Gold dots mark the four additions. Only discard mode accepts selections. At 1458 × 1261 the fan uses 139px cards and the avatar sits closer to the arc.

- Hosts can change Best of (3, 5, 7 hands) in the lobby before starting. The choice carries over from the home screen and is sent when starting the match.

- Solo and multiplayer bots get distinct random names and matching portraits at match start. A disconnected human retains their identity. The Bot badge appears on their portrait only after takeover and clears on return.

- Pick from 31 portraits beside the home name field or in the lobby. The server validates and preserves the chosen portrait across seat transfers. Update the Node process as well as the browser when deploying.
- The Table menu floats over the felt. Gold ring marks the turn, crown marks the caller, ivory D marks the dealer. The contract and score follow the caller. The defending total appears at your seat if defending, otherwise East.

- Bids and passes appear by each seat. Gold marks the leader. The bid panel shows whether your team or the opponents lead, alongside the bidder and current high bid. The crest is a solid spade.

- The winning bid level stays beside trump. The 2.2-second reveal shows the winning bid and any closing pass. Caller stays at the seat.
- Seat colors follow the viewer’s positions in the bid panel and name badges. North is violet, East coral, South gold and West blue.
- The stack uses the table card width and sits in front of the dealer, offset toward their left hand. Verified all 48 starting centers against all four dealer positions at 2030 × 1208. Check the motion on a real phone next.

- Last report was East passing after North dealt on an older-looking tab. Local port 8001 serves the updated engine. Fresh solo games use the mandatory bot opener from #29. Seed 1 covers East opening 3 Low after North deals. Humans can still pass.
- The 2030 × 1208 window is below 1.9:1. Large desktops from 1500 × 900 now also get the larger face-down hands and centered layout. Browser checks cover the reported size.


- Table → Four-color deck defaults on. Clubs are green, diamonds blue, hearts red and spades black. The checkbox restores classic colors and saves locally. Check real-device contrast and side-by-side selection with Isaac.
- Bid prompt reads “Opening bid”. PR #31 moved the caller and increased individual tilt. Card centers and rotations now share a circular arc. Ultrawide opponent hands are enlarged and anchored at fixed centers as the number of cards shrinks. The end angle caps at 28 degrees, 14 on short screens and 7 in compact landscape. East and West align with the trick center. Hovering a card must never obscure the next rank.
- The existing playtest tab at http://127.0.0.1:8001/ was left alone. Reload after finishing the hand to pick up client changes. Restart the local Node server when no multiplayer room is active to pick up shared engine changes.
- Next manual checks are a real phone and a short ultrawide window under 760px tall, where the larger hand stays off for clearance. Keep the UI sparse.

## Optional house rules — ideas only

Isaac is considering a House Rules section. Keep these ideas out of the default game and wait for a future request before implementing either one.

### Throw down a winning hand

Either team could end the hand early if the player making the claim can prove their team has won using only the cards in their own hand. The claim must hold regardless of the unseen cards or how the other players play. Before designing this, clarify whether the player may also rely on the public trick history and how to score unplayed tricks.

### Bolo bid

A player could declare Bolo when bidding. If the calling team wins the hand, add the number of game wins required to win the set to that team's existing total. A best-of-three set awards 2 wins and a best-of-five awards 3. Carry any wins above the set threshold into the next set.

For example, a team with 1 win in a best-of-five earns 3 more for a successful Bolo. That gives them 4 wins. They win the set with 3 and start the next set with 1.

Before designing this, clarify when Bolo can be called, whether it changes what counts as winning the hand, and what happens if the calling team loses.

## Start here

Isaac plays with friends and prioritizes gameplay, aesthetics and honest pushback. Use Ponytail. Keep work orders separate, test each and push and merge each authorized major change before moving on. Refresh this handoff before running low on context.

PRs #7–13 reorganized files, fixed bids, redesigned the home screen and table, added rules, sound, touch preview and a natural card fan. PR #14 improved Low discards, bidding, partner play and suit tracking. Revised bots won 2,620 of 4,000 paired simulated hands against eda35a1. PRs #15–16 added host-controlled bot cover, pause when empty, saved seats and one-use cross-device recovery.

PRs #17–22 simplified the header and bidding, dealt directly into the hands, localized trick and match results, improved touch previews and closed the auction after four passes. PR #23 completes the card turnover with a short stagger. All 16 seat and contract result combinations passed in Chromium.

Latest checks passed with npm run check and npm test. The browser suite uses localhost and 127.0.0.1 as separate storage origins for transfer tests. It checks old credentials, replay, keyboard card play and mobile layouts. Real cross-device use still needs a shared reachable server. Keep actual recovery codes private.

## Run

```powershell
cd C:\projects\trumps
npm install
npm start
```

Open `http://localhost:8001/`.

Other devices on the same LAN can use `http://<host-ip>:8001/`.

The frontend loads React and Babel from CDNs, so internet access is required unless those assets are already cached. After changing a browser-loaded script or stylesheet, bump its `?v=` query in `index.html`.

## File Map

- `index.html`: static entry point and browser script loading order.
- `client/app.jsx`: start screen, lobby, routing and theme settings.
- `client/game_state.jsx`: seat helpers and React adapter for shared-engine local play and online state projections.
- `shared/game_engine.js`: server-authoritative multiplayer engine, validation, bots, timers, scoring, and private state projections.
- `client/table.jsx`: game table, card rendering and hand UI.
- `client/panels.jsx`: bidding, trump, kitty, score, action and visual tweak panels.
- `client/styles.css`: application styling and animations.
- `shared/multiplayer_protocol.js`: protocol version, event names, seats, and room-code helpers.
- `client/multiplayer_client.js`: browser WebSocket hook and explicit game commands.
- `server.js`: static server, rooms, reconnect tokens, authoritative matches, revisions, scheduling, and abandoned-room cleanup.
- `tests/game_engine_test.js`: engine, validation, privacy, and bot-match tests.
- `tests/browser_smoke_test.js`: WebSocket and real browser integration test.

## User Flow

- Landing screen supports Play Solo, Host Game and Join Game.
- Host Game creates a lobby. The host and guests choose seats before the match starts.
- The host cannot start until the host has a seat and no players remain unseated.
- Empty seats become server-controlled bots.
- Local play starts immediately and runs the same shared engine with three bot seats.
- Online play is server-authoritative for every participant, including the room host.

## Multiplayer Architecture

The Node server owns the canonical online match.

- `server.js` owns rooms, seats, host identity, game revisions, accepted action IDs, and scheduled transitions.
- `shared/game_engine.js` owns shuffle/deal, bidding, trump, kitty exchange, legal plays, trick resolution, scoring, dealer rotation, bots, and match progression.
- Local play calls the same engine directly in the browser; online play calls it through the server.
- Browsers send intent-only commands: `start_match`, `submit_bid`, `choose_trump`, `discard_kitty`, and `play_card`.
- The server derives the acting seat from the connected player token and validates every command.
- Commands include an `actionId` and `expectedRevision`. Stale actions are rejected and duplicate action IDs are ignored.
- Each player receives a seat-specific `game_state` projection. A player sees their own cards, public game data, opponent card counts, and kitty contents only when entitled to view them.
- Opponent hands are represented by hidden placeholder cards; complete hands are never broadcast to every client.
- Bots and phase timers run on the server.
- Match progression continues if the original host disconnects.
- The host can continue with a bot immediately. Otherwise the seat waits 30 seconds before bot takeover. Empty tables pause. A replacement tab takes over the old socket. Waiting players count toward the four-player limit.
- If the host disconnects, ownership transfers to the first connected seated player in `S/W/N/E` order, or to the first connected waiting player when nobody is seated.
- Rejoin from the same browser and site using the home shortcut or room code. A returning player takes over the current hand, including any bot moves.
- When the final connected player leaves, the room is deleted after `TRUMPS_ABANDONED_ROOM_TTL_MS` (30 minutes by default). A reconnect during that grace period cancels cleanup.

The host manages the lobby, starts matches and can assign a bot to a disconnected seat. The server enforces game rules.

## Game Flow

```text
dealing -> bidding -> chooseTrump -> reveal -> kitty -> play -> roundEnd/matchEnd
```

Key rules:

- Humans can always pass. Without a standing bid, bots open at 3 Low or higher even with a weak hand. After a bid, bots may pass. Four human passes redeal the same hand.
- Bids contain a level and High/Low mode. Trump is chosen after the auction.
- Same-level Low beats High.
- The contract target is `level + 5` tricks.
- Trump beats non-trump in both High and Low contracts.
- The first dealer is selected by high-card draw.
- After each hand, the next dealer comes from the losing team and alternates within that team. The dealer marker moves when the next deal starts. An all-pass redeal keeps the same dealer.
- Opening passes do not count. If the first non-pass bidder wins, only they preview the kitty before choosing trump. The table uses the engine’s kittyRevealed flag.
- Bot first-bidder declarers evaluate trump using their hand plus the kitty.
- Match score is displayed from the viewer's perspective.

## Deal Animation

- Implemented by `DealingAnimation` in `client/table.jsx`.
- Cards originate from the dealer side and advance clockwise by visible table position.
- Twelve clockwise circuits deal one card per seat, starting left of the dealer. Each standard flight takes 75 ms and finishes before the next starts. Each card has one flip at bidding, with a 10 ms stagger. Aces stay low throughout the auction and move high only when the winning contract is High. Reduced motion skips both effects.
- The local and server deal phase lasts 3720 ms. Fast mode uses about 60 ms per flight.

Visual QA is still useful when changing animation timing or table perspective.

## Validation

Run:

```powershell
npm.cmd run check
npm.cmd test
git diff --check
```

`npm.cmd run check` performs syntax checks and engine tests.

`npm.cmd test` verifies:

- A complete 52-card deal with no duplicates.
- Private hand and kitty projections.
- Invalid turn and invalid bid rejection.
- A complete server-driven bot match.
- Room creation, joining, and seat selection.
- Server-created match state and per-seat privacy.
- Server progression after host disconnect.
- Deterministic host transfer before and during a match.
- Promoted-host controls in the real React lobby.
- Abandoned-room expiry after the configured grace period.
- Reconnect cancellation of pending room cleanup.
- Real HTML/Babel/React rendering through host, seat selection, and match start.

The browser test requires access to the React and Babel CDNs used by `index.html`.

## Remaining Risks

- Rooms and matches are in memory and disappear when the server restarts.
- Server-issued per-room random reconnect tokens are stored in browser localStorage. Use Private seat code to save a one-time code before leaving. Recover a seat on another device replaces both the session and private code. A server restart or room expiry ends recovery.
- Disconnected seated players remain reserved indefinitely while at least one player keeps the room active.
- A promoted host can start a match, but there is no explicit host-transfer control or host-independent rematch protocol.
- There is no production persistence, account system, rate limiting, or deployment configuration.
- Automated tests cover architecture and smoke behavior, but not every scoring, kitty, and reconnect edge case.

## Next session

- Start from refreshed origin/main. Local main may lag. Check git status before editing.
- The Table menu holds detailed scores, rules, audio, recovery and exit. Keep the playing surface focused on the next action. The host or solo player can play again at match end.
- Chromium checks covered desktop, portrait and landscape emulation, adjacent touch previews, keyboard play, a trick winner, a fast-forwarded match and rematch. Actual phone refresh rate, Safari and four friends playing together remain unverified.
- Before further animation tuning, try a real phone on the same LAN. Check the fan when rotating mid-deal and the transition when reconnecting during a deal. Flights use server elapsed time on reconnect and remeasure their targets on resize. A normal-speed Chromium handoff resumed with 21 of 48 cards still in flight or queued.
- Table now shows the last completed trick in play order, with the lead and winner marked. The engine retains playedCards for bots and sends lastTrick in the public projection. A new hand clears it.
- The first bidder sees an eligible kitty preview inside Choose trump. Four gold dots mark incoming cards. The discard tray shows the actual selections and lets the player return one before confirming. Verified compact layouts at 320 × 568 and 568 × 320.
- Turn prompts distinguish leading, following suit and playing any card. The previous trick is first in the Table menu. Short landscape screens keep the prompt beside the trick.
- The trump announcement keeps the hand visible. Finishing a bot kitty exchange goes straight to the usual bot play timer, with no extra toast delay. Real-device review should include the smallest phone in the group, particularly with long names and a disconnect notice visible.
- TrickZone in client/table.jsx animates only new plays. A local play starts at the selected button's measured center. Other plays use the visible hand, seat or top edge. The fan stays anchored at its center as gaps close.
- Collection uses the existing engine timing. The winner stays on top as the four cards gather, then the stack slides toward that seat. Reduced motion skips both flights. Browser tests cover the play origin and stack midpoint. Manual Chromium checks covered all four destinations at 1024 × 720, 320 × 568 and 568 × 320. Try a real phone before adjusting timing further.
- On touch, tap a playable card or slide across the fan to preview. Lifting after a slide must never play. Tap Play or the same card again to commit, or Cancel to clear. Mouse and keyboard keep direct play. The Play button uses the selected card as the flight origin. Blocked cards are opaque and dimmed so ranks stay legible.
- Portrait phones up to 600px wide show all 16 discard choices in two rows. Chromium touch checks cover both rows, undo, changing previews, sliding and immediate cancellation. Also checked touch confirmation, repeat taps, following suit, and rotation in portrait and landscape emulation. Verify with a real iPhone and Android phone when available.
- Desktop hand height scales with viewport height, with a deeper curve and clearance for the bidding and discard controls. Browser tests check 12 and 16 cards at 3440 × 1440.
- Results say whether you won or lost, followed by the bidding team’s target and actual trick count. Both numbers refer to the partnership.
- Ultrawide layouts center the seats and bid controls, enlarge the fan and show both teams’ trick totals. Desktop hover lifts without changing stacking order so neighbours stay selectable. Played cards scale with height and clubs use dark green ink.
