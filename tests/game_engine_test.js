const assert = require('assert');
const engine = require('../shared/game_engine');

function seededRandom(seed = 1) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

function runScheduled(state, now, rng) {
  const result = engine.applyScheduled(state, { now, rng });
  assert.ifError(result.error ? new Error(result.error) : null);
  return result.state;
}

function testDealAndProjectionPrivacy() {
  const state = engine.createMatch({
    humanSeats: ['S', 'W'],
    seatNames: { S: 'South Player', W: 'West Player' },
    rng: seededRandom(3),
    now: 1000,
  });
  const allCards = [...Object.values(state.hands).flat(), ...state.kitty];
  assert.strictEqual(allCards.length, 52);
  assert.strictEqual(new Set(allCards.map(card => card.id)).size, 52);

  const south = engine.projectState(state, 'S');
  const west = engine.projectState(state, 'W');
  assert.ok(south.hands.S.every(card => !card.hidden));
  assert.ok(south.hands.W.every(card => card.hidden));
  assert.ok(west.hands.W.every(card => !card.hidden));
  assert.ok(west.hands.S.every(card => card.hidden));
  assert.ok(south.kitty.every(card => card.hidden));
}

function testValidatedCommands() {
  let now = 2000;
  let state = engine.createMatch({
    humanSeats: engine.SEATS,
    rng: seededRandom(7),
    now,
  });
  now += engine.DELAYS.deal;
  state = runScheduled(state, now, seededRandom(8));

  const wrongSeat = engine.SEATS.find(seat => seat !== state.bidTurn);
  assert.match(
    engine.applyCommand(state, wrongSeat, { type: 'submit_bid', bid: { level: 4, mode: 'high' } }, { now }).error,
    /not your turn/i,
  );
  assert.match(
    engine.applyCommand(state, state.bidTurn, { type: 'submit_bid', bid: { level: 3, mode: 'high' } }, { now }).error,
    /does not beat/i,
  );

  const accepted = engine.applyCommand(
    state,
    state.bidTurn,
    { type: 'submit_bid', bid: { level: 4, mode: 'high' } },
    { now },
  );
  assert.ifError(accepted.error ? new Error(accepted.error) : null);
  assert.strictEqual(accepted.state.bids.length, 1);
}

function testEastOpensAfterNorthDeals() {
  const rng = seededRandom(1);
  const deal = engine.createMatch({ humanSeats: ['S'], rng, now: 1000 });
  assert.strictEqual(deal.dealer, 'N');
  const auction = runScheduled(deal, deal.pendingTimer.dueAt, rng);
  const next = runScheduled(auction, auction.pendingTimer.dueAt, rng);
  assert.deepStrictEqual(next.bids, [{ seat: 'E', level: 3, mode: 'low' }]);
  assert.strictEqual(next.bidTurn, 'S');
}

function testFirstActualBidPreview() {
  const pass = { pass: true };
  const bid = { level: 4, mode: 'high' };
  for (const calls of [
    [bid, pass, pass, pass], [pass, bid, pass, pass],
    [pass, pass, bid, pass], [pass, pass, pass, bid],
    [pass, bid, { level: 5, mode: 'low' }, pass],
  ]) {
    const rng = seededRandom(5);
    let state = engine.createMatch({ humanSeats: engine.SEATS, rng });
    state = runScheduled(state, state.pendingTimer.dueAt, rng);
    const first = calls.indexOf(bid);
    for (const call of calls) {
      state = engine.applyCommand(state, state.bidTurn, { type: 'submit_bid', bid: call }).state;
    }
    assert.strictEqual(state.phase, 'chooseTrump');
    for (const seat of engine.SEATS) {
      const view = engine.projectState(state, seat);
      const eligible = seat === state.contract.declarer && seat === state.bids[first].seat;
      assert.strictEqual(view.kittyRevealed, eligible);
      if (eligible) assert.deepStrictEqual(view.kitty, state.kitty);
      else assert.ok(view.kitty.every(card => card.hidden));
    }
  }
}

function testAllPassRedeal() {
  const rng = seededRandom(8);
  let state = engine.createMatch({ humanSeats: engine.SEATS, rng, now: 1000 });
  state = runScheduled(state, state.pendingTimer.dueAt, rng);
  const opener = state.bidTurn;
  const pass = { type: 'submit_bid', bid: { pass: true } };
  for (let i = 0; i < 4; i++) state = engine.applyCommand(state, state.bidTurn, pass).state;
  assert.strictEqual(state.bidTurn, null);
  assert.strictEqual(state.pendingTimer.type, 'redeal');
  assert.match(engine.applyCommand(state, opener, pass).error, /not your turn/i);
  const fresh = runScheduled(state, state.pendingTimer.dueAt, rng);
  assert.strictEqual(fresh.phase, 'dealing');
  assert.strictEqual(fresh.bidTurn, opener);
  assert.strictEqual(fresh.bids.length, 0);
  assert.strictEqual(fresh.round, state.round);
}

