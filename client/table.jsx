{
// Main table rendering and table-only widgets.
const { useState } = React;

function CardFace({ rank, suit }) {
  const isRed = suit === '\u2665' || suit === '\u2666';
  const suitClass = {
    '\u2663': 'clubs',
    '\u2666': 'diamonds',
    '\u2665': 'hearts',
    '\u2660': 'spades',
  }[suit] || '';
  const isFace = ['J','Q','K'].includes(rank);
  const isAce = rank === 'A';

  return (
    <div className={`card-face ${isRed ? 'red' : ''} ${suitClass} ${isFace ? 'face-card' : ''}`}>
      <div className="corner tl">
        <div className="rank">{rank}</div>
        <div className="corner-suit">{suit}</div>
      </div>
      <div className="corner br">
        <div className="rank">{rank}</div>
        <div className="corner-suit">{suit}</div>
      </div>

      {isFace ? (
        <div className="face-letter" data-suit={suit}>{rank}</div>
      ) : isAce ? (
        <div className="center-suit">{suit}</div>
      ) : (
        <PipGrid n={Number(rank)} suit={suit} />
      )}
    </div>
  );
}

// Render pip grids in classic playing-card layouts
function PipGrid({ n, suit }) {
  // positions in % of card area, in a 3-col x 5-row grid
  const layouts = {
    2:  [[2,1],[2,5]],
    3:  [[2,1],[2,3],[2,5]],
    4:  [[1,1],[3,1],[1,5],[3,5]],
    5:  [[1,1],[3,1],[2,3],[1,5],[3,5]],
    6:  [[1,1],[3,1],[1,3],[3,3],[1,5],[3,5]],
    7:  [[1,1],[3,1],[2,2],[1,3],[3,3],[1,5],[3,5]],
    8:  [[1,1],[3,1],[2,2],[1,3],[3,3],[2,4],[1,5],[3,5]],
    9:  [[1,1],[3,1],[1,2.3],[3,2.3],[2,3],[1,3.7],[3,3.7],[1,5],[3,5]],
    10: [[1,1],[3,1],[1,2.2],[3,2.2],[2,1.9],[2,4.1],[1,3.8],[3,3.8],[1,5],[3,5]],
  };
  const positions = layouts[n] || Array.from({ length: n }, (_, i) => [
    i % 2 === 0 ? 1 : 3,
    Math.floor(i / 2) + 1,
  ]);

  return (
    <div style={{
      position: 'absolute',
      inset: '26% 34%',
    }}>
      {positions.map(([col, row], i) => (
        <span key={i} className={`pip-suit ${suit === '\u2663' ? 'clubs' : suit === '\u2660' ? 'spades' : ''}`} style={{
          position: 'absolute',
          left: `${((col - 1) / 2) * 100}%`,
          top: `${((row - 1) / 4) * 100}%`,
          fontSize: 'calc(var(--card-w) * 0.18)',
          lineHeight: 1,
          fontFamily: '"Bookman Old Style", serif',
          transform: `translate(-50%, -50%) ${row > 3 ? 'rotate(180deg)' : ''}`,
        }}>{suit}</span>
      ))}
    </div>
  );
}

function CardBack({ pattern = 'diamonds' }) {
  return <div className={`card-back ${pattern}`} />;
}

function HandResult({ state }) {
  const { phase, mySeat, contract, teamA_tricks, teamB_tricks, matchHands, startMatch, isRemoteClient, multiplayer } = state;
  const final = phase === 'matchEnd';
  const declaring = contract.team === TEAM[mySeat];
  const tricks = contract.team === 'A' ? teamA_tricks : teamB_tricks;
  const needed = contract.level + 5;
  const won = declaring === (tricks >= needed);
  return (
    <section className="hand-result" role="status">
      <h2>{won ? 'You won' : 'You lost'} the {final ? 'match' : 'hand'}</h2>
      <p><strong>{declaring ? 'Your team' : 'Their team'}</strong> needed {needed} tricks and took {tricks}.</p>
      {!final ? <small>Dealing next hand…</small> : !isRemoteClient || multiplayer.isHost ? (
        <button className="btn btn-primary" onClick={() => startMatch(matchHands)}>Play again</button>
      ) : <small>Waiting for the host to start a rematch</small>}
    </section>
  );
}

function TableMenu({ state, tools, animationSpeed, setAnimationSpeed }) {
  const menu = React.useRef(null);
  const [fourColors, setFourColors] = useState(() => localStorage.getItem('trumps_four_colors') !== 'false');
  React.useEffect(() => {
    document.documentElement.toggleAttribute('data-four-colors', fourColors);
  }, [fourColors]);
  const { round, matchHands, handsWon, teamScore, multiplayer, isRemoteClient,
    contract, mySeat, seatName, teamA_tricks, teamB_tricks } = state;
  const us = TEAM[mySeat];
  const them = opponentTeam(us);
  const tricks = { A: teamA_tricks, B: teamB_tricks };
  return (
    <div className="table-tools table-access">
        <button className="open-menu" aria-haspopup="dialog" onClick={() => menu.current.showModal()}>Table ☰</button>
        <dialog ref={menu} className="table-menu" aria-labelledby="table-title">
          <form method="dialog"><button>Close</button></form>
          <h2 id="table-title">{isRemoteClient ? 'Room ' + multiplayer.room.code : 'Solo game'}</h2>
          <p>Hand {round} · Best of {matchHands}</p>
          {state.lastTrick && <section className="last-trick">
            <h3>Last trick</h3>
            <ol>
              {state.lastTrick.plays.map(({ seat, card }, i) => (
                <li key={seat} className={seat === state.lastTrick.winner ? 'won' : ''}>
                  <span>{seat === mySeat ? 'You' : seatName(seat)}</span>
                  <CardLabel card={card} />
                  <small>{i === 0 ? 'Led' : ''}{seat === state.lastTrick.winner ? (i === 0 ? ' · Won' : 'Won') : ''}</small>
                </li>
              ))}
            </ol>
          </section>}
          <table>
            <thead><tr><th>Team</th><th>Hands</th><th>Tricks</th><th>Points</th></tr></thead>
            <tbody>{[us, them].map(team => (
              <tr key={team}>
                <th>{team === us ? 'Us' : 'Them'}<small>{teamLabel(team, seatName)}</small></th>
                <td>{handsWon[team]}</td><td>{tricks[team]}</td><td>{teamScore[team]}</td>
              </tr>
            ))}</tbody>
          </table>
          {contract && <p>{seatName(contract.declarer)} bid {contract.level} {contract.mode}
            {contract.suit && ' · ' + SUIT_NAMES[contract.suit] + ' are trump'}</p>}
          <label className="deck-setting">
            <input type="checkbox" checked={fourColors} onChange={event => {
              setFourColors(event.target.checked);
              localStorage.setItem('trumps_four_colors', String(event.target.checked));
            }} />
            Four-color deck
          </label>
          <label className="animation-setting">
            Animation speed
            <select value={animationSpeed} onChange={event => {
              const speed = event.target.value;
              localStorage.setItem('trumps_animation_speed', speed);
              setAnimationSpeed(speed);
            }}>
              <option value="standard">Standard</option>
              <option value="fast">Fast</option>
              <option value="reduced">Reduced motion</option>
            </select>
          </label>
          {tools}
          {isRemoteClient && <SeatCode session={multiplayer} />}
          <a href="/" onClick={event => {
            if (!isRemoteClient && phase !== 'matchEnd' && !window.confirm('End this solo game?')) event.preventDefault();
          }}>{isRemoteClient ? 'Leave table' : 'Return home'}</a>
        </dialog>
    </div>
  );
}

function Seat({ state, pos, seat, avatar }) {
  const { mySeat, dealer, activeSeat, bids, currentHigh, phase, contract, seatName, viewSeats } = state;
  const bid = phase === 'bidding' && bids.find(b => b.seat === seat);
  const leading = bid && currentHigh?.seat === seat;
  const caller = phase === 'play' && contract.declarer === seat;
  const ours = TEAM[seat] === TEAM[mySeat];
  const defending = phase === 'play' && TEAM[seat] !== contract.team;
  const showScore = caller || (defending && seat === (ours ? mySeat : viewSeats.east));
  const count = TEAM[seat] === 'A' ? state.teamA_tricks : state.teamB_tricks;
  const name = seatName(seat);
  const player = state.multiplayer.room?.seats[seat];
  const covered = state.isRemoteClient && player && !player.connected && !player.awaitingReturn;
  return (
    <div data-position={pos} className={['seat', 'seat-' + pos, activeSeat === seat ? 'active' : '', leading ? 'leading' : ''].join(' ')}>
      <div className="identity">
        <div className="token">
          <Avatar name={avatar} />
          {caller && <svg className="caller" role="img" aria-label="Caller" viewBox="0 0 40 30">
            <title>Caller</title>
            <path fill="#ffda80" d="M5 22 1 5l12 8 7-12 7 12 12-8-4 17ZM5 25h30v4H5Z" />
          </svg>}
          {covered && <span className="bot-cover" role="status" aria-label={'Bot playing for ' + name}>Bot</span>}
          {dealer === seat && <small title="Dealer" aria-label="Dealer">D</small>}
        </div>
        <span className="player-name" title={name}>{name}</span>
      </div>
      {bid && <b className="seat-bid">{bid.pass ? 'Pass' : bid.level + (bid.mode === 'low' ? ' Low' : ' High')}</b>}
      {leading && <em>Leading</em>}
      {showScore && <div className="seat-score">
        {caller && <strong className="contract">
          <b data-suit={contract.suit} className={['♥','♦'].includes(contract.suit) ? 'red' : ''} role="img" aria-label={SUIT_NAMES[contract.suit] + ' trump'}>{contract.suit}</b>
          {' '}{contract.level} {contract.mode === 'low' ? 'Low' : 'High'}
        </strong>}
        <span>{ours ? 'Us' : 'Them'} · {count}{caller ? '/' + (contract.level + 5) : count === 1 ? ' trick' : ' tricks'}</span>
      </div>}
    </div>
  );
}

function OppHand({ pos, count, pattern }) {
  return (
    <div className={`opp-hand ${pos}`}>
      {Array.from({length: count}).map((_,i) => (
        <div key={i} className="opp-card"><CardBack pattern={pattern} /></div>
      ))}
    </div>
  );
}

function PlayerHand({ phase, pattern, hand, legalIds, isMyTurn, onPlay, kittyMode, kittyDiscards = [], onToggleDiscard, kittyIds = [] }) {
  const [preview, setPreview] = useState(null);
  const selected = React.useRef(null);
  const touch = React.useRef(null);
  React.useEffect(() => {
    if (!isMyTurn) setPreview(null);
  }, [isMyTurn]);
  const dealing = phase === 'dealing';
  const revealing = phase === 'bidding';
  const previewCard = isMyTurn && legalIds.includes(preview) && hand.find(card => card.id === preview);
  const total = hand.length;
  const gaps = Math.max(0, total - 1);
  const width = `min(calc(100vw - 44px), calc(var(--card-w) + var(--fan-step, 42px) * ${gaps}))`;
  // A slide previews only. Hit-test the middle of the fan even when a card lifts.
  function slide(event) {
    const start = touch.current;
    if (!start || event.pointerId !== start.pointerId) return;
    if (!start.moved && Math.abs(event.clientX - start.x) < 7) return;
    start.moved = true;
    const row = event.currentTarget.getBoundingClientRect();
    const hit = document.elementFromPoint(event.clientX, row.top + row.height / 2)?.closest('.hand-card.playable');
    setPreview(hit?.dataset.cardId || null);
  }

  function play(card, button) {
    setPreview(null);
    onPlay(card, button);
  }

  return (
    <div className={total === 16 ? 'player-hand discarding' : 'player-hand'} style={{ '--fan-width': width, '--fan-limit': Math.max(1, gaps * 3) + 'deg' }}
      onPointerMove={isMyTurn ? slide : undefined}
      onPointerCancel={() => { touch.current = null; setPreview(null); }}
      onKeyDown={event => { if (event.key === 'Escape') setPreview(null); }}>
      {previewCard && (
        <div className="tap-hint">
          <button type="button" onClick={() => setPreview(null)}
            onPointerUp={event => {
              // A fast swipe can suppress the next synthetic click.
              if (event.pointerType === 'touch' && document.elementFromPoint(event.clientX, event.clientY) === event.currentTarget) {
                setPreview(null);
              }
            }}>Cancel</button>
          <button type="button" className="confirm-play"
            aria-label={'Play ' + previewCard.rank + ' of ' + SUIT_NAMES[previewCard.suit]}
            onClick={() => play(previewCard, selected.current)}>
            Play <CardLabel card={previewCard} />
          </button>
        </div>
      )}
      {hand.map((card, i) => {
        const position = gaps ? 2 * i / gaps - 1 : 0;
        const isLegal = legalIds.includes(card.id);
        const playable = isMyTurn && isLegal;
        const isFromKitty = kittyIds.includes(card.id);
        const isDiscarding = kittyMode && kittyDiscards.includes(card.id);

        const handleClick = event => {
          if (kittyMode) return onToggleDiscard(card.id);
          const tap = touch.current;
          touch.current = null;
          if (tap && (event.detail || event.nativeEvent.pointerType) && (tap.moved || !tap.confirm)) return;
          play(card, event.currentTarget);
        };

        return (
          <button type="button"
            aria-label={dealing ? 'Face down' : card.rank + ' of ' + SUIT_NAMES[card.suit] + (isFromKitty ? ', from kitty' : '')}
            ref={previewCard === card ? selected : null}
            data-card-id={card.id}
            aria-pressed={kittyMode ? isDiscarding : playable ? previewCard === card : undefined}
            onPointerDown={event => {
              if (!event.isPrimary) return;
              touch.current = null;
              if (!playable || event.pointerType === 'mouse') return;
              touch.current = { pointerId: event.pointerId, x: event.clientX, confirm: preview === card.id };
              setPreview(card.id);
            }}
            disabled={kittyMode ? kittyDiscards.length === 4 && !isDiscarding : !playable}
            key={card.id}
            className={`hand-card
              ${playable ? 'playable' : ''}
              ${previewCard === card ? 'preview' : ''}
              ${isMyTurn && !isLegal ? 'disabled' : ''}
              ${isDiscarding ? 'kitty-selected' : ''}
              ${isFromKitty ? 'kitty-fresh' : ''}`}
            style={{
              zIndex: i,
              '--fan-position': position,
              '--flip-delay': i * 10 + 'ms',
              '--discard-lift': isDiscarding || previewCard === card ? '-28px' : '0px',
            }}
            onClick={handleClick}
          >
            <div className={revealing ? 'hand-card-flip' : 'hand-card-sides'}>
              {(dealing || revealing) && <CardBack pattern={pattern} />}
              {!dealing && <CardFace rank={card.rank} suit={card.suit} />}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function DealingAnimation({ dealerPosition, pattern, remoteState, animationSpeed }) {
  const deck = React.useRef(null);
  // Both timestamps come from the server. Freeze the offset across seat updates.
  const [started] = useState(() => performance.now() - (remoteState ? remoteState.serverTime - remoteState.turnStart : 0));
  const [sizeVersion, refreshLayout] = React.useReducer(version => version + 1, 0);
  React.useLayoutEffect(() => {
    const source = deck.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (animationSpeed === 'reduced' || reduced.matches || !source.animate) return;
    const stage = source.closest('.stage');
    const origin = source.getBoundingClientRect();
    const deckAngle = parseFloat(getComputedStyle(source).rotate);
    const order = ['south', 'west', 'north', 'east'];
    const duration = window.TrumpsGameEngine.DELAYS.deal * (animationSpeed === 'fast' ? .8 : 1);
    const elapsed = performance.now() - started;
    const flights = [];

    // Measure the actual slots once. Side hands have their own rotated, scaled axes.
    const cards = order.flatMap((position, index) => {
      const south = position === 'south';
      const hand = stage.querySelector(south ? '.player-hand' : '.opp-hand.' + position);
      const style = getComputedStyle(hand);
      const scale = parseFloat(style.scale) || 1;
      const axes = new DOMMatrix(style.transform === 'none' ? undefined : style.transform).scale(scale);
      const inverse = axes.inverse();
      const rotation = Math.atan2(axes.b, axes.a) * 180 / Math.PI;
      const first = (index - order.indexOf(dealerPosition) + 3) % 4;
      return Array.from(hand.children, (card, i) => {
        const rect = card.getBoundingClientRect();
        const dx = origin.left + origin.width / 2 - rect.left - rect.width / 2;
        const dy = origin.top + origin.height / 2 - rect.top - rect.height / 2;
        const target = south ? new DOMMatrix(getComputedStyle(card).transform) : new DOMMatrix();
        return { card, first, i, rotation, target, scale: source.offsetWidth / (card.offsetWidth * scale),
          x: inverse.a * dx + inverse.c * dy, y: inverse.b * dx + inverse.d * dy };
      });
    });
    const flightMs = (duration - 120) / cards.length;
    for (const { card, first, i, rotation, target, scale, x, y } of cards) {
      // Each lap deals one card per seat, starting to the dealer's left.
      const delay = 60 + (i * order.length + first) * flightMs - elapsed;
      if (delay <= -flightMs) continue;
      // Rotate around the flying card's center, not the center of the whole fan.
      const end = Math.atan2(target.b, target.a) * 180 / Math.PI;
      const start = deckAngle - rotation;
      const frame = (dx, dy, angle, size) =>
        `translate(${target.e + dx}px, ${target.f + dy}px) rotate(${angle}deg) scale(${size})`;
      flights.push(card.animate([
        { transform: frame(x, y, start, scale), opacity: 0 },
        { opacity: 1, offset: .12 },
        { transform: frame(x * .5, y * .5 - 8, (start + end) / 2, (scale + 1) / 2), offset: .5 },
        { transform: frame(0, 0, end, 1), opacity: 1 }
      ], { delay, duration: flightMs, easing: 'cubic-bezier(.3,0,.55,1)', fill: 'backwards' }));
    }
    const finish = () => flights.forEach(flight => flight.cancel());
    window.addEventListener('resize', refreshLayout);
    reduced.addEventListener('change', refreshLayout);
    return () => {
      window.removeEventListener('resize', refreshLayout);
      reduced.removeEventListener('change', refreshLayout);
      finish();
    };
  }, [dealerPosition, started, sizeVersion, animationSpeed]);

  return <div ref={deck} aria-hidden="true" className={'dealing-animation from-' + dealerPosition}>
    <CardBack pattern={pattern} />
  </div>;
}

function TrickZone({ plays, collecting, winner, viewPos, source, animationSpeed }) {
  const zone = React.useRef(null);
  const previousCount = React.useRef(plays.length);
  const wasCollecting = React.useRef(collecting);
  React.useLayoutEffect(() => {
    const added = plays.length > previousCount.current;
    const startsCollecting = collecting && !wasCollecting.current;
    previousCount.current = plays.length;
    wasCollecting.current = collecting;
    const area = zone.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (animationSpeed === 'reduced' || reduced.matches) {
      area.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
      return;
    }
    if ((!added && !startsCollecting) || !area.animate) return;
    const speed = animationSpeed === 'fast' ? .65 : 1;

    const stage = area.closest('.stage');
    const position = viewPos(collecting ? winner : plays.at(-1).seat);
    const south = position === 'south';
    const hand = stage.querySelector(south ? '.player-hand' : '.opp-hand.' + position);
    const center = rect => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    const handBox = hand.getBoundingClientRect();
    const seat = stage.querySelector('.seat-' + position);
    // Compact tables can hide both the opponent hand and the north label.
    const target = handBox.width ? center(handBox) : seat?.offsetWidth
      ? center(seat.getBoundingClientRect())
      : { x: center(area.getBoundingClientRect()).x, y: stage.getBoundingClientRect().top };
    const move = (x, y) => x + 'px ' + y + 'px';

    if (!collecting) {
      const card = area.lastElementChild;
      const end = center(card.getBoundingClientRect());
      const picked = south && source.current?.id === plays.at(-1).card.id ? source.current : null;
      source.current = null;
      const start = picked ? center(picked.rect) : target;
      const dx = start.x - end.x;
      const dy = start.y - end.y;
      const angle = parseFloat(getComputedStyle(card).rotate);
      const startAngle = picked ? parseFloat(picked.angle) : angle + Math.sign(dx || 1) * 7;
      const startScale = picked ? picked.width / card.offsetWidth : .65;
      card.animate([
        { translate: move(dx, dy), rotate: (Number.isFinite(startAngle) ? startAngle : angle) + 'deg',
          scale: startScale, opacity: picked ? 1 : .6 },
        { translate: move(dx * .5, dy * .5 - 9), offset: .5 },
        { translate: '0px 0px', rotate: angle + 'deg', scale: 1, opacity: 1 }
      ], { duration: 330 * speed, easing: 'cubic-bezier(.25,.37,.32,1)' });
    } else {
      // Square the trick first, then carry it as one packet toward the winner.
      const pile = center(area.getBoundingClientRect());
      const { collectStart, collectComplete } = window.TrumpsGameEngine.DELAYS;
      const duration = (collectComplete - collectStart - 30) * speed;
      const cards = Array.from(area.children, card => ({
        card, from: center(card.getBoundingClientRect()), angle: getComputedStyle(card).rotate,
      }));
      cards.forEach(({ card, from, angle }, i) => {
        const x = pile.x - from.x + (i - 1.5) * 2;
        const y = pile.y - from.y + (i - 1.5) * 2;
        const stack = { translate: move(x, y), rotate: (i - 1.5) * 3 + 'deg' };
        card.animate([
          { translate: '0px 0px', rotate: angle, easing: 'ease-in-out' },
          { ...stack, offset: .47, scale: 1, easing: 'cubic-bezier(.35,0,.55,1)' },
          { opacity: 1, offset: .76 },
          { translate: move(x + target.x - pile.x, y + target.y - pile.y),
            rotate: (i - 1.5) * 3 + (position === 'west' ? -9 : 9) + 'deg', scale: .7, opacity: 0 }
        ], { duration, fill: 'forwards' });
      });
    }
  }, [plays.length, collecting, animationSpeed]);

  return (
    <div ref={zone} className="trick-zone" aria-hidden="true">
      {plays.map(({ seat, card }) => (
        <div key={card.id} className={`trick-card ${viewPos(seat)} ${seat === winner ? 'winner' : ''} ${collecting ? 'collecting' : ''}`}>
          <CardFace rank={card.rank} suit={card.suit} />
        </div>
      ))}
    </div>
  );
}

function GameTable({ state, tweaks, tools }) {
  const [animationSpeed, setAnimationSpeed] = useState(() => {
    const saved = localStorage.getItem('trumps_animation_speed');
    return saved === 'fast' || saved === 'reduced' ? saved : 'standard';
  });
  const playSource = React.useRef(null);
  const {
    multiplayer, mySeat, isRemoteClient, phase, hands, kitty, kittyDiscards, contract, bids,
    bidTurn, trickPlays, collecting, collectingSeat, turn, toast, dealer,
    currentHigh, hand, isMyTurn, legalIds, showHands, kittyRevealed, seatName, viewSeats, viewPos,
    onPlayMine, onMyBid, onChooseTrump, toggleDiscard, confirmKittyDiscard,
  } = state;

  const finished = phase === 'roundEnd' || phase === 'matchEnd';
  const renderSeat = position => {
    const seat = viewSeats[position];
    const avatar = isRemoteClient ? multiplayer.room.seats[seat]?.avatar || seatName(seat) :
      seat === mySeat ? preferredAvatar() : seatName(seat);
    return <Seat key={seat} state={state} pos={position} seat={seat} avatar={avatar} />;
  };

  return (
    <div className={isRemoteClient ? "app remote-table" : "app"}>
      <TableMenu tools={tools} state={state} animationSpeed={animationSpeed} setAnimationSpeed={setAnimationSpeed} />
      {isRemoteClient && <div className="room-controls">
        {multiplayer.error && <span role="alert">{multiplayer.error}</span>}
        {Object.entries(multiplayer.room.seats).map(([seat, player]) => player?.awaitingReturn && (
          <span key={seat} role="status">
            {player.name} · Disconnected. Bot after 30s.
            {multiplayer.isHost && (
              <button onClick={() => multiplayer.useBot(seat)}>Continue with bot</button>
            )}
          </span>
        ))}
      </div>}
      <div className="stage" data-phase={phase} data-animation-speed={animationSpeed}>
        {showHands && (
          <>
            {viewSeats.west !== mySeat && <OppHand pos="west" count={hands[viewSeats.west].length} pattern={tweaks.cardBack} />}
            {viewSeats.north !== mySeat && <OppHand pos="north" count={hands[viewSeats.north].length} pattern={tweaks.cardBack} />}
            {viewSeats.east !== mySeat && <OppHand pos="east" count={hands[viewSeats.east].length} pattern={tweaks.cardBack} />}
          </>
        )}

        {['west', 'north', 'east'].map(renderSeat)}

        {phase === 'dealing' && <DealingAnimation remoteState={multiplayer.gameState} dealerPosition={viewPos(dealer)} pattern={tweaks.cardBack} animationSpeed={animationSpeed} />}

        <div className="sr-only" role="status">
          {phase === 'play' && trickPlays.map(({seat, card}) => seatName(seat) + ' played ' + card.rank + ' of ' + SUIT_NAMES[card.suit]).join('. ')}
          {toast}
        </div>
        <TrickZone plays={trickPlays} collecting={collecting} winner={collectingSeat}
          viewPos={viewPos} source={playSource} animationSpeed={animationSpeed} />

        {showHands && (
          <div className="player-hand-zone">
            <PlayerHand
              phase={phase} pattern={tweaks.cardBack} hand={hand}
              legalIds={legalIds}
              isMyTurn={isMyTurn}
              onPlay={(card, button) => {
                playSource.current = {
                  id: card.id, rect: button.getBoundingClientRect(), width: button.offsetWidth,
                  angle: getComputedStyle(button).getPropertyValue('--fan-angle'),
                };
                onPlayMine(card);
              }}
              kittyMode={phase === 'kitty' && contract?.declarer === mySeat}
              kittyDiscards={kittyDiscards}
              onToggleDiscard={toggleDiscard}
              kittyIds={kittyRevealed && contract?.declarer === mySeat ? kitty.map(c => c.id) : []}
            />
          </div>
        )}

        {/* Kitty exchange panel for human declarer */}
        {phase === 'kitty' && contract?.declarer === mySeat && (
          <KittyPanel
            selected={kittyDiscards.map(id => hand.find(card => card.id === id)).filter(Boolean)}
            onUndo={toggleDiscard}
            onConfirm={confirmKittyDiscard}
          />
        )}

        {/* Bidding panel for human */}
        {phase === 'bidding' && bidTurn && (
          <BiddingPanel
            bidder={bidTurn} viewPos={viewPos} myTurn={bidTurn === mySeat}
            currentHigh={currentHigh}
            ownTeamLeads={TEAM[currentHigh?.seat] === TEAM[mySeat]}
            onBid={onMyBid}
            seatName={seatName}
          />
        )}

        {phase === 'chooseTrump' && contract?.declarer === mySeat && (
          <TrumpPicker
            mode={contract.mode}
            level={contract.level}
            kittyVisible={kittyRevealed}
            onChoose={onChooseTrump}
          />
        )}

        <div className="player-row">
          {renderSeat('south')}
          {!finished && phase !== 'bidding' && (
            <ActionBar
              phase={phase}
              turn={turn}
              dealer={dealer}
              mySeat={mySeat}
              isMyTurn={isMyTurn}
              leadSuit={trickPlays[0]?.card.suit}
              hand={hand}
              collectingSeat={collectingSeat}
              contract={contract}
              seatName={seatName}
            />
          )}
        </div>

        {finished && <HandResult state={state} />}

        {/* Contract reveal */}
        {phase === 'reveal' && contract && (
          <div className="trump-reveal" role="status">
            {bids.at(-1)?.pass && <small>{seatName(bids.at(-1).seat)} passed</small>}
            <span>{contract.declarer === mySeat ? 'You' : seatName(contract.declarer)} bid {contract.level} {contract.mode === 'low' ? 'Low' : 'High'}</span>
            <strong>
              <b data-suit={contract.suit} className={['♥', '♦'].includes(contract.suit) ? 'red' : ''} aria-hidden="true">{contract.suit}</b>
              {SUIT_NAMES[contract.suit]} are trump
            </strong>
            <span>{contract.team === TEAM[mySeat] ? 'Your' : 'Their'} team needs {contract.level + 5} tricks</span>
          </div>
        )}

        {toast && phase !== 'dealing' && <div className="toast">{toast}</div>}
      </div>

    </div>
  );
}

Object.assign(window, { CardFace, GameTable });
}
