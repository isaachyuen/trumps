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

function TopBar({ tools, round, phase, matchHands, handsWon, multiplayer, playMode, mySeat }) {
  const phaseLabel = phase === 'dealing' ? 'Dealing' : phase === 'bidding' ? 'Bidding' : phase === 'chooseTrump' ? 'Trump' : phase === 'reveal' ? 'Contract' : phase === 'kitty' ? 'Discard' : phase === 'play' ? 'In play' : phase === 'matchEnd' ? 'Match end' : 'Round end';
  const myTeam = TEAM[mySeat || 'S'];
  const oppTeam = opponentTeam(myTeam);
  return (
    <div className="topbar">
      <div className="brand">
        <Crest />
        <span>Trumps</span>
        <small>4 players</small>
      </div>
      <div className="topbar-meta">
        {playMode === 'host' ? (
          <OnlineRoomControl multiplayer={multiplayer} />
        ) : (
          <span className="local-room"><span className="pip offline" />Local bots</span>
        )}
        <span>Hand {round} • {phaseLabel}</span>
        <span>Best of {matchHands}: {handsWon[myTeam]}-{handsWon[oppTeam]}</span>
      </div>
      {tools}
    </div>
  );
}

function OnlineRoomControl({ multiplayer }) {
  const [roomCode, setRoomCode] = useState('');
  const room = multiplayer.room;
  const statusLabel = room ? `Room ${room.code}` : multiplayer.status === 'connected' ? 'Online' : 'Local';
  const seatLabel = multiplayer.seat ? `Seat ${multiplayer.seat}` : '';

  return (
    <div className="online-room">
      <span className={`pip ${multiplayer.status === 'offline' ? 'offline' : ''}`} />
      <span className="online-status">
        <b>{statusLabel}</b>
        {seatLabel && <em>{seatLabel}</em>}
      </span>
      {!room && (
        <>
          <button className="online-btn" type="button" onClick={multiplayer.createRoom}>Host</button>
          <input
            value={roomCode}
            onChange={e => setRoomCode(e.target.value.toUpperCase())}
            onKeyDown={e => { if (e.key === 'Enter') multiplayer.joinRoom(roomCode); }}
            placeholder="Code"
            aria-label="Room code"
          />
          <button className="online-btn" type="button" onClick={() => multiplayer.joinRoom(roomCode)}>Join</button>
        </>
      )}
      {multiplayer.error && <span className="online-error">{multiplayer.error}</span>}
    </div>
  );
}

function CenterBadge({ phase, trump, contract, currentHigh }) {
  if (phase === 'dealing') {
    return (
      <div className="center-disc bidding">
        <div className="label">Dealer</div>
        <div className="cd-text">Dealing</div>
      </div>
    );
  }
  if (phase === 'bidding') {
    if (!currentHigh) {
      return (
        <div className="center-disc bidding">
          <div className="label">Auction</div>
          <div className="cd-text">Open</div>
        </div>
      );
    }
    return (
      <div className="center-disc bidding">
        <div className="label">High bid</div>
        <div className="cd-bid">
          <span className="cd-level">{currentHigh.level}</span>
          <span className="cd-mode">{currentHigh.mode === 'low' ? 'Low' : 'High'}</span>
        </div>
      </div>
    );
  }
  return null;
}

