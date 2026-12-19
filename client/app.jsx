{
// App shell: theme/edit wiring and top-level screen routing.
const { useState, useEffect } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "theme": "light",
  "felt": "green",
  "density": "comfortable",
  "cardBack": "diamonds"
}/*EDITMODE-END*/;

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

function GameScreen({ game, tweaks }) {
  if (!game.playMode || (game.multiplayer.error && !game.multiplayer.room && game.playMode === "host")) {
    return (
      <div className="app start-app">
        <StartScreen
          onStartLocal={game.startLocalGame}
          onHostGame={game.startHostedGame}
          onJoinGame={game.joinHostedGame}
          multiplayerError={game.multiplayer.error}
        />
      </div>
    );
  }

  if (game.playMode === 'host' && (!game.hands || !game.multiplayer.seat)) {
    return (
      <div className="app start-app">
        <LobbyScreen
          room={game.multiplayer.room}
          seat={game.multiplayer.seat}
          isHost={game.multiplayerRole === 'host'}
          error={game.multiplayer.error}
          onChooseSeat={game.multiplayer.chooseSeat}
          onStart={() => game.startMatch(game.matchHands)}
        />
      </div>
    );
  }

  return <GameTable state={game} tweaks={tweaks} />;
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
      <path fill="#09382d" d="M25 38q23-5 50 0l2 17h-3q-4-13-18-12v28q0 6 8 7v3H36v-3q8-1 8-7V43q-14-1-18 12h-3Z"/>
      <path fill="#09382d" d="m50 17 5 8-5 6-5-6Z"/>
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

function StartScreen({ onStartLocal, onHostGame, onJoinGame, multiplayerError }) {
  const [name, setName] = useState(() => window.localStorage.getItem('trumps_player_name') || randomPlayerName());
  const [roomCode, setRoomCode] = useState('');
  const canJoin = roomCode.trim().length > 0;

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
          <div className="start-actions">
            <button className="start-choice" type="button" onClick={() => onStartLocal(rememberName())}>
              <span>Play Solo</span>
            </button>
            <button className="start-choice" type="button" onClick={() => onHostGame(rememberName())}>
              <span>Host Game</span>
            </button>
          </div>
          <div className="start-join">
            <label htmlFor="start-room-code">Have a room code?</label>
            <div className="start-join-row">
              <input
                id="start-room-code"
                value={roomCode}
                onChange={e => setRoomCode(e.target.value.toUpperCase())}
                onKeyDown={e => { if (e.key === 'Enter') submitJoin(); }}
                placeholder="Room code"
                aria-label="Room code"
              />
              <button className="start-join-btn" type="button" onClick={submitJoin} disabled={!canJoin}>
                Join Game
              </button>
            </div>
          </div>
          {multiplayerError && <div className="start-error">{multiplayerError}</div>}
        </div>
        <AceFan />
      </section>
    </main>
  );
}

function LobbyScreen({ room, seat, isHost, error, onChooseSeat, onStart }) {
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
        <div className="seat-map">
          <Crest />
          {Object.entries(labels).map(([key, label]) => {
            const player = room?.seats[key];
            return (
              <button key={key} type="button" disabled={!room || !!player}
                className={'lobby-seat position-' + key + (seat === key ? ' mine' : '')}
                aria-label={player ? player.name + ' seated ' + label : 'Choose seat ' + key}
                onClick={() => onChooseSeat(key)}>
                <small>{label}{room?.hostSeat === key && ' / Host'}</small>
                <strong>{seat === key ? 'You' : player?.name || '+ Sit here'}</strong>
              </button>
            );
          })}
        </div>
        {isHost && <button className="lobby-start" type="button" onClick={onStart}
          disabled={!room || !seat || hasWaitingPlayers}>Start Match</button>}
        {error && <div role="alert" className="start-error">{error}</div>}
        <a href="/">Leave room</a>
      </section>
    </main>
  );
}

window.Crest = Crest;
window.cleanPlayerName = cleanPlayerName;
ReactDOM.createRoot(document.getElementById('root')).render(<App />);

}
