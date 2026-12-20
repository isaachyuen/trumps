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
      <h2>{won ? 'You won' : 'They won'} the {final ? 'match' : 'hand'}</h2>
      <p>{declaring ? 'Your team' : 'Their team'} took {tricks} tricks · {needed} needed</p>
      {!final ? <small>Dealing next hand…</small> : !isRemoteClient || multiplayer.isHost ? (
        <button className="btn btn-primary" onClick={() => startMatch(matchHands)}>Play again</button>
      ) : <small>Waiting for the host to start a rematch</small>}
    </section>
  );
}

function TopBar({ state, tools }) {
  const menu = React.useRef(null);
  const { round, matchHands, handsWon, teamScore, multiplayer, isRemoteClient,
    contract, mySeat, seatName, teamA_tricks, teamB_tricks, phase } = state;
  const us = TEAM[mySeat];
  const them = opponentTeam(us);
  const tricks = { A: teamA_tricks, B: teamB_tricks };
  return (
    <header className="topbar">
      <div className="brand"><Crest /><span>Trumps</span></div>
      <div className="table-progress">
        {phase === 'play' ? (
          <>
            <strong>{contract.suit} {contract.mode === 'low' ? 'Low' : 'High'}</strong>
            <span>{contract.team === us ? 'Us' : 'Them'} {tricks[contract.team]} / {contract.level + 5} tricks</span>
          </>
        ) : (
          <><span>Hand {round}</span><span>Us {handsWon[us]} – {handsWon[them]} Them</span></>
        )}
      </div>
      <div className="table-tools">
        <button className="open-menu" aria-haspopup="dialog" onClick={() => menu.current.showModal()}>Table ☰</button>
        <dialog ref={menu} className="table-menu" aria-labelledby="table-title">
          <form method="dialog"><button>Close</button></form>
          <h2 id="table-title">{isRemoteClient ? 'Room ' + multiplayer.room.code : 'Solo game'}</h2>
          <p>Hand {round} · Best of {matchHands}</p>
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
          {tools}
          {isRemoteClient && <SeatCode session={multiplayer} />}
          <a href="/" onClick={event => {
            if (!isRemoteClient && phase !== 'matchEnd' && !window.confirm('End this solo game?')) event.preventDefault();
          }}>{isRemoteClient ? 'Leave table' : 'Return home'}</a>
        </dialog>
      </div>
    </header>
  );
}

