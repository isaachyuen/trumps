{
// App shell: theme/edit wiring and top-level screen routing.
const { useState, useEffect } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "theme": "light",
  "felt": "green",
  "density": "comfortable",
  "cardBack": "diamonds"
}/*EDITMODE-END*/;

function playCue(audio, frequency) {
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  const now = audio.currentTime;
  tone.frequency.value = frequency;
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(.045, now + .008);
  volume.gain.exponentialRampToValueAtTime(.0001, now + .18);
  tone.connect(volume).connect(audio.destination);
  tone.start(now);
  tone.stop(now + .2);
}

function useTableTools(game) {
  const guide = React.useRef(null);
  const [audio, setAudio] = useState(null);
  const yourTurn = game.activeSeat === game.mySeat;
  const played = game.trickPlays.length;
  useEffect(() => {
    if (!audio || !game.hands) return;
    if (yourTurn) playCue(audio, 660);
    else if (played) playCue(audio, 260);
  }, [audio, yourTurn, played, game.round]);

  function toggleSound() {
    if (audio) {
      audio.close();
      setAudio(null);
    } else {
      const context = new AudioContext();
      context.resume();
      playCue(context, 440);
      setAudio(context);
    }
  }

  return (
    <div className="table-tools">
      <button type="button" aria-haspopup="dialog" onClick={() => guide.current.showModal()}>How to play</button>
      {window.AudioContext && <button type="button" aria-pressed={!!audio} aria-label="Sound" onClick={toggleSound}>
        Sound {audio ? 'on' : 'off'}
      </button>}
      <dialog ref={guide} aria-labelledby="rules-title">
        <form method="dialog"><button aria-label="Close rules">Close</button></form>
        <h2 id="rules-title">How to play</h2>
        <p>Play with the person opposite you. Together you compete for 12 tricks per hand. A trick is one card from each player.</p>
        <p>A high-card draw picks the first dealer. After each hand, the losing team deals next, alternating between partners.</p>
        <h3>1. Bid once or pass</h3>
        <p>You can pass or open at 3 Low or higher. Bots always bid if nobody has opened. Your team needs five tricks plus your bid. For example, bid 4 to win at least 9 tricks. Low beats High at the same level.</p>
        <h3>2. Choose trump</h3>
        <p>The winning bidder picks the trump suit, takes the four extra cards (the kitty), then discards four. If the first person to bid wins, they see the kitty before choosing trump. Opening passes don’t count.</p>
        <h3>3. Follow suit</h3>
        <p>The bidder leads. Play the same suit if you can. Otherwise play any card. Trump beats other suits. Without trump, the led suit wins.</p>
        <p>High favors higher cards, Low favors lower cards. Aces are strongest in both. The winner leads next.</p>
        <h3>4. Win the hand</h3>
        <p>Reach your target to win the hand. If the target becomes impossible, defenders win. In a best of three, the first team to win two hands wins.</p>
        <p>Click a playable card or use Tab and Enter. On touch screens, tap or slide across the hand to preview. Tap Play or tap the selected card again. Tap a discard to put it back before confirming. Open Table to see who played each card in the last trick.</p>
      </dialog>
    </div>
  );
}

function App() {
  const [tweaks, setTweaks] = useTweaks(TWEAK_DEFAULTS);
  const game = useGameState();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', tweaks.theme);
    document.documentElement.setAttribute('data-felt', tweaks.felt);
    document.documentElement.setAttribute('data-density', tweaks.density);
  }, [tweaks]);

  return (
    <>
      <GameScreen game={game} tweaks={tweaks} />
      <Tweaks tweaks={tweaks} setTweaks={setTweaks} />
    </>
  );
}

function SeatCode({ session }) {
  const dialog = React.useRef(null);
  const [copyLabel, setCopyLabel] = useState('Copy');
  if (!session.recoveryCode) return null;
  const code = session.room.code + '-' + session.recoveryCode;
  return (
    <div className="table-tools seat-code">
      <button type="button" aria-haspopup="dialog" onClick={() => { setCopyLabel("Copy"); dialog.current.showModal(); }}>Private seat code</button>
      <dialog ref={dialog} aria-labelledby="seat-title">
        <form method="dialog"><button>Close</button></form>
        <h2 id="seat-title">Move your seat</h2>
        <p>Save this code privately before disconnecting. Anyone with it can take your seat.</p>
        <div className="code-row">
          <input readOnly value={code} aria-label="Private seat code" onFocus={e => e.target.select()} />
          <button type="button" onClick={async () => {
            const input = dialog.current.querySelector('input');
            input.select();
            try {
              if (navigator.clipboard) await navigator.clipboard.writeText(code);
              else if (!document.execCommand('copy')) throw new Error();
              setCopyLabel('Copied');
            } catch {
              setCopyLabel('Copy manually');
            }
          }}>{copyLabel}</button>
        </div>
        <p>On the new device, open Trumps and select “Recover a seat”. Paste the full code. This signs out the previous device and issues a new code.</p>
      </dialog>
    </div>
  );
}

