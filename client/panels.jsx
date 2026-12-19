{
// Heads-up display and interaction panels.
const { useState } = React;
const { bidGreaterThan } = window.TrumpsGameEngine;
const SUIT_NAMES = { '\u2660': 'Spades', '\u2665': 'Hearts', '\u2666': 'Diamonds', '\u2663': 'Clubs' };

function Hud({ trump, round, turn, contract, phase, seatName }) {
  const isRed = trump === '♥' || trump === '♦';
  return (
    <div className="hud">
      <div className="hud-row">
        <span className="hud-label">Phase</span>
        <span className="hud-val">{phase === 'dealing' ? 'Dealing' : phase === 'bidding' ? 'Bidding' : phase === 'chooseTrump' ? 'Choose trump' : phase === 'reveal' ? 'Reveal' : phase === 'matchEnd' ? 'Match end' : phase === 'roundEnd' ? 'Hand end' : 'In play'}</span>
      </div>
      <div className="hud-row">
        <span className="hud-label">Trump</span>
        <span className="hud-val">
          {trump ? <><span className={`trump-mini ${isRed?'red':''}`}>{trump}</span>{SUIT_NAMES[trump]}</> : '—'}
        </span>
      </div>
      <div className="hud-row">
        <span className="hud-label">Contract</span>
        <span className="hud-val">
          {contract ? (
            <>
              {contract.level}{contract.suit && <span className={`contract-mini-suit ${contract.suit === '♥' || contract.suit === '♦' ? 'red' : ''}`}>{contract.suit}</span>}{contract.mode === 'low' ? ' Low' : ' High'} by {seatName(contract.declarer)}
            </>
          ) : '—'}
        </span>
      </div>
      <div className="hud-row">
        <span className="hud-label">Hand</span>
        <span className="hud-val">{round}</span>
      </div>
    </div>
  );
}

function ScoreCard({ teamA_tricks, teamB_tricks, teamScore, handsWon, matchHands, onMatchHandsChange, dealer, contract, mySeat, seatName }) {
  const need = contract ? contract.level + 5 : null;
  const matchToWin = Math.ceil(matchHands / 2);
  const myTeam = TEAM[mySeat];
  const oppTeam = opponentTeam(myTeam);
  const tricksByTeam = { A: teamA_tricks, B: teamB_tricks };
  const rows = [
    { kind: 'you', label: 'Us', team: myTeam, tricks: tricksByTeam[myTeam], score: teamScore[myTeam] },
    { kind: 'opp', label: 'Them', team: oppTeam, tricks: tricksByTeam[oppTeam], score: teamScore[oppTeam] },
  ];

  return (
    <div className="score-card">
      <div className="match-row">
        <div>
          <div className="match-label">Match</div>
          <div className="match-score">Hands {handsWon[myTeam]}-{handsWon[oppTeam]} <span>first to {matchToWin}</span></div>
        </div>
        {onMatchHandsChange && <div className="match-options" aria-label="Match length">
          {[3, 5, 7].map(n => (
            <button
              key={n}
              type="button"
              className={matchHands === n ? 'active' : ''}
              onClick={() => onMatchHandsChange(n)}
            >
              {n}
            </button>
          ))}
        </div>}
      </div>
      <div className="dealer-row">
        <span>Dealer</span>
        <b>{seatName(dealer)}</b>
      </div>
      {rows.map(row => (
        <div key={row.kind} className={`team-row ${row.kind === 'you' ? 'you-team' : 'opp-team'}`}>
          <div className="team-name">
            <span className="team-dot" />
            {row.label} ({teamLabel(row.team, seatName)})
            {contract && contract.team === row.team && <span className="declarer-badge">Declarer</span>}
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <div className="team-tricks">
              {Array.from({length: 12}).map((_,i) => {
                const filled = i < row.tricks;
                const targetMark = need && contract.team === row.team && i === need - 1;
                return <div key={i} className={`trick-pip ${row.kind} ${filled ? 'filled' : ''} ${targetMark ? 'target' : ''}`} />;
              })}
            </div>
            <span className="team-score">{row.score}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function ActionBar({ phase, turn, bidTurn, mySeat, isMyTurn, collecting, contract, firstBidderPreview, seatName, onNewMatch }) {
  let text;
  if (phase === 'dealing') {
    text = 'Dealing cards';
  } else if (phase === 'bidding') {
    text = bidTurn === mySeat ? 'Your bid - call or pass' : `Waiting on ${seatName(bidTurn)} to bid...`;
  } else if (phase === 'chooseTrump') {
    if (contract.declarer !== mySeat) return <div className="action-bar">{seatName(contract.declarer)} is choosing trump</div>;
    text = firstBidderPreview ? 'Review the kitty, then choose trump' : 'Choose trump suit';
  } else if (phase === 'reveal') {
    return null;
  } else if (phase === 'kitty') {
    if (contract?.declarer === mySeat) {
      return null;
    } else {
      text = `${seatName(contract?.declarer)} is taking the kitty…`;
    }
  } else if (collecting) {
    text = 'Collecting trick…';
  } else if (isMyTurn) {
    text = 'Your turn — play a card';
  } else if (phase === 'roundEnd') {
    text = 'Round complete';
  } else if (phase === 'matchEnd') {
    text = 'Match complete';
  } else {
    text = `Waiting for ${seatName(turn)}…`;
  }
  return (
    <div className="action-bar" role="status">
      <span className="status-pip" />
      <span style={{ marginRight: 8 }}>{text}</span>
      {phase === 'matchEnd' && onNewMatch && <button className="btn btn-primary" type="button" onClick={onNewMatch}>New match</button>}
    </div>
  );
}

function KittyPanel({ kitty, picked, onConfirm }) {
  const ready = picked === 4;
  return (
    <div className="kitty-panel">
      <div className="kp-header">
        <div className="kp-title" role="status">
          <span className="kp-dot" />
          You took the kitty
        </div>
        <div className="kp-sub">Discard 4 cards to set your final hand</div>
      </div>
      <div className="kp-body">
        <div className="kp-cards">
          {kitty.map(c => (
            <div key={c.id} className="kp-card">
              <CardFace rank={c.rank} suit={c.suit} />
            </div>
          ))}
        </div>
        <div className="kp-counter">
          <span className="kp-counter-label">Selected</span>
          <span className="kp-counter-val" aria-live="polite">
            <b>{picked}</b><span>/4</span>
          </span>
        </div>
        <button
          className={`kp-confirm ${ready ? 'ready' : ''}`}
          disabled={!ready}
          onClick={onConfirm}
        >
          {ready ? 'Confirm hand' : `Pick ${4 - picked} more`}
        </button>
      </div>
    </div>
  );
}

function TrumpPicker({ mode, level, onChoose }) {
  const handSuitOrder = ['♠','♥','♣','♦'];
  return (
    <div className="trump-picker">
      <div className="tp-header">
        <div className="tp-title" role="status">Choose trump</div>
        <div className="tp-sub">{level}{mode === 'low' ? ' Low' : ' High'} won the auction</div>
      </div>
      <div className="tp-suits">
        {handSuitOrder.map(s => {
          const isRed = s === '♥' || s === '♦';
          return (
            <button key={s} type="button" aria-label={SUIT_NAMES[s]} className={isRed ? 'red' : ''} onClick={() => onChoose(s)}>
              <span>{s}</span>
              <b>{SUIT_NAMES[s]}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BiddingPanel({ bidder, myTurn, currentHigh, onBid, bids, seatName }) {
  // Bidding is one round: each player gets one call.
  // (Hand size is 12 after the kitty exchange. Tricks needed = level + 5, so a 7-bid means 12 of 12.)
  const levels = [1,2,3,4,5,6,7];
  const beats = bid => currentHigh ? bidGreaterThan(bid, currentHigh) : window.TrumpsGameEngine.canOpenBid(bid);
  const legal = levels.flatMap(level => ['high', 'low'].map(mode => ({ level, mode }))).filter(beats);
  const [choice, choose] = useState(null);
  const candidate = choice && beats(choice) ? choice : legal[0];
  const selectedMode = candidate?.mode;
  const selectedLevel = candidate?.level;
  const modeAllowed = mode => legal.some(bid => bid.mode === mode);
  const levelAllowed = level => legal.some(bid => bid.level === level);

  return (
    <div className={`bidding-panel ${myTurn ? '' : 'waiting'}`}>
      <div className="bp-header">
        <div className="bp-title" role="status">
          <span className="bp-dot" />
          {myTurn ? "Your turn to bid" : bidder + " is bidding"}
        </div>
        <div className="bp-sub">{candidate && myTurn ? (selectedLevel + 5) + ' of 12 tricks' : ''}</div>
      </div>

      <div className="bid-history">
        {bids.length === 0 ? (
          <div className="bid-history-empty">Opening bid · 3 Low or higher</div>
        ) : bids.map((b, i) => (
          <div key={i} className={`bid-chip ${b.pass ? 'pass' : ''}`}>
            <span className="bc-seat">{seatName(b.seat)}</span>
            <span className="bc-bid">{b.pass ? 'Pass' : `${b.level}${b.mode === 'low' ? 'L' : 'H'}`}</span>
          </div>
        ))}
      </div>

      <div className="bid-picker">
        <div className="bid-levels" aria-label="Bid level">
          {levels.map(level => {
            const allowed = levelAllowed(level);
            return (
              <button
                key={level}
                type="button"
                className={`bid-level ${selectedLevel === level ? 'active' : ''} ${!allowed ? 'blocked' : ''}`}
                aria-pressed={selectedLevel === level}
                disabled={!myTurn || !allowed}
                onClick={() => choose(legal.find(b => b.level === level && b.mode === selectedMode) || legal.find(b => b.level === level))}
              >
                {level}
              </button>
            );
          })}
        </div>

        <div className="bid-mode-toggle" aria-label="Bid mode">
          {['high', 'low'].map(mode => {
            const allowed = modeAllowed(mode);
            return (
              <button
                key={mode}
                type="button"
                className={selectedMode === mode ? 'active' : ''}
                aria-pressed={selectedMode === mode}
                disabled={!myTurn || !allowed}
                onClick={() => choose(legal.find(b => b.mode === mode && b.level === selectedLevel) || legal.find(b => b.mode === mode))}
              >
                {mode === 'low' ? 'Low' : 'High'}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bid-actions">
        <button
          className="bid-submit"
          disabled={!myTurn || !candidate}
          onClick={() => onBid(candidate)}
        >
          {candidate ? 'Bid ' + selectedLevel + (selectedMode === 'low' ? ' Low' : ' High') : 'No higher bid'}
        </button>
        <button
          className="bid-pass"
          disabled={!myTurn}
          onClick={() => onBid({ pass: true })}
        >
          Pass
        </button>
      </div>
    </div>
  );
}


function useTweaks(defaults) {
  const [values, setValues] = React.useState(defaults);
  const setTweak = React.useCallback((key, val) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    window.parent.postMessage({ type: '__edit_mode_set_keys', edits: { [key]: val } }, '*');
  }, []);
  return [values, setTweak];
}

const tweakGroups = [
  ['theme', 'Theme', ['light', 'dark', 'sepia']],
  ['felt', 'Felt color', ['green', 'blue', 'burgundy', 'charcoal']],
  ['density', 'Density', ['compact', 'comfortable', 'roomy']],
  ['cardBack', 'Card back', ['diamonds', 'weave', 'lines', 'solid']],
];

function Tweaks({ tweaks, setTweaks }) {
  const [open, setOpen] = React.useState(false);
  const dragRef = React.useRef(null);
  const offsetRef = React.useRef({ x: 16, y: 16 });
  const PAD = 16;

  const clampToViewport = React.useCallback(() => {
    const panel = dragRef.current;
    if (!panel) return;
    const w = panel.offsetWidth, h = panel.offsetHeight;
    const maxRight = Math.max(PAD, window.innerWidth - w - PAD);
    const maxBottom = Math.max(PAD, window.innerHeight - h - PAD);
    offsetRef.current = {
      x: Math.min(maxRight, Math.max(PAD, offsetRef.current.x)),
      y: Math.min(maxBottom, Math.max(PAD, offsetRef.current.y)),
    };
    panel.style.right = offsetRef.current.x + 'px';
    panel.style.bottom = offsetRef.current.y + 'px';
  }, []);

  React.useEffect(() => {
    if (!open) return;
    clampToViewport();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', clampToViewport);
      return () => window.removeEventListener('resize', clampToViewport);
    }
    const ro = new ResizeObserver(clampToViewport);
    ro.observe(document.documentElement);
    return () => ro.disconnect();
  }, [open, clampToViewport]);

  React.useEffect(() => {
    const onMsg = (e) => {
      const t = e?.data?.type;
      if (t === '__activate_edit_mode') setOpen(true);
      else if (t === '__deactivate_edit_mode') setOpen(false);
    };
    window.addEventListener('message', onMsg);
    window.parent.postMessage({ type: '__edit_mode_available' }, '*');
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const dismiss = () => {
    setOpen(false);
    window.parent.postMessage({ type: '__edit_mode_dismissed' }, '*');
  };

  const onDragStart = (e) => {
    const panel = dragRef.current;
    if (!panel) return;
    const r = panel.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    const startRight = window.innerWidth - r.right;
    const startBottom = window.innerHeight - r.bottom;
    const move = (ev) => {
      offsetRef.current = {
        x: startRight - (ev.clientX - sx),
        y: startBottom - (ev.clientY - sy),
      };
      clampToViewport();
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  if (!open) return null;
  return (
    <div ref={dragRef} className="twk-panel"
         style={{ right: offsetRef.current.x, bottom: offsetRef.current.y }}>
      <div className="twk-hd" onMouseDown={onDragStart}>
        <b>Tweaks</b>
        <button className="twk-x" aria-label="Close tweaks"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={dismiss}>✕</button>
      </div>
      <div className="twk-body">
        {tweakGroups.map(([key, label, options]) => (
          <TweakRadio key={key} label={label} value={tweaks[key]} options={options}
            onChange={value => setTweaks(key, value)} />
        ))}
      </div>
    </div>
  );
}

function TweakRadio({ label, value, options, onChange }) {
  const trackRef = React.useRef(null);
  const [dragging, setDragging] = React.useState(false);
  const idx = Math.max(0, options.indexOf(value));
  const n = options.length;

  // The active value is read by pointer-move handlers attached for the lifetime
  // of a drag — ref it so a stale closure doesn't fire onChange for every move.
  const valueRef = React.useRef(value);
  valueRef.current = value;

  const segAt = (clientX) => {
    const r = trackRef.current.getBoundingClientRect();
    const inner = r.width - 4;
    const i = Math.floor(((clientX - r.left - 2) / inner) * n);
    return options[Math.max(0, Math.min(n - 1, i))];
  };

  const onPointerDown = (e) => {
    setDragging(true);
    const v0 = segAt(e.clientX);
    if (v0 !== valueRef.current) onChange(v0);
    const move = (ev) => {
      if (!trackRef.current) return;
      const v = segAt(ev.clientX);
      if (v !== valueRef.current) onChange(v);
    };
    const up = () => {
      setDragging(false);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <>
      <div className="twk-sect">{label}</div>
      <div ref={trackRef} role="radiogroup" aria-label={label} onPointerDown={onPointerDown}
           className={dragging ? 'twk-seg dragging' : 'twk-seg'}>
        <div className="twk-seg-thumb"
             style={{ left: `calc(2px + ${idx} * (100% - 4px) / ${n})`,
                      width: `calc((100% - 4px) / ${n})` }} />
        {options.map((option) => (
          <button key={option} type="button" role="radio" aria-checked={option === value}
                  onClick={event => { if (event.detail === 0) onChange(option); }}>
            {option[0].toUpperCase() + option.slice(1)}
          </button>
        ))}
      </div>
    </>
  );
}

Object.assign(window, { useTweaks, Tweaks, SUIT_NAMES, Hud, ScoreCard, ActionBar, KittyPanel, TrumpPicker, BiddingPanel });

}