function Seat({ pos, name, active, dealer }) {
  return (
    <div className={['seat', 'seat-' + pos, active ? 'active' : ''].join(' ')}>
      <div className="player-name">
        <span>{name}</span>
        {dealer && <small title="Dealer">D</small>}
      </div>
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
  const dealing = phase === 'dealing';
  const previewCard = isMyTurn && hand.find(card => card.id === preview);
  const total = hand.length;
  const spread = Math.max(0, total - 1) * 42;
  const width = 'min(calc(100vw - 44px), calc(var(--card-w) + ' + spread + 'px))';
  const tilt = Math.min(10, (total - 1) * 1.1);
  const depth = Math.min(16, spread * Math.tan(tilt * Math.PI / 180) / 4);

  return (
    <div className="player-hand" style={{ width }}>
      {previewCard && <div className="tap-hint" role="status">Tap again to play {previewCard.rank}{previewCard.suit}</div>}
      {hand.map((card, i) => {
        const center = (total - 1) / 2;
        const offset = i - center;
        const fraction = i / Math.max(1, total - 1);
        const fanProgress = center > 0 ? offset / center : 0;
        const edge = Math.abs(fanProgress);
        const angle = fanProgress * tilt;
        const lift = (edge * edge - 1) * depth;
        const isLegal = legalIds.includes(card.id);
        const playable = isMyTurn && isLegal;
        const isFromKitty = kittyMode && kittyIds.includes(card.id);
        const isDiscarding = kittyMode && kittyDiscards.includes(card.id);

        const handleClick = event => {
          if (kittyMode) onToggleDiscard?.(card.id);
          else if (event.nativeEvent.pointerType === 'touch' && preview !== card.id) setPreview(card.id);
          else {
            setPreview(null);
            onPlay(card);
          }
        };

        return (
          <button type="button"
            aria-label={dealing ? 'Face down' : card.rank + ' of ' + SUIT_NAMES[card.suit] + (isFromKitty ? ', from kitty' : '')}
            aria-pressed={kittyMode ? isDiscarding : undefined}
            disabled={!kittyMode && !playable}
            key={card.id}
            className={`hand-card
              ${playable ? 'playable' : ''}
              ${previewCard === card ? 'preview' : ''}
              ${isMyTurn && !isLegal ? 'disabled' : ''}
              ${kittyMode ? 'kitty-pickable' : ''}
              ${isDiscarding ? 'kitty-selected' : ''}
              ${isFromKitty ? 'kitty-fresh' : ''}`}
            style={{
              left: 0,
              zIndex: i,
              '--fan-x': `calc((${width} - var(--card-w)) * ${fraction})`,
              '--fan-y': `calc(${lift}px * var(--fan-depth, 1))`,
              '--flip-delay': i * 16 + 'ms',
              '--fan-angle': `${angle}deg`,
              '--discard-lift': isDiscarding || previewCard === card ? '-28px' : '0px',
            }}
            onClick={handleClick}
          >
            {(dealing || phase === 'bidding') && <CardBack pattern={pattern} />}
            {!dealing && <CardFace rank={card.rank} suit={card.suit} />}
            {isFromKitty && <div className="kitty-fresh-badge">New</div>}
            {isDiscarding && <div className="kitty-discard-mark">✕</div>}
          </button>
        );
      })}
    </div>
  );
}

function KittyStack({ cards, faceUp, pattern, label }) {
  return (
    <div className={`kitty-stack ${faceUp ? 'face-up' : ''}`}>
      <div className="kitty-stack-label">{label}</div>
      <div className="kitty-stack-cards">
        {cards.map((c, i) => (
          <div
            key={c.id}
            className="kitty-stack-card"
            aria-hidden={!faceUp}
            style={{
              transform: `translateX(${(i - 1.5) * 8}px) rotate(${(i - 1.5) * 2}deg)`,
              zIndex: i,
            }}
          >
            {faceUp ? <CardFace rank={c.rank} suit={c.suit} /> : <CardBack pattern={pattern} />}
          </div>
        ))}
      </div>
    </div>
  );
}

function DealingAnimation({ dealerPosition, pattern, remoteState }) {
  const deck = React.useRef(null);
  // Both timestamps come from the server. Freeze the offset across seat updates.
  const [started] = useState(() => performance.now() - (remoteState ? remoteState.serverTime - remoteState.turnStart : 0));
  const [elapsed, setElapsed] = useState(() => performance.now() - started);
  React.useLayoutEffect(() => {
    const source = deck.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches || !source.animate) return;
    const stage = source.closest('.stage');
    const origin = source.getBoundingClientRect();
    const order = ['south', 'west', 'north', 'east'];
    const duration = window.TrumpsGameEngine.DELAYS.deal;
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
        return { card, first, i, rotation, scale: origin.width / (card.offsetWidth * scale),
          x: inverse.a * dx + inverse.c * dy, y: inverse.b * dx + inverse.d * dy };
      });
    });
    for (const { card, first, i, rotation, scale, x, y } of cards) {
      // Deal four circuits of three-card packets with a small stagger inside each packet.
      const packet = Math.floor(i / 3) * 4 + first;
      const delay = 60 + packet * (duration - 640) / 15 + (i % 3) * 18 - elapsed;
      if (delay <= -260) continue;
      const twist = first % 2 ? 9 : -9;
      flights.push(card.animate([
        { translate: x + 'px ' + y + 'px', scale, rotate: -rotation + 'deg', opacity: 0 },
        { opacity: 1, offset: .06 },
        { translate: x * .35 + 'px ' + (y * .35 - 14) + 'px', scale: (scale + 1) / 2, rotate: (-rotation * .35 + twist) + 'deg', offset: .52 },
        { translate: '0px 0px', scale: 1, rotate: '0deg', opacity: 1 }
      ], { delay, duration: 260, easing: 'cubic-bezier(.22,.58,.34,1)', fill: 'backwards' }));
    }
    const finish = () => flights.forEach(flight => flight.cancel());
    const remeasure = () => setElapsed(performance.now() - started);
    window.addEventListener('resize', remeasure);
    reduced.addEventListener('change', finish);
    return () => {
      window.removeEventListener('resize', remeasure);
      reduced.removeEventListener('change', finish);
      finish();
    };
  }, [dealerPosition, started, elapsed]);

  return <div ref={deck} aria-hidden="true" className={'dealing-animation from-' + dealerPosition}>
    <CardBack pattern={pattern} />
  </div>;
}