function testFollowingSuitValidation() {
  const leadCard = { suit: '\u2665', rank: 'A', id: 'A\u2665' };
  const followCard = { suit: '\u2665', rank: '2', id: '2\u2665' };
  const offSuitCard = { suit: '\u2660', rank: 'A', id: 'A\u2660' };
  const state = {
    ...engine.createMatch({ humanSeats: engine.SEATS, rng: seededRandom(9), now: 3000 }),
    phase: 'play',
    contract: { level: 4, mode: 'high', suit: '\u2663', declarer: 'S', team: 'A' },
    trump: '\u2663',
    turn: 'W',
    hands: {
      S: [],
      W: [followCard, offSuitCard],
      N: [],
      E: [],
    },
    trickPlays: [{ seat: 'S', card: leadCard }],
    pendingTimer: null,
  };
  assert.match(
    engine.applyCommand(state, 'W', { type: 'play_card', cardId: offSuitCard.id }, { now: 3001 }).error,
    /follow suit/i,
  );
  const accepted = engine.applyCommand(state, 'W', { type: 'play_card', cardId: followCard.id }, { now: 3001 });
  assert.ifError(accepted.error ? new Error(accepted.error) : null);
}

function testBotOnlyMatchCompletes() {
  const rng = seededRandom(11);
  let now = 5000;
  let state = engine.createMatch({ humanSeats: [], matchHands: 3, rng, now });
  for (let steps = 0; steps < 3000 && state.phase !== 'matchEnd'; steps += 1) {
    assert.ok(state.pendingTimer, `bot match stalled in ${state.phase}`);
    now += Math.max(1, state.pendingTimer.delay);
    const before = state;
    state = runScheduled(state, now, rng);
    if (before.pendingTimer.type === 'collect_complete' && state.phase === 'roundEnd') {
      const losingTeam = state.handsWon.A > before.handsWon.A ? 'B' : 'A';
      assert.strictEqual(state.dealer, before.dealer, 'the completed hand keeps its dealer');
      assert.strictEqual(engine.TEAM[state.nextRoundDealer], losingTeam);
      assert.strictEqual(state.nextRoundDealer, before.nextDealerByTeam[losingTeam]);
    }
    if (before.pendingTimer.type === 'advance_round') {
      assert.strictEqual(state.dealer, before.nextRoundDealer);
      assert.strictEqual(state.bidTurn, engine.NEXT[state.dealer]);
    }
    if (before.pendingTimer.type === 'collect_complete') {
      const expected = { plays: before.trickPlays, winner: before.pendingTimer.winner };
      for (const seat of engine.SEATS) assert.deepStrictEqual(engine.projectState(state, seat).lastTrick, expected);
    }
    if (state.phase === 'dealing') assert.strictEqual(state.lastTrick, null);
  }
  assert.strictEqual(state.phase, 'matchEnd');
  assert.ok(state.handsWon.A >= 2 || state.handsWon.B >= 2);
}

function testSeatHandoff() {
  const rng = seededRandom(7);
  let state = runScheduled(engine.createMatch({ humanSeats: engine.SEATS, rng }), 1000, rng);
  const seat = state.bidTurn;
  const others = engine.SEATS.filter(other => other !== seat);
  state = engine.setHumanSeats(state, others);
  assert.strictEqual(state.pendingTimer.type, 'bot_bid');
  assert.strictEqual(engine.setHumanSeats(state, []).pendingTimer, state.pendingTimer);
  state = engine.setHumanSeats(state, engine.SEATS);
  assert.strictEqual(state.pendingTimer, null);
  for (const bid of [{ level: 4, mode: 'high' }, ...Array(3).fill({ pass: true })]) {
    state = engine.applyCommand(state, state.bidTurn, { type: 'submit_bid', bid }).state;
  }
  assert.strictEqual(state.phase, 'chooseTrump');
  state = engine.setHumanSeats(state, others);
  assert.strictEqual(state.pendingTimer.type, 'reveal');
  state = runScheduled(state, 2000, rng);
  assert.strictEqual(state.pendingTimer.type, 'bot_kitty');
  state = engine.setHumanSeats(state, engine.SEATS);
  assert.strictEqual(state.pendingTimer, null);
  assert.strictEqual(state.hands[seat].length, 16);
  state = runScheduled(engine.setHumanSeats(state, others), 3000, rng);
  assert.strictEqual(state.hands[seat].length, 12);
  assert.strictEqual(new Set(state.hands[seat].map(card => card.id)).size, 12);
  assert.strictEqual(state.toast, null);
  assert.strictEqual(state.pendingTimer.type, 'bot_play');
  state = engine.setHumanSeats(state, engine.SEATS);
  assert.strictEqual(state.pendingTimer, null);
  assert.strictEqual(engine.setHumanSeats(state, others).pendingTimer.type, 'bot_play');
}

