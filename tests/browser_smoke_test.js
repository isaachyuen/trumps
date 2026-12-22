const assert = require('assert');
const childProcess = require('child_process');
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');
const WebSocket = require('ws');

const ROOT = path.resolve(__dirname, '..');
const TIMEOUT_MS = 30000;

async function main() {
  const serverPort = await getFreePort();
  const debugPort = await getFreePort();
  const server = await startServer(serverPort);
  const browser = await startBrowser(debugPort);

  try {
    const host = await openPage(debugPort, 'about:blank');
    const guest = await openPage(debugPort, 'about:blank');

    await initClient(host, serverPort);
    await initClient(guest, serverPort);

    await sendClient(host, {
      type: 'create_room',
      seat: 'S',
      waitForSeat: true,
      name: 'Smoke Host',
    });
    await waitFor(host, `window.smoke.latest('room_state')?.room?.code`);
    const roomCode = await evalValue(host, `window.smoke.latest('room_state').room.code`);

    await sendClient(guest, {
      type: 'join_room',
      roomCode,
      seat: '',
      waitForSeat: true,
      name: 'Smoke Guest',
    });
    await waitFor(guest, `window.smoke.latest('room_state')?.room?.code === ${JSON.stringify(roomCode)}`);

    await sendClient(host, { type: 'choose_seat', seat: 'S' });
    await sendClient(guest, { type: 'choose_seat', seat: 'W' });
    await waitFor(host, `
      window.smoke.latest('room_state')?.room?.seats?.S?.name === 'Smoke Host' &&
      window.smoke.latest('room_state')?.room?.seats?.W?.name === 'Smoke Guest' &&
      window.smoke.latest('room_state')?.room?.hostSeat === 'S'
    `);
    await waitFor(guest, `
      window.smoke.latest('room_state')?.room?.seats?.S?.name === 'Smoke Host' &&
      window.smoke.latest('room_state')?.room?.seats?.W?.name === 'Smoke Guest' &&
      window.smoke.latest('room_state')?.room?.hostSeat === 'S'
    `);

    await sendClient(host, {
      type: 'start_match',
      actionId: 'start-smoke-match',
      expectedRevision: 0,
      matchHands: 3,
    });
    await waitFor(host, `window.smoke.latest('game_state')?.revision >= 1`);
    await waitFor(guest, `window.smoke.latest('game_state')?.revision >= 1`);
    const revisionBeforeDisconnect = await evalValue(guest, `window.smoke.latest('game_state').revision`);
    const hostState = await evalValue(host, `window.smoke.latest('game_state').state`);
    const guestState = await evalValue(guest, `window.smoke.latest('game_state').state`);

    assert.strictEqual(hostState.round, 1);
    assert.strictEqual(hostState.matchHands, 3);
    assert.strictEqual(hostState.hands.S.length, 12);
    assert.strictEqual(guestState.hands.W.length, 12);
    assert.ok(hostState.hands.S.every(card => !card.hidden), 'host receives its private hand');
    assert.ok(hostState.hands.W.every(card => card.hidden), 'host cannot see guest hand');
    assert.ok(guestState.hands.W.every(card => !card.hidden), 'guest receives its private hand');
    assert.ok(guestState.hands.S.every(card => card.hidden), 'guest cannot see host hand');
    assert.ok(hostState.kitty.every(card => card.hidden), 'kitty is hidden before entitlement');
    assert.notDeepStrictEqual(guestState, hostState);

    await evalValue(host, `window.smoke.ws.close()`);
    await waitFor(guest, `
      window.smoke.latest('room_state')?.room?.hostSeat === 'W' &&
      window.smoke.latest('room_state')?.isHost === true
    `);
    await waitFor(guest, `
      window.smoke.latest('game_state')?.revision > ${revisionBeforeDisconnect}
    `);
    const progressed = await evalValue(guest, `window.smoke.latest('game_state')`);
    assert.ok(progressed.revision > 1, 'server advances state after host disconnect');

    const app = await openPage(debugPort, `http://127.0.0.1:${serverPort}/`);
    await waitFor(app, `document.querySelector('#start-title')?.textContent === 'Trumps'`);
    await evalValue(app, "window.postMessage({ type: '__activate_edit_mode' }, '*')");
    await waitFor(app, "document.querySelectorAll('.twk-panel [role=radiogroup]').length === 4");
    await clickButtonByText(app, 'Dark');
    await waitFor(app, "document.documentElement.dataset.theme === 'dark'");
    await click(app, '.twk-x');
    await waitFor(app, "!document.querySelector('.twk-panel')");
    await clickButtonByText(app, 'How to play');
    await waitFor(app, "document.querySelector('dialog[open] #rules-title')");
    await click(app, 'button[aria-label="Close rules"]');
    await clickButtonByText(app, 'Sound off');
    await waitFor(app, "document.querySelector('button[aria-label=Sound]').getAttribute('aria-pressed') === 'true'");
    await clickButtonByText(app, 'Sound on');
    await click(app, '.choose-avatar');
    await click(app, '.avatar-picker [data-avatar="Dog"]');
    await waitFor(app, "localStorage.getItem('trumps_avatar') === 'Dog'");
    await fill(app, '#start-player-name', 'UI Smoke Host');
    await clickButtonByText(app, 'Host Game');
    await waitFor(app, `document.querySelector('.lobby-code b')?.textContent?.length === 5`);
    await click(app, 'button[aria-label="Choose seat South"]');
    await waitFor(app, `document.querySelector('.lobby-start') && !document.querySelector('.lobby-start').disabled`);
    await waitFor(app, "document.querySelector('.lobby-seat.mine [data-avatar=Dog]')");
    await click(app, '.choose-avatar');
    await click(app, '.avatar-picker [data-avatar=Mei]');
    await waitFor(app, "document.querySelector('.lobby-seat.mine [data-avatar=Mei]')");
    await evalValue(app, "(() => { const select = document.querySelector('.lobby-panel .match-length select'); select.value = '7'; select.dispatchEvent(new Event('change', { bubbles:true })); })()");
    await click(app, '.lobby-start');
    await waitFor(app, "document.querySelector('.table-menu').textContent.includes('Best of 7')");
    await waitFor(app, `document.querySelector('.open-menu') && document.querySelector('.dealing-animation')`);

    await waitFor(app, `(() => {
      const dealer = document.querySelector('.seat:has([title="Dealer"])')?.dataset.position;
      const deck = document.querySelector('.dealing-animation.from-' + dealer);
      const seats = [...document.querySelectorAll('.seat')];
      return deck && deck.offsetWidth >= 46 &&
        new Set(seats.map(el => getComputedStyle(el).getPropertyValue('--seat-ink'))).size === 4;
    })()`);

    await waitFor(app, "document.querySelector('.seat-south [data-avatar=Mei]')");
    const tableIdentities = page => evalValue(page, `[...document.querySelectorAll('.seat')].map(seat =>
      [seat.querySelector('.player-name').textContent, seat.querySelector('img').dataset.avatar])`);
    const originalSeats = await tableIdentities(app);
    assert.strictEqual(new Set(originalSeats.map(([, avatar]) => avatar)).size, 4);
    // Use the saved browser seat from a fresh tab, then reclaim it from the original tab.
    const returning = await openPage(debugPort, `http://127.0.0.1:${serverPort}/`);
    await waitFor(returning, "document.querySelector('.resume-room')");
    await click(returning, '.resume-room');
    await waitFor(returning, "document.querySelector('.remote-table .hand-card')");
    await waitFor(app, "document.querySelector('.lobby-start')?.textContent.includes('Rejoin')");
    await click(app, '.lobby-start');
    await waitFor(app, "document.querySelector('.remote-table .hand-card')");

    // localhost and 127.0.0.1 have separate storage. Transfer without the old browser token.
    await click(app, '.open-menu');
    await click(app, '.seat-code button');
    const secret = await evalValue(app, "document.querySelector('.seat-code input').value");
    const otherDevice = await openPage(debugPort, `http://localhost:${serverPort}/`);
    await waitFor(otherDevice, "document.querySelector('.recover-seat')");
    await click(otherDevice, '.recover-seat summary');
    await fill(otherDevice, 'input[name=secret]', secret);
    await clickButtonByText(otherDevice, 'Take seat');
    await waitFor(otherDevice, "document.querySelector('.remote-table .hand-card')");
    await waitFor(app, "document.body.innerText.includes('Seat transferred')");
    assert.deepStrictEqual(await tableIdentities(otherDevice), originalSeats);
    assert.notStrictEqual(await evalValue(otherDevice, "document.querySelector('.seat-code input').value"), secret);
    await click(app, '.lobby-start');
    await waitFor(app, "document.body.innerText.includes('No saved seat')");
    const localApp = await openPage(debugPort, `http://127.0.0.1:${serverPort}/index.html`);
    await waitFor(localApp, `document.querySelector('#start-title')?.textContent === 'Trumps'`);
    await localApp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    assert.ok(await evalValue(localApp, "document.querySelector('.start-screen').scrollWidth <= innerWidth"), 'home fits on mobile');
    assert.strictEqual(await evalValue(localApp, "document.querySelectorAll('.wordmark .crest path').length"), 1);
    await fill(localApp, '#start-player-name', 'Local Smoke Player');
    // Seed the local deal so South opens and can exercise every declarer control.
    await evalValue(localApp, `(() => {
      const engine = window.TrumpsGameEngine;
      const create = engine.createMatch;
      let seed = 15;
      engine.createMatch = options => create({ ...options,
        rng: () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296 });
    })()`);
    await evalValue(localApp, "(() => { const select = document.querySelector('.match-length select'); select.value = '5'; select.dispatchEvent(new Event('change', { bubbles:true })); })()");
    await localApp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await clickButtonByText(localApp, 'Play Solo');
    await waitFor(localApp, `document.querySelector('.open-menu') && document.querySelector('.dealing-animation')`);
    assert.strictEqual(await evalValue(localApp, "document.querySelectorAll('.hand-card .card-back, .opp-card .card-back').length"), 48);
    assert.strictEqual(await evalValue(localApp, "document.querySelectorAll('.hand-card .card-face').length"), 0);
    assert.strictEqual(await evalValue(localApp, "document.querySelector('.hand-card').getAnimations().length"), 0);
    await waitFor(localApp, "document.querySelector('.bidding-panel')");
    const getHandOrder = () => evalValue(localApp, "[...document.querySelectorAll('.hand-card')].map(card => card.dataset.cardId)");
    const openingHand = await getHandOrder();
    const hearts = openingHand.filter(id => id.endsWith('♥'));
    assert.strictEqual(hearts[0], 'A♥', 'Ace starts low before any bids');
    assert.ok(await evalValue(localApp, `(() => {
      const bots = [...document.querySelectorAll('.seat:not(.seat-south)')];
      return new Set(bots.map(bot => bot.querySelector('.player-name').textContent)).size === 3 &&
        bots.every(bot => bot.querySelector('.player-name').textContent === bot.querySelector('img').dataset.avatar);
    })()`));
    await waitFor(localApp, `document.querySelectorAll('.hand-card-flip').length === 12 &&
      [...document.querySelectorAll('.hand-card-flip')].every(flip =>
        new DOMMatrix(getComputedStyle(flip).transform).m11 === -1 &&
        flip.getAnimations({ subtree: true }).map(animation => animation.animationName).join() === 'flip-hand-card')`);
    await click(localApp, '.open-menu');
    await waitFor(localApp, "document.querySelector('.table-menu[open]').textContent.includes('Best of 5')");
    await click(localApp, '.deck-setting input');
    await waitFor(localApp, "!document.documentElement.hasAttribute('data-four-colors') && localStorage.getItem('trumps_four_colors') === 'false'");
    await click(localApp, '.deck-setting input');
    await waitFor(localApp, "document.documentElement.hasAttribute('data-four-colors')");
    await evalValue(localApp, `(() => {
      const select = document.querySelector('.animation-setting select');
      select.value = 'fast';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await waitFor(localApp, "document.querySelector('.stage').dataset.animationSpeed === 'fast' && localStorage.getItem('trumps_animation_speed') === 'fast'");
    await click(localApp, '.table-menu > form button');

    await waitFor(localApp, `document.querySelectorAll('.hand-card').length === 12 &&
      [...document.querySelectorAll('.hand-card')].every(card => card.getBoundingClientRect().right <= innerWidth) &&
      !document.querySelector('.kitty-preview, .hud, .score-card')`);
    await waitFor(localApp, "document.querySelector('.bid-pass:not(:disabled)')");
    assert.ok(await evalValue(localApp, "document.querySelectorAll('.bid-level').length === 5 && document.querySelector('.bid-level').ariaPressed === 'true' && document.querySelector('.bid-submit').textContent.startsWith('Bid 3 Low')"));

    const checkWideFan = async (count, panel) => {
      await localApp.send('Emulation.setDeviceMetricsOverride', { width: 3440, height: 1440, deviceScaleFactor: 1, mobile: false });
      await waitFor(localApp, `(() => {
        const cards = [...document.querySelectorAll('.hand-card')].map(card => card.getBoundingClientRect());
        const angles = [...document.querySelectorAll('.hand-card')].map(card => new DOMMatrix(getComputedStyle(card).transform).b);
        const middle = cards[${count} / 2];
        const box = document.querySelector('${panel}').getBoundingClientRect();
        const sides = [...document.querySelectorAll('.opp-hand.west, .opp-hand.east')];
        return sides.length === 2 && sides.every(side => {
          const r = side.getBoundingClientRect();
          return r.width > 100 && (r.right < box.left || r.left > box.right) &&
            Math.abs(r.top + r.height / 2 - box.top - box.height / 2) < 2;
        }) && middle?.width > 120 && document.querySelector('.stage').offsetWidth < innerWidth * .6 &&
          cards.length === ${count} && [cards[0], cards.at(-1)].every(edge =>
          Math.abs(edge.top + edge.height / 2 - middle.top - middle.height / 2 -
            Math.abs(edge.left + edge.width / 2 - innerWidth / 2) * Math.tan(14 * Math.PI / 180)) < 2 &&
            edge.bottom < innerHeight - 150) &&
          angles[0] < -.45 && angles.at(-1) > .45 &&
          box.bottom < middle.top;
      })()`);
    };
    await checkWideFan(12, '.bidding-panel');
    await localApp.send('Emulation.setDeviceMetricsOverride', { width: 2030, height: 1208, deviceScaleFactor: 1, mobile: false });
    await waitFor(localApp, "['west','east','north'].every(pos => document.querySelector('.opp-hand.' + pos + ' .opp-card').getBoundingClientRect().height > 80)");
    await localApp.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
    await waitFor(localApp, "document.querySelector('.bidding-panel').getBoundingClientRect().top >= document.querySelector('.stage').getBoundingClientRect().top");
    await localApp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await click(localApp, '.bid-mode-toggle button:first-child');
    await waitFor(localApp, "document.querySelector('.bid-submit').textContent.startsWith('Bid 4 High') && document.querySelector('.bp-sub').textContent === '9 of 12 tricks'");
    assert.deepStrictEqual(await getHandOrder(), openingHand);
    await click(localApp, '.bid-level:first-child');
    await waitFor(localApp, "document.querySelector('.bid-submit').textContent.startsWith('Bid 3 Low')");
    await click(localApp, '.bid-level:last-child');
    await click(localApp, '.bid-submit');
    await waitFor(localApp, "document.querySelector('.bid-team.own-team')?.textContent === 'Your team leads' && document.querySelector('.bid-summary').textContent.includes('7 Low')");
    await waitFor(localApp, "document.querySelector('.trump-picker')");
    assert.ok(await evalValue(localApp, "document.querySelector('#trump-kitty-note').textContent.includes('marked in your hand')"));
    const previewIds = await evalValue(localApp, "[...document.querySelectorAll('.hand-card:disabled')].map(card => card.dataset.cardId)");
    assert.deepStrictEqual(previewIds.filter(id => openingHand.includes(id)), openingHand);
    assert.strictEqual(new Set(previewIds).size, 16);
    assert.ok(await evalValue(localApp, "document.querySelectorAll('.kitty-fresh').length === 4 && !document.querySelector('.kitty-preview')"));
    await localApp.send('Emulation.setDeviceMetricsOverride', { width: 1458, height: 1261, deviceScaleFactor: 1, mobile: false });
    await waitFor(localApp, "document.querySelector('.hand-card').offsetWidth > 130 && document.querySelector('.seat-south').getBoundingClientRect().bottom < innerHeight - 40");
    assert.strictEqual(await evalValue(localApp, "new Set([...document.querySelectorAll('.tp-suits span')].map(s => getComputedStyle(s).color)).size"), 4);
    await click(localApp, '.tp-suits button');
    await waitFor(localApp, "document.querySelector('.trump-reveal')?.textContent.includes('Spades are trump') && document.querySelector('.trump-reveal').textContent.includes('Your team needs 12 tricks')");
    await waitFor(localApp, "document.querySelector('.kp-confirm')");
    assert.deepStrictEqual(await evalValue(localApp, "[...document.querySelectorAll('.hand-card')].map(card => card.dataset.cardId)"), previewIds);
    await checkWideFan(16, '.kitty-panel');
    // A lifted card must leave its neighbour's rank clickable in either direction.
    for (const index of [7, 8, 7]) {
      const point = await evalValue(localApp, `(() => {
        const r = document.querySelectorAll('.hand-card .corner.tl')[${index}].getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      await localApp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
      await waitFor(localApp, `document.querySelectorAll('.hand-card')[${index}].matches(':hover')`);
    }
    await localApp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await waitFor(localApp, "document.querySelectorAll('.hand-card').length === 16 && [...document.querySelectorAll('.hand-card')].every(card => card.getBoundingClientRect().left >= 0 && card.getBoundingClientRect().right <= innerWidth)");
    await localApp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    const centerOf = (selector, index = 0) => evalValue(localApp, `(() => {
      const r = document.querySelectorAll('${selector}')[${index}].getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    const touch = (type, ...touchPoints) => localApp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const tap = async point => {
      await touch('touchStart', point);
      await touch('touchEnd');
    };
    assert.ok(await evalValue(localApp, `[...document.querySelectorAll('.hand-card')].every(card => {
      const r = card.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button') === card;
    })`));
    for (const index of [0, 1, 8, 15]) await tap(await centerOf('.hand-card', index));
    await waitFor(localApp, "document.querySelectorAll('.hand-card[aria-pressed=true]').length === 4");
    await waitFor(localApp, "document.querySelectorAll('button.kp-card').length === 4 && !document.querySelector('.kp-confirm').disabled");
    await tap(await centerOf('button.kp-card'));
    await waitFor(localApp, "document.querySelector('.kp-confirm').disabled && document.querySelector('.hand-card').ariaPressed === 'false'");
    await click(localApp, '.hand-card');
    await click(localApp, '.kp-confirm');
    await waitFor(localApp, "document.querySelector('.hand-card.playable')");
    await waitFor(localApp, "document.querySelector('.action-bar.your-turn')?.textContent.includes('Your lead')");
    assert.ok(await evalValue(localApp, "document.querySelector('.contract b').getAttribute('aria-label') === 'Spades trump'"));
    assert.ok(await evalValue(localApp, "document.querySelector('.action-bar').getBoundingClientRect().top >= document.querySelector('.player-hand').getBoundingClientRect().bottom"));
    await waitFor(localApp, "document.querySelector('.seat-south .caller') && document.querySelectorAll('.seat-score').length === 2");
    assert.match(await evalValue(localApp, "document.querySelector('.contract').textContent"), /7 Low/);
    await waitFor(localApp, "document.querySelector('.seat-south .seat-score').textContent.includes('Us · 0/12') && document.querySelector('.seat-east .seat-score').textContent.includes('Them · 0 tricks')");
    await localApp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await waitFor(localApp, `(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const score = box('.seat-south .seat-score');
      const prompt = box('.action-bar');
      const token = box('.seat-south .token');
      return token.bottom < innerHeight - 40 && token.top > box('.player-hand').bottom &&
        prompt.left > score.right && Math.abs(prompt.top + prompt.bottom - score.top - score.bottom) < 2;
    })()`);
    await localApp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    const fan = await evalValue(localApp, `[...document.querySelectorAll('.hand-card')].map(card => {
      const r = card.getBoundingClientRect();
      return { x: r.left + 14, y: r.top + r.height / 2 };
    })`);
    for (const index of [0, 1]) {
      await tap(fan[index]);
      await waitFor(localApp, `document.querySelectorAll('.hand-card')[${index}].classList.contains('preview')`);
    }
    await touch('touchStart', fan[1]);
    await touch('touchMove', fan[8]);
    await touch('touchEnd');
    await waitFor(localApp, `document.querySelectorAll('.hand-card')[8].ariaPressed === 'true' &&
      document.querySelector('.confirm-play').textContent.includes(document.querySelector('.preview').dataset.cardId)`);
    await tap(await centerOf('.tap-hint button'));
    await waitFor(localApp, "!document.querySelector('.preview') && document.querySelectorAll('.hand-card').length === 12");
    await localApp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    // The first play should leave the selected end of the fan, not the table center.
    await localApp.send('Emulation.setEmulatedMedia', { features: [] });
    await evalValue(localApp, "document.querySelector('.hand-card.playable').focus()");
    const origin = await evalValue(localApp, `(() => {
      const r = document.activeElement.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    })()`);
    await localApp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13 });
    await localApp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await waitFor(localApp, "document.querySelectorAll('.hand-card').length === 11 && document.querySelector('.trick-card.south')");

    const start = await evalValue(localApp, `(() => {
      const card = document.querySelector('.trick-card.south');
      card.getAnimations()[0].currentTime = 0;
      const r = card.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2, card.getAnimations()[0].effect.getTiming().duration];
    })()`);
    assert.ok(Math.hypot(start[0] - origin[0], start[1] - origin[1]) < 2);
    assert.ok(start[2] > 0 && start[2] < 330, 'Fast shortens the card flight');
    await waitFor(localApp, "document.querySelector('.trick-card.winner') && document.querySelector('.action-bar').textContent.includes('won the trick') && !document.querySelector('.toast')");
    await waitFor(localApp, "document.querySelectorAll('.trick-card.collecting').length === 4");
    assert.ok(await evalValue(localApp, `(() => {
      const zone = document.querySelector('.trick-zone').getBoundingClientRect();
      return [...document.querySelectorAll('.trick-card')].every(card => {
        const flight = card.getAnimations().find(a => a.effect.getTiming().fill === 'forwards');
        if (!flight) return false;
        flight.currentTime = flight.effect.getTiming().duration * .47;
        const r = card.getBoundingClientRect();
        return Math.abs(r.left + r.width / 2 - zone.left - zone.width / 2) < 6 &&
          Math.abs(r.top + r.height / 2 - zone.top - zone.height / 2) < 6;
      });
    })()`), 'cards meet in one stack before collection');
    // Let bots finish in memory so this test can also exercise the rematch.
    await evalValue(localApp, `(() => {
      const engine = window.TrumpsGameEngine;
      const step = engine.applyScheduled;
      engine.applyScheduled = state => {
        engine.applyScheduled = step;
        state = engine.setHumanSeats(state, []);
        for (let i = 0; i < 3000 && state.phase !== 'matchEnd'; i++) {
          state = step(state, { now: state.pendingTimer.dueAt }).state;
        }
        window.expectedResult = state.handsWon.A > state.handsWon.B ? 'You won the match' : 'You lost the match';
        return { state };
      };
    })()`);
    await waitFor(localApp, "document.querySelector('.hand-result h2')?.textContent === window.expectedResult && !!window.expectedResult");
    await click(localApp, '.open-menu');
    await waitFor(localApp, "document.querySelectorAll('.table-menu[open] .last-trick li').length === 4 && document.querySelectorAll('.last-trick .won').length === 1");
    await click(localApp, '.table-menu > form button');
    await click(localApp, '.hand-result button');
    await waitFor(localApp, "!document.querySelector('.last-trick')");
    await waitFor(localApp, "document.querySelector('.dealing-animation') && document.querySelectorAll('.seat-score').length === 0");

    const transferOwner = await openPage(debugPort, 'about:blank');
    const transferGuest = await openPage(debugPort, 'about:blank');
    await initClient(transferOwner, serverPort);
    await initClient(transferGuest, serverPort);
    await sendClient(transferOwner, {
      type: 'create_room',
      waitForSeat: true,
      name: 'Transfer Owner',
    });
    await waitFor(transferOwner, `window.smoke.latest('room_state')?.room?.code`);
    const transferCode = await evalValue(transferOwner, `window.smoke.latest('room_state').room.code`);
    await sendClient(transferGuest, {
      type: 'join_room',
      roomCode: transferCode,
      waitForSeat: true,
      name: 'Transfer Guest',
    });
    await waitFor(transferGuest, `window.smoke.latest('room_state')?.room?.code === ${JSON.stringify(transferCode)}`);
    await sendClient(transferOwner, { type: 'choose_seat', seat: 'S' });
    await sendClient(transferGuest, { type: 'choose_seat', seat: 'W' });
    await waitFor(transferGuest, `window.smoke.latest('room_state')?.room?.hostSeat === 'S'`);
    await evalValue(transferOwner, `window.smoke.ws.close()`);
    await waitFor(transferGuest, `
      window.smoke.latest('room_state')?.room?.hostSeat === 'W' &&
      window.smoke.latest('room_state')?.isHost === true
    `);
    await sendClient(transferGuest, {
      type: 'start_match',
      actionId: 'transferred-host-start',
      expectedRevision: 0,
      matchHands: 3,
    });
    await waitFor(transferGuest, `window.smoke.latest('game_state')?.revision >= 1`);

    const uiTransferOwner = await openPage(debugPort, 'about:blank');
    const transferGuestApp = await openPage(debugPort, `http://localhost:${serverPort}/trumps_table.html`);
    await initClient(uiTransferOwner, serverPort);
    await waitFor(transferGuestApp, `document.querySelector('#start-title')`);
    await sendClient(uiTransferOwner, {
      type: 'create_room',
      waitForSeat: true,
      name: 'UI Transfer Host',
    });
    await waitFor(uiTransferOwner, `window.smoke.latest('room_state')?.room?.code`);
    const uiTransferCode = await evalValue(uiTransferOwner, `window.smoke.latest('room_state').room.code`);
    await sendClient(uiTransferOwner, { type: 'choose_seat', seat: 'S' });
    await waitFor(uiTransferOwner, `window.smoke.latest('room_state')?.seat === 'S'`);

    await fill(transferGuestApp, '#start-player-name', 'UI Transfer Guest');
    await fill(transferGuestApp, '#start-room-code', uiTransferCode);
    await clickButtonByText(transferGuestApp, 'Join');
    await waitFor(transferGuestApp, `
      document.querySelector('.lobby-code b')?.textContent === ${JSON.stringify(uiTransferCode)}
    `);
    assert.ok(await evalValue(transferGuestApp, "!document.querySelector('.match-length')"));
    const uiTransferSeatEnabled = await evalValue(
      transferGuestApp,
      `!document.querySelector('button[aria-label="Choose seat West"]').disabled`,
    );
    assert.strictEqual(uiTransferSeatEnabled, true, 'promoted-host guest seat button should be enabled');
    await click(transferGuestApp, 'button[aria-label="Choose seat West"]');
    await waitFor(uiTransferOwner, `
      window.smoke.latest('room_state')?.room?.seats?.W?.name === 'UI Transfer Guest'
    `);
    await waitFor(transferGuestApp, `
      document.querySelector('.lobby-panel h1')?.textContent === 'Table lobby' &&
      document.querySelector('.lobby-seat.mine')?.textContent?.includes('W')
    `);

    const uiOwnerToken = await evalValue(uiTransferOwner, "window.smoke.latest('room_state').token");
    await evalValue(uiTransferOwner, 'window.smoke.ws.close()');
    await waitFor(transferGuestApp, `
      document.querySelector('.lobby-panel h1')?.textContent === 'Host lobby' &&
      document.querySelector('.lobby-start') &&
      !document.querySelector('.lobby-start').disabled
    `);

    await waitFor(transferGuestApp, "document.querySelector('.match-length select')");
    await click(transferGuestApp, '.lobby-start');
    await waitFor(transferGuestApp, "document.querySelector('.remote-table')");
    await initClient(uiTransferOwner, serverPort);
    await sendClient(uiTransferOwner, { type: 'join_room', roomCode: uiTransferCode, token: uiOwnerToken });
    await waitFor(uiTransferOwner, "window.smoke.latest('game_state')");
    await evalValue(uiTransferOwner, 'window.smoke.ws.close()');
    await waitFor(transferGuestApp, "document.querySelector('.room-controls span button')");
    assert.ok(await evalValue(transferGuestApp, "!document.querySelector('.bot-cover')"));
    await clickButtonByText(transferGuestApp, 'Continue with bot');
    await waitFor(transferGuestApp, "document.querySelector('.bot-cover')?.getAttribute('aria-label') === 'Bot playing for UI Transfer Host'");
    await initClient(uiTransferOwner, serverPort);
    await sendClient(uiTransferOwner, { type: 'join_room', roomCode: uiTransferCode, token: uiOwnerToken });
    await waitFor(uiTransferOwner, "window.smoke.latest('game_state')?.state.hands.S.every(card => !card.hidden)");
    await waitFor(transferGuestApp, "!document.querySelector('.room-controls span, .bot-cover')");

    const abandonedOwner = await openPage(debugPort, 'about:blank');
    const abandonedJoiner = await openPage(debugPort, 'about:blank');
    await initClient(abandonedOwner, serverPort);
    await sendClient(abandonedOwner, {
      type: 'create_room',
      waitForSeat: true,
      name: 'Abandoned Owner',
    });
    await waitFor(abandonedOwner, `window.smoke.latest('room_state')?.room?.code`);
    const abandonedCode = await evalValue(abandonedOwner, `window.smoke.latest('room_state').room.code`);
    await evalValue(abandonedOwner, `window.smoke.ws.close()`);
    await delay(1200);

    await initClient(abandonedJoiner, serverPort);
    await sendClient(abandonedJoiner, {
      type: 'join_room',
      roomCode: abandonedCode,
      waitForSeat: true,
      name: 'Late Joiner',
    });
    await waitFor(abandonedJoiner, `window.smoke.latest('error')?.message === 'Room not found.'`);

    const reconnectOwner = await openPage(debugPort, 'about:blank');
    const reconnectClient = await openPage(debugPort, 'about:blank');
    const reconnectVerifier = await openPage(debugPort, 'about:blank');
    await initClient(reconnectOwner, serverPort);
    await sendClient(reconnectOwner, {
      type: 'create_room',
      waitForSeat: true,
      name: 'Reconnect Owner',
    });
    await waitFor(reconnectOwner, `window.smoke.latest('room_state')?.room?.code`);
    const reconnectCode = await evalValue(reconnectOwner, `window.smoke.latest('room_state').room.code`);
    await sendClient(reconnectOwner, { type: 'choose_seat', seat: 'S' });
    await waitFor(reconnectOwner, `window.smoke.latest('room_state')?.seat === 'S'`);
    const reconnectToken = await evalValue(reconnectOwner, `window.smoke.latest('room_state').token`);
    await evalValue(reconnectOwner, `window.smoke.ws.close()`);
    await delay(400);

    await initClient(reconnectClient, serverPort);
    await sendClient(reconnectClient, {
      type: 'join_room',
      roomCode: reconnectCode,
      token: reconnectToken,
      waitForSeat: true,
      name: 'Reconnect Owner',
    });
    await waitFor(reconnectClient, `window.smoke.latest('room_state')?.seat === 'S'`);
    await delay(800);

    await initClient(reconnectVerifier, serverPort);
    await sendClient(reconnectVerifier, {
      type: 'join_room',
      roomCode: reconnectCode,
      waitForSeat: true,
      name: 'Reconnect Verifier',
    });
    await waitFor(reconnectVerifier, `window.smoke.latest('room_state')?.room?.code === ${JSON.stringify(reconnectCode)}`);

    const join = { type: 'join_room', roomCode: reconnectCode, waitForSeat: true };
    const seatClients = { S: reconnectOwner, W: reconnectVerifier };
    for (const seat of ['N', 'E']) {
      const player = await openPage(debugPort, 'about:blank');
      seatClients[seat] = player;
      await initClient(player, serverPort);
      await sendClient(player, { ...join, seat, waitForSeat: false });
      await waitFor(player, `window.smoke.latest('room_state')?.seat === '${seat}'`);
    }
    const fifth = await openPage(debugPort, 'about:blank');
    await initClient(fifth, serverPort);
    await sendClient(fifth, join);
    await waitFor(fifth, `window.smoke.latest('error')?.message === 'Room is full.'`);

    // A replacement tab can reclaim a full room without losing the host seat.
    await initClient(reconnectOwner, serverPort);
    await sendClient(reconnectOwner, { ...join, token: reconnectToken });
    await waitFor(reconnectClient, 'window.smoke.ws.readyState === WebSocket.CLOSED');
    await sendClient(reconnectVerifier, { type: 'choose_seat', seat: 'W' });
    await waitFor(reconnectOwner, `window.smoke.latest('room_state')?.room.seats.W?.connected`);
    assert.ok(await evalValue(reconnectOwner, "window.smoke.latest('room_state').isHost"));
    await sendClient(reconnectOwner, { type: 'start_match', matchHands: 3 });
    await waitFor(reconnectOwner, "window.smoke.latest('game_state')?.state.phase === 'bidding'");
    const bidder = await evalValue(reconnectOwner, "window.smoke.latest('game_state').state.bidTurn");
    const observer = bidder === 'S' ? reconnectVerifier : reconnectOwner;
    const token = await evalValue(seatClients[bidder], "window.smoke.latest('room_state').token");
    await evalValue(seatClients[bidder], 'window.smoke.ws.close()');
    await waitFor(observer, `window.smoke.latest('room_state').room.seats.${bidder}.awaitingReturn`);
    const hostPage = bidder === 'S' ? seatClients.W : seatClients.S;
    const other = seatClients[Object.keys(seatClients).find(key => key !== bidder && seatClients[key] !== hostPage)];
    await sendClient(other, { type: 'use_bot', seat: bidder });
    await waitFor(other, "window.smoke.latest('invalid_action')?.message.includes('Only the host')");
    await sendClient(hostPage, { type: 'use_bot', seat: bidder });
    await waitFor(observer, "window.smoke.latest('game_state')?.state.bids.length === 1");
    assert.ok(await evalValue(observer, "window.smoke.latest('game_state').state.bids[0].level >= 3"), 'replacement bot must open');

    const secretKey = await evalValue(seatClients[bidder], "window.smoke.latest('room_state').recoveryCode");
    await sendClient(fifth, { ...join, recoveryCode: 'invalid' });
    await waitFor(fifth, "window.smoke.latest('error')?.message.includes('Invalid or already used')");
    await sendClient(fifth, join);
    await waitFor(fifth, "window.smoke.latest('error')?.message.includes('No saved seat')");
    await initClient(seatClients[bidder], serverPort);
    await sendClient(seatClients[bidder], { ...join, token, resumeOnly: true });
    await waitFor(seatClients[bidder], `window.smoke.latest('game_state')?.state.bids[0].seat === '${bidder}' &&
      window.smoke.latest('room_state').seat === '${bidder}'`);
    await sendClient(fifth, { ...join, recoveryCode: secretKey });
    await waitFor(fifth, "window.smoke.latest('game_state')?.state.bids.length === 1");
    await waitFor(seatClients[bidder], 'window.smoke.ws.readyState === WebSocket.CLOSED');
    await initClient(seatClients[bidder], serverPort);
    await sendClient(seatClients[bidder], { ...join, recoveryCode: secretKey });
    await waitFor(seatClients[bidder], "window.smoke.latest('error')?.message.includes('Invalid or already used')");
    console.log(`browser smoke ok: room ${roomCode}, phase ${progressed.state.phase}, revision ${progressed.revision}`);
  } finally {
    await closeBrowser(browser);
    server.kill();
  }
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function startServer(port) {
  return new Promise((resolve, reject) => {
    const server = childProcess.spawn(process.execPath, ['server.js'], {
      cwd: ROOT,
      env: {
        ...process.env,
        HOST: '127.0.0.1',
        PORT: String(port),
        TRUMPS_TIMER_SCALE: '0.1',
        TRUMPS_ABANDONED_ROOM_TTL_MS: '1000',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const timer = setTimeout(() => {
      server.kill();
      reject(new Error('Timed out waiting for test server'));
    }, TIMEOUT_MS);
    server.once('error', reject);
    server.stdout.on('data', chunk => {
      if (String(chunk).includes(`:${port}`)) {
        clearTimeout(timer);
        resolve(server);
      }
    });
    server.stderr.on('data', chunk => process.stderr.write(chunk));
  });
}

async function startBrowser(debugPort) {
  const executable = findBrowser();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trumps-browser-smoke-'));
  const browser = childProcess.spawn(executable, [
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userDataDir}`,
    '--headless=new',
    '--disable-gpu',
    '--disable-software-rasterizer',
    '--disable-gpu-compositing',
    '--in-process-gpu',
    '--no-sandbox',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  browser.userDataDir = userDataDir;
  let stderr = '';
  browser.stderr.on('data', chunk => {
    stderr += String(chunk);
  });
  await Promise.race([
    waitForHttp(`http://127.0.0.1:${debugPort}/json/version`),
    new Promise((_, reject) => {
      browser.once('exit', code => {
        reject(new Error(`Browser exited during startup with ${code}${stderr ? `\n${stderr}` : ''}`));
      });
    }),
  ]);
  return browser;
}

async function closeBrowser(browser) {
  if (!browser) return;
  browser.kill();
  await new Promise(resolve => browser.once('exit', resolve));
  if (browser.userDataDir) {
    fs.rmSync(browser.userDataDir, { recursive: true, force: true });
  }
}

function findBrowser() {
  const explicit = process.env.BROWSER_PATH || process.env.CHROME_PATH || process.env.EDGE_PATH;
  const candidates = [
    explicit,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
  ].filter(Boolean);
  const found = candidates.find(candidate => fs.existsSync(candidate));
  if (!found) {
    throw new Error('No Chromium browser found. Set BROWSER_PATH, CHROME_PATH, or EDGE_PATH to run the smoke test.');
  }
  return found;
}

async function openPage(debugPort, url) {
  const target = await requestJson({
    hostname: '127.0.0.1',
    port: debugPort,
    path: `/json/new?${encodeURIComponent(url)}`,
    method: 'PUT',
  });
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.once('open', resolve);
    ws.once('error', reject);
  });
  const page = createCdpPage(ws);
  await page.send('Runtime.enable');
  await page.send('Page.enable');
  await page.send('Page.bringToFront');
  await waitFor(page, `document.readyState === 'complete'`);
  return page;
}

function initClient(page, serverPort) {
  return evalValue(page, `
    new Promise((resolve, reject) => {
      const ws = new WebSocket('ws://127.0.0.1:${serverPort}/ws');
      window.smoke = {
        ws,
        events: [],
        latest(type) {
          return [...this.events].reverse().find(event => event.type === type) || null;
        },
      };
      ws.onmessage = event => window.smoke.events.push(JSON.parse(event.data));
      ws.onopen = () => resolve(true);
      ws.onerror = () => reject(new Error('Smoke WebSocket failed'));
    })
  `);
}

function sendClient(page, message) {
  return evalValue(page, `
    (() => {
      window.smoke.ws.send(${JSON.stringify(JSON.stringify(message))});
      return true;
    })()
  `);
}

function createCdpPage(ws) {
  let id = 0;
  const pending = new Map();
  ws.on('message', raw => {
    const message = JSON.parse(raw);
    if (!message.id) return;
    const handlers = pending.get(message.id);
    if (!handlers) return;
    pending.delete(message.id);
    if (message.error) handlers.reject(new Error(message.error.message));
    else handlers.resolve(message.result);
  });
  return {
    send(method, params = {}) {
      const nextId = ++id;
      ws.send(JSON.stringify({ id: nextId, method, params }));
      return new Promise((resolve, reject) => pending.set(nextId, { resolve, reject }));
    },
    close() {
      ws.close();
    },
  };
}

async function evalValue(page, expression) {
  const result = await page.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || 'Browser evaluation failed');
  }
  return result.result.value;
}