function GameScreen({ game, tweaks }) {
  const tools = useTableTools(game);
  const [length, setLength] = useState(3);
  if (!game.playMode || (game.multiplayer.error && !game.multiplayer.room && game.playMode === "host")) {
    return (
      <div className="app start-app">
        <StartScreen tools={tools}
          length={length} setLength={setLength}
          onStartLocal={name => game.startLocalGame(name, length)}
          onHostGame={game.startHostedGame}
          onJoinGame={game.joinHostedGame}
          savedRoom={game.multiplayer.savedRoom}
          multiplayerError={game.multiplayer.error}
        />
      </div>
    );
  }

  const session = game.multiplayer;
  if (game.playMode === 'host' && session.room && session.status !== 'connected') {
    return (
      <main className="start-screen">
        <section className="lobby-panel">
          <h1>Connection lost</h1>
          <p role="status">{session.error || 'Rejoin to take back your seat. Moves already made by the bot will stand.'}</p>
          {session.seat && <button className="lobby-start" disabled={session.status === 'connecting'} onClick={session.reconnect}>
            {session.status === 'connecting' ? 'Reconnecting…' : 'Rejoin room ' + session.room.code}
          </button>}
          <SeatCode session={session} />
          <a href="/">Return home</a>
        </section>
      </main>
    );
  }

  if (game.playMode === 'host' && (!game.hands || !game.multiplayer.seat)) {
    return (
      <div className="app start-app">
        <LobbyScreen tools={tools} session={session}
          room={game.multiplayer.room}
          seat={game.multiplayer.seat}
          isHost={game.multiplayerRole === 'host'}
          error={game.multiplayer.error}
          onChooseSeat={game.multiplayer.chooseSeat}
          length={length} setLength={setLength} onStart={() => game.startMatch(length)}
        />
      </div>
    );
  }

  return <GameTable tools={tools} state={game} tweaks={tweaks} />;
}

function cleanPlayerName(name) {
  const clean = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  return clean || randomPlayerName();
}

function randomPlayerName() {
  const names = [
    'Ace Morgan',
    'Billie Clubs',
    'Casey High',
    'Drew Spades',
    'Frankie Tricks',
    'Harper Hearts',
    'Jamie Trump',
    'Quinn Diamonds',
  ];
  return names[Math.floor(Math.random() * names.length)];
}

function Crest() {
  return (
    <svg viewBox="0 0 100 112" aria-hidden="true" className="crest">
      <path fill="currentColor" d="M50 2C36 24 4 35 4 62a24 24 0 0 0 40 18q0 17-16 27h44Q56 97 56 80a24 24 0 0 0 40-18C96 35 64 24 50 2Z"/>
    </svg>
  );
}

function AceFan() {
  return (
    <div className="ace-fan" aria-hidden="true">
      {['\u2663', '\u2665', '\u2660', '\u2666'].map((suit, i) => (
        <div key={suit} className={'ace ace-' + i}>
          <span>A<br/>{suit}</span>
          {i === 2 ? <Crest /> : <strong>{suit}</strong>}
          <span>A<br/>{suit}</span>
        </div>
      ))}
    </div>
  );
}

function MatchLength({ value, onChange }) {
  return (
    <label className="match-length">Best of
      <select value={value} onChange={e => onChange(Number(e.target.value))}>
        {[3, 5, 7].map(count => <option key={count} value={count}>{count} hands</option>)}
      </select>
    </label>
  );
}