function testBotDecisions() {
  const deck = engine.buildDeck();
  const [spades, hearts, , clubs] = engine.SUITS;
  const card = (suit, rank) => deck.find(c => c.suit === suit && c.rank === rank);
  const weak = deck.filter(c => ['7', '8', '9'].includes(c.rank));
  assert.deepStrictEqual(engine.botBid(weak, null), { level: 3, mode: 'low' });
  assert.deepStrictEqual(engine.botBid(weak, null, { pass: true }), { level: 3, mode: 'low' });
  assert.ok(engine.botBid(weak, { seat: 'E', level: 3, mode: 'low' }).pass);
  const partner = { seat: 'N', level: 3, mode: 'low' };
  assert.ok(engine.botBid(deck.slice(0, 12), partner, partner).pass);

  const state = engine.createMatch({ rng: seededRandom(22) });
  const combined = deck.filter(c => c.suit === hearts || (c.suit === clubs && ['2', '3', '4'].includes(c.rank)));
  const after = runScheduled({
    ...state, phase: 'kitty', trump: clubs,
    contract: { mode: 'low', declarer: 'S', level: 3, team: 'A' },
    hands: { ...state.hands, S: combined.slice(0, 12) },
    kitty: combined.slice(12), pendingTimer: { type: 'bot_kitty' },
  }, 100);
  assert.ok(after.hands.S.includes(card(hearts, '2')));
  assert.ok(!after.hands.S.includes(card(hearts, 'K')));
  const lead = engine.botPlay('S', [card(hearts, 'A'), card(clubs, 'A')], [], spades, false,
    { voids: { W: { [hearts]: true } } });
  assert.strictEqual(lead.suit, clubs);

  const defense = { contract: { team: 'A', level: 4 } };
  const offSuit = card(clubs, '7');
  const trumpHand = ranks => [...ranks.map(rank => card(spades, rank)), offSuit];
  const strong = trumpHand(['A', 'K', 'Q', 'J', '10', '9', '8']);
  assert.strictEqual(engine.botPlay('W', strong, [], spades, false, defense).rank, 'A');
  const short = trumpHand(['A', 'K', 'Q', 'J', '10', '9']);
  assert.strictEqual(engine.botPlay('W', short, [], spades, false, defense), offSuit);
  const longButWeak = trumpHand(['K', 'Q', 'J', '10', '9', '8', '7']);
  assert.strictEqual(engine.botPlay('W', longButWeak, [], spades, false, defense), offSuit);
  assert.strictEqual(engine.botPlay('W', longButWeak, [], spades, false, {
    ...defense, playedCards: [card(spades, 'A')],
  }).rank, 'K');
  const low = trumpHand(['A', '2', '3', '4', '5', '6', '7']);
  assert.strictEqual(engine.botPlay('W', low, [], spades, true, defense), card(spades, 'A'));
  assert.strictEqual(engine.botPlay('W', [card(spades, '4')], [], spades, false, defense).suit, spades);

  const play = engine.botPlay('W', [card(spades, '4'), card(clubs, '3')],
    [{ seat: 'S', card: card(hearts, 'K') }], spades, false, {
      contract: { team: 'A', level: 4 }, tricksWon: { W: 1, E: 1, S: 4, N: 4 },
    });
  assert.strictEqual(play.suit, spades, 'defenders must win both remaining tricks');
}

testBotDecisions();
testSeatHandoff();
testDealAndProjectionPrivacy();
testValidatedCommands();
testEastOpensAfterNorthDeals();
testFirstActualBidPreview();
testAllPassRedeal();
testFollowingSuitValidation();
testBotOnlyMatchCompletes();
console.log('game engine tests ok');
