{
// Heads-up display and interaction panels.
const { useState } = React;
const { bidGreaterThan } = window.TrumpsGameEngine;
const SUIT_NAMES = { '\u2660': 'Spades', '\u2665': 'Hearts', '\u2666': 'Diamonds', '\u2663': 'Clubs' };

function ActionBar({ phase, turn, dealer, mySeat, isMyTurn, collectingSeat, contract, leadSuit, hand, seatName }) {
  const name = seat => <span className="turn-name">{seatName(seat)}</span>;
  let text;
  if (phase === 'dealing') {
    text = dealer === mySeat ? 'You deal' : <>{name(dealer)} deals</>;
  } else if (phase === 'chooseTrump' || phase === 'kitty') {
    if (contract.declarer === mySeat) return null;
    text = <>{name(contract.declarer)} {phase === 'kitty' ? 'is taking the kitty' : 'is choosing trump'}</>;
  } else if (phase === 'reveal') {
    return null;
  } else if (collectingSeat) {
    text = collectingSeat === mySeat ? 'You won the trick' : <>{name(collectingSeat)} won the trick</>;
  } else if (isMyTurn) {
    if (!leadSuit) text = 'Your lead';
    else if (hand.some(card => card.suit === leadSuit)) text = 'Follow ' + SUIT_NAMES[leadSuit].toLowerCase() + ' ' + leadSuit;
    else text = 'Play any card';
  } else {
    text = <>Waiting for {name(turn)}</>;
  }
  return (
    <div className={isMyTurn ? 'action-bar your-turn' : 'action-bar'} role="status">
      {phase === 'play' && contract.declarer === mySeat && <b className="caller">You called</b>}
      {text}
    </div>
  );
}

function CardLabel({ card }) {
  return (
    <b data-suit={card.suit} className={['♥', '♦'].includes(card.suit) ? 'red' : ''} role="img" aria-label={card.rank + ' of ' + SUIT_NAMES[card.suit]}>
      {card.rank}{card.suit}
    </b>
  );
}

function KittyPanel({ selected, onUndo, onConfirm }) {
  const ready = selected.length === 4;
  return (
    <div className="kitty-panel">
      <div className="kp-header">
        <strong>{ready ? 'Check discards' : 'Discard four'}</strong>
        <span role="status">{selected.length ? selected.length + ' of 4' : <span className="kitty-key">From kitty</span>}</span>
      </div>
      <div className="kp-body">
        <div className="kp-cards">
          {Array.from({ length: 4 }, (_, i) => {
            const card = selected[i];
            return card ? (
              <button key={card.id} className="kp-card" onClick={() => onUndo(card.id)}
                aria-label={'Keep ' + card.rank + ' of ' + SUIT_NAMES[card.suit]}>
                <CardLabel card={card} />
              </button>
            ) : <span key={i} className="kp-card empty" aria-hidden="true" />;
          })}
        </div>
        <button className={`kp-confirm ${ready ? 'ready' : ''}`} disabled={!ready} onClick={onConfirm}>
          Confirm discards
        </button>
      </div>
    </div>
  );
}

function TrumpPicker({ mode, level, preview, onChoose }) {
  const handSuitOrder = ['♠','♥','♣','♦'];
  return (
    <div className="trump-picker">
      <div className="tp-header">
        <div className="tp-title" role="status">Choose trump</div>
        <div className="tp-sub">{level}{mode === 'low' ? ' Low' : ' High'} · {level + 5} tricks</div>
      </div>
      {preview && <div className="kitty-preview">
        <span>Kitty</span>
        {preview.map(card => (
          <CardLabel key={card.id} card={card} />
        ))}
      </div>}
      <div className="tp-suits">
        {handSuitOrder.map(s => {
          const isRed = s === '♥' || s === '♦';
          return (
            <button key={s} type="button" aria-label={SUIT_NAMES[s]} className={isRed ? 'red' : ''} onClick={() => onChoose(s)}>
              <span data-suit={s}>{s}</span>
              <b>{SUIT_NAMES[s]}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BiddingPanel({ bidder, viewPos, myTurn, currentHigh, onBid, bids, seatName }) {
  // Bidding is one round: each player gets one call.
  // (Hand size is 12 after the kitty exchange. Tricks needed = level + 5, so a 7-bid means 12 of 12.)
  const levels = [3, 4, 5, 6, 7];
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
        <div className="bp-title" role="status" data-position={bidder && viewPos(bidder)}>
          <span className="bp-dot" />
          {myTurn ? (candidate ? "Your bid" : "7 Low is the highest bid") : seatName(bidder) + " is bidding"}
        </div>
        <div className="bp-sub">{candidate && myTurn ? (selectedLevel + 5) + ' of 12 tricks' : ''}</div>
      </div>

      <div className="bid-history">
        {bids.length === 0 ? (
          <div className="bid-history-empty">Opening bid</div>
        ) : bids.map((b, i) => (
          <div key={i} data-position={viewPos(b.seat)} className={`bid-chip ${b.pass ? 'pass' : ''}`}>
            <span className="bc-seat">{seatName(b.seat)}</span>
            <span className="bc-bid">{b.pass ? 'Pass' : `${b.level}${b.mode === 'low' ? 'L' : 'H'}`}</span>
          </div>
        ))}
      </div>

      {myTurn && candidate && <div className="bid-picker">
        <div className="bid-levels" aria-label="Bid level">
          {levels.map(level => {
            const allowed = levelAllowed(level);
            return (
              <button
                key={level}
                type="button"
                className={`bid-level ${selectedLevel === level ? 'active' : ''} ${!allowed ? 'blocked' : ''}`}
                aria-pressed={selectedLevel === level}
                disabled={!allowed}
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
                disabled={!allowed}
                onClick={() => choose(legal.find(b => b.mode === mode && b.level === selectedLevel) || legal.find(b => b.mode === mode))}
              >
                {mode === 'low' ? 'Low' : 'High'}
              </button>
            );
          })}
        </div>
      </div>}

      {myTurn && <div className="bid-actions">
        {candidate && <button
          className="bid-submit"
          onClick={() => onBid(candidate)}
        >
          Bid {selectedLevel} {selectedMode === 'low' ? 'Low' : 'High'}
        </button>}
        <button
          className="bid-pass"
          onClick={() => onBid({ pass: true })}
        >
          Pass
        </button>
      </div>}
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

Object.assign(window, { useTweaks, Tweaks, SUIT_NAMES, CardLabel, ActionBar, KittyPanel, TrumpPicker, BiddingPanel });

}