function Seat({ pos, name, active, dealer, tricks, lastBid, showBid }) {
  return (
    <div className={['seat', 'seat-' + pos, active ? 'active' : ''].join(' ')}>
      <div className="player-name">
        <span>{name}</span>
        {dealer && <small title="Dealer">D</small>}
        {showBid ? lastBid && <span>{lastBid.pass ? 'Pass' : lastBid.level + (lastBid.mode === 'low' ? 'L' : 'H')}</span>
          : <span title="Tricks won">{tricks}</span>}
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

function PlayerHand({ hand, legalIds, isMyTurn, onPlay, kittyMode, kittyDiscards = [], onToggleDiscard, kittyIds = [] }) {
  const [preview, setPreview] = useState(null);
  const total = hand.length;
  const spread = Math.max(0, total - 1) * 42;
  const width = 'min(calc(100vw - 44px), calc(var(--card-w) + ' + spread + 'px))';
  const tilt = Math.min(10, (total - 1) * 1.1);
  const depth = Math.min(16, spread * Math.tan(tilt * Math.PI / 180) / 4);

  return (
    <div className="player-hand" style={{ width }}>
      {isMyTurn && hand.some(card => card.id === preview) &&
        <div className="tap-hint" role="status">Tap again to play</div>}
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
        const transform = `translateX(var(--fan-x)) translateY(calc(var(--fan-y) + var(--discard-lift))) rotate(var(--fan-angle))`;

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
            aria-label={card.rank + ' of ' + SUIT_NAMES[card.suit] + (isFromKitty ? ', from kitty' : '')}
            aria-pressed={kittyMode ? isDiscarding : undefined}
            disabled={!kittyMode && !playable}
            key={card.id}
            className={`hand-card
              ${playable ? 'playable' : ''}
              ${isMyTurn && !isLegal ? 'disabled' : ''}
              ${kittyMode ? 'kitty-pickable' : ''}
              ${isDiscarding ? 'kitty-selected' : ''}
              ${isFromKitty ? 'kitty-fresh' : ''}`}
            style={{
              left: 0,
              zIndex: i,
              '--fan-x': `calc((${width} - var(--card-w)) * ${fraction})`,
              '--fan-y': `calc(${lift}px * var(--fan-depth, 1))`,
              '--fan-angle': `${angle}deg`,
              '--discard-lift': (isDiscarding || (playable && preview === card.id)) ? '-28px' : '0px',
              ['--rest-transform']: transform,
            }}
            onClick={handleClick}
          >
            <CardFace rank={card.rank} suit={card.suit} />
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

function DealingAnimation({ dealer, pattern, perspectiveSeat = 'S' }) {
  const deckSource = {
    south: { x: '0px', y: '34vh' },
    west: { x: '-37vw', y: '0px' },
    north: { x: '0px', y: '-34vh' },
    east: { x: '37vw', y: '0px' },
  };
  const clockwisePositions = ['south', 'west', 'north', 'east'];
  const seatsByPosition = seatsFromPerspective(perspectiveSeat);
  const interval = (window.TrumpsGameEngine.DELAYS.deal - 600) / 47;
  const dealerPosition = pos(dealer, perspectiveSeat);
  const dealPositions = [];
  let positionIndex = (clockwisePositions.indexOf(dealerPosition) + 1) % 4;
  for (let i = 0; i < 48; i++) {
    dealPositions.push(clockwisePositions[positionIndex]);
    positionIndex = (positionIndex + 1) % clockwisePositions.length;
  }
  const previewHands = Object.fromEntries(clockwisePositions.map(position => [position, []]));
  dealPositions.forEach((position, dealIndex) => {
    previewHands[position].push(dealIndex);
  });
  const source = deckSource[dealerPosition];
  return (
    <div className="dealing-animation" aria-hidden="true">
      <div className="deal-stack" style={{ '--sx': source.x, '--sy': source.y }}>
        <CardBack pattern={pattern} />
      </div>
      {dealPositions.map((position, i) => (
        <div
          key={i}
          className={`deal-card to-${position}`}
          data-seat={seatsByPosition[position]}
          style={{ '--sx': source.x, '--sy': source.y, animationDelay: `${i * interval}ms` }}
        >
          <CardBack pattern={pattern} />
        </div>
      ))}
      {clockwisePositions.map(position => (
        <div key={position} className={`deal-preview-hand ${position}`}>
          {previewHands[position].map((dealIndex, cardIndex) => {
            const center = (previewHands[position].length - 1) / 2;
            const spread = cardIndex - center;
            return (
              <div
                key={dealIndex}
                className="deal-preview-card"
                style={{
                  '--deal-delay': `${dealIndex * interval + 280}ms`,
                  '--deal-x': `${spread * 11}px`,
                  '--deal-y': `${Math.abs(spread) * 0.7}px`,
                  '--deal-rot': `${spread * 2.2}deg`,
                  zIndex: cardIndex,
                }}
              >
                <CardBack pattern={pattern} />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function GameTable({ state, tweaks, tools }) {
  const {
    multiplayer, playMode, mySeat, isRemoteClient, phase, hands, kitty, kittyDiscards, trump, contract, bids,
    bidTurn, trickPlays, collecting, collectingSeat, turn, tricksWon, teamScore, handsWon, matchHands,
    round, toast, dealer, currentHigh, hand, isMyTurn, legalIds, teamA_tricks,
    teamB_tricks, showHands, activeSeat, firstBidderPreview, seatName, viewSeats, viewPos,
    startMatch, handleMatchHandsChange, onPlayMine, onMyBid, onChooseTrump, toggleDiscard, confirmKittyDiscard,
  } = state;

  return (
    <div className={isRemoteClient ? "app remote-table" : "app"}>
      <TopBar tools={tools} round={round} phase={phase} matchHands={matchHands} handsWon={handsWon} multiplayer={multiplayer} playMode={playMode} mySeat={mySeat} />
      {isRemoteClient && <div className="room-controls">
        {Object.entries(multiplayer.room.seats).map(([seat, player]) => player && !player.connected && (
          <span key={seat} role="status">
            {player.name} · {player.awaitingReturn ? 'Disconnected. Bot after 30s.' : 'Bot playing'}
            {player.awaitingReturn && multiplayer.isHost && (
              <button onClick={() => multiplayer.useBot(seat)}>Continue with bot</button>
            )}
          </span>
        ))}
        <SeatCode session={multiplayer} />
        <a href="/">Leave table</a>
      </div>}
      <div className="stage">
        <div className="felt"><div className="felt-disc" /></div>

        <Hud trump={trump} round={round} turn={turn} contract={contract} phase={phase} seatName={seatName} />
        <ScoreCard
          teamA_tricks={teamA_tricks}
          teamB_tricks={teamB_tricks}
          teamScore={teamScore}
          handsWon={handsWon}
          matchHands={matchHands}
          onMatchHandsChange={isRemoteClient ? null : handleMatchHandsChange}
          dealer={dealer}
          contract={contract}
          mySeat={mySeat}
          seatName={seatName}
        />

        {showHands && (
          <>
            {viewSeats.west !== mySeat && <OppHand pos="west" count={hands[viewSeats.west].length} pattern={tweaks.cardBack} />}
            {viewSeats.north !== mySeat && <OppHand pos="north" count={hands[viewSeats.north].length} pattern={tweaks.cardBack} />}
            {viewSeats.east !== mySeat && <OppHand pos="east" count={hands[viewSeats.east].length} pattern={tweaks.cardBack} />}
          </>
        )}

        {Object.entries(viewSeats).map(([position, seat]) => (
          <Seat key={seat} pos={position} name={seat === mySeat ? 'You' : seatName(seat)}
            active={activeSeat === seat} dealer={dealer === seat} tricks={tricksWon[seat]}
            lastBid={lastBidFor(bids, seat)} showBid={phase === 'bidding'} />
        ))}

        <div className="table-center">
          <CenterBadge phase={phase} trump={trump} contract={contract} currentHigh={currentHigh} />
        </div>

        {phase === 'dealing' && <DealingAnimation dealer={dealer} pattern={tweaks.cardBack} perspectiveSeat={mySeat} />}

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
              hand={hand}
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
          phase === 'bidding' ||
          phase === 'reveal' ||
          (phase === 'chooseTrump' && firstBidderPreview && contract?.declarer === mySeat) ||
          (phase === 'kitty' && contract?.declarer !== mySeat)
        ) && (
          <KittyStack
            cards={kitty}
            faceUp={phase === 'chooseTrump' && firstBidderPreview && contract?.declarer === mySeat}
            pattern={tweaks.cardBack}
            label={
              phase === 'bidding' ? 'Kitty' :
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
        {phase === 'bidding' && (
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

        {phase !== 'bidding' && (
          <ActionBar
            phase={phase}
            turn={turn}
            bidTurn={bidTurn}
            mySeat={mySeat}
            isMyTurn={isMyTurn}
            collecting={collecting}
            contract={contract}
            firstBidderPreview={firstBidderPreview}
            seatName={seatName}
            onNewMatch={!isRemoteClient || multiplayer.isHost ? () => startMatch(matchHands) : null}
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

        {toast && <div className="toast">{toast}</div>}
      </div>

    </div>
  );
}

Object.assign(window, { CardFace, GameTable });
}