function StartScreen({ length, setLength, tools, savedRoom, onStartLocal, onHostGame, onJoinGame, multiplayerError }) {
  const [name, setName] = useState(() => window.localStorage.getItem('trumps_player_name') || randomPlayerName());
  const [roomCode, setRoomCode] = useState('');
  const canJoin = roomCode.trim().length === 5;

  const useRandomName = () => {
    const nextName = randomPlayerName();
    setName(nextName);
    window.localStorage.setItem('trumps_player_name', nextName);
  };

  const rememberName = () => {
    const cleanName = cleanPlayerName(name);
    setName(cleanName);
    window.localStorage.setItem('trumps_player_name', cleanName);
    return cleanName;
  };

  const submitJoin = () => {
    if (!canJoin) return;
    onJoinGame(roomCode, rememberName());
  };

  return (
    <main className="start-screen">
      <section className="start-panel" aria-labelledby="start-title">
        <div className="start-copy">
          <h1 className="wordmark" id="start-title"><Crest />Trumps</h1>
          <div className="start-name">
            <label htmlFor="start-player-name">Player name</label>
            <div className="start-name-row">
              <AvatarPicker />
              <input
                id="start-player-name"
                value={name}
                onChange={e => setName(e.target.value)}
                onBlur={rememberName}
                maxLength="24"
                placeholder="Your name"
                aria-label="Player name"
              />
              <button className="start-random-btn" type="button" onClick={useRandomName}>
                Random
              </button>
            </div>
          </div>
          <MatchLength value={length} onChange={setLength} />
          <div className="start-actions">
            <button className="start-choice" type="button" onClick={() => onStartLocal(rememberName())}>
              <span>Play Solo</span>
            </button>
            <button className="start-choice" type="button" onClick={() => onHostGame(rememberName())}>
              <span>Host Game</span>
            </button>
          </div>
          {savedRoom && <button className="resume-room" onClick={() => onJoinGame(savedRoom, rememberName(), true)}>
            Rejoin room {savedRoom}
          </button>}
          <div className="start-join">
            <label htmlFor="start-room-code">Have a room code?</label>
            <div className="start-join-row">
              <input
                id="start-room-code"
                value={roomCode}
                onChange={e => setRoomCode(e.target.value.toUpperCase())}
                onKeyDown={e => { if (e.key === 'Enter') submitJoin(); }}
                placeholder="5-character code" maxLength={5}
                aria-label="Room code"
              />
              <button className="start-join-btn" type="button" onClick={submitJoin} disabled={!canJoin}>
                Join Game
              </button>
            </div>
          </div>
          {tools}
          <details className="recover-seat">
            <summary>Recover a seat</summary>
            <form className="start-join-row" onSubmit={event => {
              event.preventDefault();
              const code = event.currentTarget.elements.secret.value.trim();
              onJoinGame(code.slice(0, 5).toUpperCase(), name, true, code.slice(6).toLowerCase());
            }}>
              <input name="secret" type="password" required autoComplete="off" aria-label="Saved seat code"
                placeholder="Private seat code" pattern="[A-Za-z0-9]{5}-[A-Fa-f0-9]{8}-[A-Fa-f0-9]{4}-[A-Fa-f0-9]{4}-[A-Fa-f0-9]{4}-[A-Fa-f0-9]{12}"
                title="Paste the entire private seat code, including the room prefix." />
              <button type="submit">Take seat</button>
            </form>
          </details>
          {multiplayerError && <div role="alert" className="start-error">{multiplayerError}</div>}
        </div>
        <AceFan />
      </section>
    </main>
  );
}

function LobbyScreen({ length, setLength, tools, session, room, seat, isHost, error, onChooseSeat, onStart }) {
  const roomCode = room?.code || '...';
  const needsSeat = !seat;
  const hasWaitingPlayers = Boolean(room?.waiting?.length);
  const labels = { N: 'North', E: 'East', S: 'South', W: 'West' };
  return (
    <main className="start-screen">
      <section className="lobby-panel" aria-live="polite">
        <div className="wordmark"><Crest />Trumps</div>
        <h1>{isHost ? 'Host lobby' : 'Table lobby'}</h1>
        <div className="lobby-code">Room code <b>{roomCode}</b></div>
        <p>{needsSeat ? 'Choose a seat. Partners sit opposite each other.' :
          hasWaitingPlayers ? 'Waiting for everyone to choose a seat.' :
          isHost ? 'Share the code with friends. Bots fill empty seats.' : 'Waiting for the host to start.'}</p>
        {needsSeat && <AvatarPicker onChoose={session.setAvatar} />}
        <div className="seat-map">
          <Crest />
          {Object.entries(labels).map(([key, label]) => {
            const player = room?.seats[key];
            if (seat === key) return (
              <div key={key} className={'lobby-seat mine position-' + key}>
                <small>{label}{isHost && ' / Host'}</small>
                <AvatarPicker value={player?.avatar} onChoose={session.setAvatar} />
                <strong>You</strong>
              </div>
            );
            return (
              <button key={key} type="button" disabled={!room || !!player}
                className={'lobby-seat position-' + key}
                aria-label={player ? player.name + ' seated ' + label : 'Choose seat ' + label}
                onClick={() => onChooseSeat(key)}>
                <small>{label}{room?.hostSeat === key && ' / Host'}</small>
                {player && <Avatar name={player.avatar} />}
                <strong>{player?.name || '+ Sit here'}</strong>
              </button>
            );
          })}
        </div>
        {isHost && <>
          <MatchLength value={length} onChange={setLength} />
          <button className="lobby-start" type="button" onClick={onStart}
            disabled={!room || !seat || hasWaitingPlayers}>Start Match</button>
        </>}
        {error && <div role="alert" className="start-error">{error}</div>}
        {tools}
        <SeatCode session={session} />
        <a href="/">Leave room</a>
      </section>
    </main>
  );
}

window.SeatCode = SeatCode;
window.Crest = Crest;
window.cleanPlayerName = cleanPlayerName;
ReactDOM.createRoot(document.getElementById('root')).render(<App />);

}