function GameTable({ state, tweaks, tools }) {
  const {
    multiplayer, mySeat, isRemoteClient, phase, hands, kitty, kittyDiscards, contract, bids,
    bidTurn, trickPlays, collecting, collectingSeat, turn, toast, dealer,
    currentHigh, hand, isMyTurn, legalIds, showHands, activeSeat, firstBidderPreview, seatName, viewSeats, viewPos,
    onPlayMine, onMyBid, onChooseTrump, toggleDiscard, confirmKittyDiscard,
  } = state;

  return (
    <div className={isRemoteClient ? "app remote-table" : "app"}>
      <TopBar tools={tools} state={state} />
      {isRemoteClient && <div className="room-controls">
        {multiplayer.error && <span role="alert">{multiplayer.error}</span>}
        {Object.entries(multiplayer.room.seats).map(([seat, player]) => player && !player.connected && (
          <span key={seat} role="status">
            {player.name} · {player.awaitingReturn ? 'Disconnected. Bot after 30s.' : 'Bot playing'}
            {player.awaitingReturn && multiplayer.isHost && (
              <button onClick={() => multiplayer.useBot(seat)}>Continue with bot</button>
            )}
          </span>
        ))}
      </div>}
      <div className="stage" data-phase={phase}>
        {showHands && (
          <>
            {viewSeats.west !== mySeat && <OppHand pos="west" count={hands[viewSeats.west].length} pattern={tweaks.cardBack} />}
            {viewSeats.north !== mySeat && <OppHand pos="north" count={hands[viewSeats.north].length} pattern={tweaks.cardBack} />}
            {viewSeats.east !== mySeat && <OppHand pos="east" count={hands[viewSeats.east].length} pattern={tweaks.cardBack} />}
          </>
        )}

        {Object.entries(viewSeats).map(([position, seat]) => (
          <Seat key={seat} pos={position} name={seat === mySeat ? 'You' : seatName(seat)}
            active={activeSeat === seat} dealer={dealer === seat} />
        ))}

        {phase === 'dealing' && <DealingAnimation remoteState={multiplayer.gameState} dealerPosition={viewPos(dealer)} pattern={tweaks.cardBack} />}

        <div className="sr-only" role="status">
          {phase === 'play' && trickPlays.map(({seat, card}) => seatName(seat) + ' played ' + card.rank + ' of ' + SUIT_NAMES[card.suit]).join('. ')}
          {toast}
        </div>
        <div className="trick-zone" aria-hidden="true">
          {trickPlays.map(p => (
            <div
              key={p.card.id}
              className={`trick-card ${viewPos(p.seat)} ${p.seat === collectingSeat ? "winner" : ""} ${collecting ? `collecting to-${viewPos(collectingSeat)}` : ''}`}
            >
              <CardFace rank={p.card.rank} suit={p.card.suit} />
            </div>
          ))}
        </div>

        {showHands && (
          <div className="player-hand-zone">
            <PlayerHand
              phase={phase} pattern={tweaks.cardBack} hand={hand}
              legalIds={legalIds}
              isMyTurn={isMyTurn}
              onPlay={onPlayMine}
              kittyMode={phase === 'kitty' && contract?.declarer === mySeat}
              kittyDiscards={kittyDiscards}
              onToggleDiscard={toggleDiscard}
              kittyIds={kitty.map(c => c.id)}
            />
          </div>
        )}

        {/* Kitty display. The first bidder may preview it before choosing trump if they win the auction. */}
        {phase !== 'roundEnd' && phase !== 'dealing' && kitty.length > 0 && (
          phase === 'reveal' ||
          (phase === 'chooseTrump' && firstBidderPreview && contract?.declarer === mySeat) ||
          (phase === 'kitty' && contract?.declarer !== mySeat)
        ) && (
          <KittyStack
            cards={kitty}
            faceUp={phase === 'chooseTrump' && firstBidderPreview && contract?.declarer === mySeat}
            pattern={tweaks.cardBack}
            label={
              phase === 'chooseTrump' ? 'Kitty preview' :
              phase === 'kitty' ? `${seatName(contract.declarer)}'s kitty` :
              'Kitty'
            }
          />
        )}

        {/* Kitty exchange panel for human declarer */}
        {phase === 'kitty' && contract?.declarer === mySeat && (
          <KittyPanel
            kitty={kitty}
            picked={kittyDiscards.length}
            onConfirm={confirmKittyDiscard}
          />
        )}

        {/* Bidding panel for human */}
        {phase === 'bidding' && bidTurn && (
          <BiddingPanel
            bidder={seatName(bidTurn)} myTurn={bidTurn === mySeat}
            currentHigh={currentHigh}
            onBid={onMyBid}
            bids={bids}
            seatName={seatName}
          />
        )}

        {phase === 'chooseTrump' && contract?.declarer === mySeat && (
          <TrumpPicker
            mode={contract.mode}
            level={contract.level}
            onChoose={onChooseTrump}
          />
        )}

        {phase === 'roundEnd' || phase === 'matchEnd' ? <HandResult state={state} /> : phase !== 'bidding' && (
          <ActionBar
            phase={phase}
            turn={turn}
            dealer={dealer}
            mySeat={mySeat}
            isMyTurn={isMyTurn}
            collectingSeat={collectingSeat}
            contract={contract}
            firstBidderPreview={firstBidderPreview}
            seatName={seatName}
          />
        )}

        {/* Contract reveal */}
        {phase === 'reveal' && contract && (
          <div className="trump-reveal">
            <div className="trump-reveal-card">
              <div className="reveal-label">Contract</div>
              <div className={`contract-display ${contract.suit === '♥' || contract.suit === '♦' ? 'red' : ''}`}>
                <span className="contract-level">{contract.level}</span>
                <span className="contract-suit">{contract.suit}</span>
                <span className="contract-mode">{contract.mode === 'low' ? 'L' : 'H'}</span>
              </div>
              <div className="reveal-name">
                {seatName(contract.declarer)} {contract.declarer === mySeat ? 'declare' : 'declares'} •
                {' '}{contract.mode === 'low' ? 'Low' : 'High'} {SUIT_NAMES[contract.suit]} are trumps
              </div>
              <div className="reveal-sub">Need {contract.level + 5} tricks to make</div>
            </div>
          </div>
        )}

        {toast && phase !== 'dealing' && <div className="toast">{toast}</div>}
      </div>

    </div>
  );
}

Object.assign(window, { CardFace, GameTable });
}
