function useMultiplayerSession() {
  const protocol = window.TrumpsMultiplayerProtocol;
  const [status, setStatus] = React.useState('offline');
  const [room, setRoom] = React.useState(null);
  const [seat, setSeat] = React.useState(null);
  const [isHost, setIsHost] = React.useState(false);
  const [error, setError] = React.useState(null);
  const [gameState, setGameState] = React.useState(null);
  const [revision, setRevision] = React.useState(0);
  const [recoveryCode, setRecoveryCode] = React.useState(null);
  const [savedRoom, setSavedRoom] = React.useState(() => localStorage.getItem('trumps_last_room'));
  const socketRef = React.useRef(null);
  const revisionRef = React.useRef(0);

  const connect = React.useCallback(() => {
    if (!protocol || socketRef.current?.readyState === WebSocket.OPEN || socketRef.current?.readyState === WebSocket.CONNECTING) {
      return socketRef.current;
    }

    setError(null);
    setStatus('connecting');
    const host = window.location.host || 'localhost:8001';
    const socket = new WebSocket(`${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${host}/ws`);
    socketRef.current = socket;

    // A socket is playable only after the server acknowledges room membership.
    socket.addEventListener('close', event => {
      if (socketRef.current !== socket) return;
      if (event.reason === 'Seat transferred') {
        setError('Seat transferred to another device.');
        setRecoveryCode(null);
      }
      setStatus('offline');
      setIsHost(false);
    });
    socket.addEventListener('error', () => {
      if (socketRef.current !== socket) return;
      setError('Multiplayer server unavailable');
      setStatus('offline');
    });
    socket.addEventListener('message', event => {
      if (socketRef.current !== socket) return;
      const message = JSON.parse(event.data);
      if (message.type === protocol.serverEvents.ROOM_STATE) {
        setStatus('connected');
        setError(null);
        setRecoveryCode(message.recoveryCode);
        setRoom(message.room);
        setSeat(message.seat);
        setIsHost(Boolean(message.isHost));
        if (message.token && message.seat) {
          const code = message.room.code;
          localStorage.setItem('trumps_seat_' + code, message.token);
          localStorage.setItem('trumps_last_room', code);
          setSavedRoom(code);
        }
      } else if (message.type === protocol.serverEvents.GAME_STATE) {
        setError(null);
        setGameState({ ...message.state, serverTime: message.serverTime });
        setRevision(message.revision || 0);
        revisionRef.current = message.revision || 0;
      } else if (message.type === protocol.serverEvents.ERROR || message.type === protocol.serverEvents.INVALID_ACTION) {
        if (message.expired && socket.joinCode) {
          localStorage.removeItem('trumps_seat_' + socket.joinCode);
          if (localStorage.getItem('trumps_last_room') === socket.joinCode) {
            localStorage.removeItem('trumps_last_room');
            setSavedRoom(null);
          }
        }
        if (message.type === protocol.serverEvents.ERROR) setStatus('offline');
        setError(message.message);
      }
    });

    return socket;
  }, [protocol]);

  const send = React.useCallback((message) => {
    if (message.type === protocol.clientEvents.JOIN_ROOM || message.type === protocol.clientEvents.CREATE_ROOM) {
      setError(null);
      setStatus('connecting');
    } else if (socketRef.current?.readyState !== WebSocket.OPEN) return;
    const socket = connect();
    if (message.roomCode) socket.joinCode = message.roomCode;
    const transmit = () => socket.send(JSON.stringify(message));
    if (socket.readyState === WebSocket.OPEN) transmit();
    else socket.addEventListener('open', transmit, { once: true });
  }, [connect]);

  const createRoom = React.useCallback((playerName = 'Host') => {
    send({
      type: protocol.clientEvents.CREATE_ROOM,
      seat: 'S',
      waitForSeat: true,
      name: playerName,
      avatar: preferredAvatar(),
    });
  }, [protocol, send]);

  const joinRoom = React.useCallback((roomCode, playerName = 'Guest', seat = '', waitForSeat = false, resumeOnly = false, privateCode) => {
    const code = protocol.normalizeRoomCode(roomCode);
    if (!code) return;
    send({
      type: protocol.clientEvents.JOIN_ROOM,
      roomCode: code,
      seat,
      waitForSeat,
      name: playerName,
      avatar: preferredAvatar(),
      token: privateCode ? undefined : localStorage.getItem('trumps_seat_' + code),
      recoveryCode: privateCode,
      resumeOnly,
    });
  }, [protocol, send]);

  const chooseSeat = React.useCallback((seat) => {
    send({
      type: protocol.clientEvents.CHOOSE_SEAT,
      seat,
    });
  }, [protocol, send]);

  const sendGameCommand = React.useCallback((type, payload = {}) => {
    const actionId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    send({
      type,
      actionId,
      expectedRevision: revisionRef.current,
      ...payload,
    });
  }, [send]);

  const startMatch = React.useCallback((matchHands = 3) => {
    sendGameCommand(protocol.clientEvents.START_MATCH, { matchHands });
  }, [protocol, sendGameCommand]);

  const submitBid = React.useCallback((bid) => {
    sendGameCommand(protocol.clientEvents.SUBMIT_BID, { bid });
  }, [protocol, sendGameCommand]);

  const chooseTrump = React.useCallback((suit) => {
    sendGameCommand(protocol.clientEvents.CHOOSE_TRUMP, { suit });
  }, [protocol, sendGameCommand]);

  const discardKitty = React.useCallback((discards) => {
    sendGameCommand(protocol.clientEvents.DISCARD_KITTY, { discards });
  }, [protocol, sendGameCommand]);

  const playCard = React.useCallback((cardId) => {
    sendGameCommand(protocol.clientEvents.PLAY_CARD, { cardId });
  }, [protocol, sendGameCommand]);

  return {
    status, room, seat, isHost, error, gameState, revision, savedRoom, recoveryCode,
    reconnect: () => joinRoom(room.code, '', '', true, true),
    setAvatar: avatar => send({ type: protocol.clientEvents.SET_AVATAR, avatar }),
    useBot: seat => send({ type: protocol.clientEvents.USE_BOT, seat }),
    createRoom, joinRoom, chooseSeat, startMatch, submitBid, chooseTrump, discardKitty, playCard,
  };
}

Object.assign(window, { useMultiplayerSession });