async function waitFor(page, expression, timeoutMs = TIMEOUT_MS) {
  const start = Date.now();
  let lastError;
  while (Date.now() - start < timeoutMs) {
    try {
      if (await evalValue(page, `Boolean(${expression})`)) return;
    } catch (error) {
      lastError = error;
    }
    await delay(100);
  }
  throw new Error(`Timed out waiting for browser condition: ${expression}${lastError ? ` (${lastError.message})` : ''}`);
}

function fill(page, selector, value) {
  return evalValue(page, `
    (() => {
      const input = document.querySelector(${JSON.stringify(selector)});
      if (!input) throw new Error('Missing input ${selector}');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.blur();
      return true;
    })()
  `);
}

function click(page, selector) {
  return evalValue(page, `
    (() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (!element) throw new Error('Missing element ${selector}');
      element.click();
      return true;
    })()
  `);
}

function clickButtonByText(page, text) {
  return evalValue(page, `
    (() => {
      const button = [...document.querySelectorAll('button')]
        .find(next => next.textContent.trim().includes(${JSON.stringify(text)}));
      if (!button) throw new Error('Missing button ${text}');
      button.click();
      return true;
    })()
  `);
}

async function smokeStateJson(page) {
  return evalValue(page, `JSON.stringify(window.__TRUMPS_SMOKE_STATE__)`);
}

async function smokeState(page) {
  return JSON.parse(await smokeStateJson(page));
}

function waitForHttp(url) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      http.get(url, res => {
        res.resume();
        resolve();
      }).on('error', error => {
        if (Date.now() - started > TIMEOUT_MS) reject(error);
        else setTimeout(attempt, 100);
      });
    };
    attempt();
  });
}

function requestJson(options) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
