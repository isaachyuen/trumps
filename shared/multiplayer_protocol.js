(function attachProtocol(root) {
  const SEATS = ['S', 'W', 'N', 'E'];

  const CLIENT_EVENTS = {
    CREATE_ROOM: 'create_room',
    JOIN_ROOM: 'join_room',
    CHOOSE_SEAT: 'choose_seat',
    SET_AVATAR: 'set_avatar',
    USE_BOT: 'use_bot',
    START_MATCH: 'start_match',
    SUBMIT_BID: 'submit_bid',
    CHOOSE_TRUMP: 'choose_trump',
    DISCARD_KITTY: 'discard_kitty',
    PLAY_CARD: 'play_card',
  };

  const SERVER_EVENTS = {
    CONNECTED: 'connected',
    ROOM_STATE: 'room_state',
    GAME_STATE: 'game_state',
    ACTION_ACCEPTED: 'action_accepted',
    INVALID_ACTION: 'invalid_action',
    ERROR: 'error',
  };

  function normalizeRoomCode(code) {
    return String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  }

  function makeRoomCode(random = Math.random) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) code += alphabet[Math.floor(random() * alphabet.length)];
    return code;
  }

  function isSeat(value) {
    return SEATS.includes(value);
  }

  // A bot's first name also identifies its portrait. Reserve both for the match.
  function matchNames(players) {
    const taken = new Set();
    for (const player of Object.values(players)) {
      if (!player) continue;
      taken.add(player.name.trim().toLowerCase());
      taken.add(player.avatar?.toLowerCase());
    }
    const pool = protocol.playerAvatars.filter(name => !taken.has(name.toLowerCase()));
    return Object.fromEntries(SEATS.map(seat => {
      const name = players[seat]?.name || pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      return [seat, name];
    }));
  }

  const protocol = {
    matchNames,
    playerAvatars: 'Maya Theo Jules Alex Sophia Finn Nora Dante Iris Leo Ruby Kai Mei Ken Hana Jin Lin Ravi'.split(' '),
    version: 2,
    avatars: 'Maya Theo Jules Alex Sophia Finn Nora Dante Iris Leo Ruby Kai Fox Bear Owl Tiger Raccoon Shark Cat Wolf King Queen Jack Joker Mei Ken Hana Jin Lin Ravi Dog'.split(' '),
    seats: SEATS,
    clientEvents: CLIENT_EVENTS,
    serverEvents: SERVER_EVENTS,
    normalizeRoomCode,
    makeRoomCode,
    isSeat,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = protocol;
  root.TrumpsMultiplayerProtocol = protocol;
})(typeof window !== 'undefined' ? window : globalThis);
