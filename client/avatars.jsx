{
  // Portraits are static artwork. Only the name travels over the wire.

  const names = window.TrumpsMultiplayerProtocol.avatars,
    ink = '#192834',
    gold = '#efbc59',
    cream = '#ffedc4';
  const path = (d, c) => '<path d="' + d + '" fill="' + c + '"/>',
    o = (x, y, r, c, h = r) =>
      '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + h + '" fill="' + c + '"/>',
    pair = (f) => f(0) + '<g transform="translate(100 0) scale(-1 1)">' + f(1) + '</g>',
    line = (d, c = ink) =>
      '<path d="' + d + '" stroke="' + c + '" stroke-width="2.6" stroke-linecap="round" fill="none"/>';
  function human(i) {
    let skin = ['#b96f4d', '#ffcc99', '#95513a', '#d88a55', '#f3ae86', '#ffd6a6'][i % 6],
      hair = [
        '#351d26',
        '#973f25',
        '#202233',
        '#252934',
        '#b0402c',
        '#da8830',
        '#242330',
        '#271d25',
        '#ece0c9',
        '#683220',
        '#352936',
        '#171c29',
      ][i % 12],
      coat = ['#672852', '#893544', '#1a5576', '#18604c', '#922848', '#28526a'][i % 6],
      royal = i > 19;
    const styles = [
      'M20 55Q7 5 51 10Q91 6 79 57L70 38Q51 40 41 25L26 42Z',
      'M22 51Q9 18 34 19Q36 7 59 12L78 6L72 18Q90 24 77 52L70 32Q56 41 29 32Z',
      'M23 47Q13 39 19 27Q14 14 32 15Q36 2 49 10Q64 1 69 15Q88 12 80 44L70 34L30 34Z',
      'M21 54Q9 10 55 13Q87 15 78 50L70 35Q47 31 35 27L25 46Z',
      'M19 55Q6 9 51 11Q93 11 79 54L71 34L64 44L60 32L27 42Z',
    ];
    return (
      (i % 2 === 0 || i === 21 ? o(50, 52, 34, hair, 44) : '') +
      path('M4 103Q8 76 50 75Q90 75 96 103', coat) +
      path('M30 78L50 97L70 78L50 74', cream) +
      o(50, 72, 10, skin, 13) +
      pair(() => o(25, 50, 6, skin, 8)) +
      o(50, 49, 26, skin, 29) +
      path(styles[i % 5], hair) +
      (i === 6 ? o(50, 12, 15, hair) : '') +
      pair(() => line('M32 43Q37 40 42 43', hair) + o(38, 50, 2.8, ink, 3.5)) +
      ([2, 3, 8, 11, 22].includes(i)
        ? pair(() => line('M28 48q10 -4 19 0q0 15 -10 12q-9 -1 -9 -12 M47 49h3'))
        : '') +
      ([1, 7, 9, 20].includes(i)
        ? path('M24 52Q30 68 41 60Q50 55 59 60Q70 68 76 52Q74 84 50 82Q26 84 24 52', hair)
        : '') +
      path('M42 64Q50 66 58 64Q51 74 42 64', cream) +
      (i === 10 || i === 21 ? pair(() => o(23, 62, 4, gold)) : '') +
      (royal
        ? i === 23
          ? path('M19 39Q2 0 29 13L40 23Q47 -15 62 20Q99 -1 82 38Q52 23 19 39', '#ae263c') +
            pair(() => o(15, 17, 5, gold)) +
            o(50, 8, 5, gold)
          : path('M22 32L15 5L37 20L50 1L64 20L85 5L78 32Z', gold) + path('M50 14l6 8-6 7-6-7Z', '#9b1831')
        : '')
    );
  }
  function dog() {
    return (
      o(50, 92, 25, '#a35424') +
      o(50, 84, 23, '#aa3039', 7) +
      o(50, 55, 35, '#da8d3e', 36) +
      path('M44 20L56 20L54 46L66 70H34L46 46', cream) +
      pair(
        () =>
          path('M30 23Q10 17 6 55Q4 74 19 65Q26 60 30 23', '#773b22') +
          o(35, 51, 5, ink, 6) +
          o(36, 49, 1.8, 'white'),
      ) +
      o(50, 76, 10, '#562b28', 11) +
      o(50, 83, 7, '#ff8e88', 9) +
      pair(() => o(42, 68, 13, cream, 11)) +
      path('M40 60Q50 56 60 60Q50 78 40 60', ink)
    );
  }
  function portrait(i) {
    const skin = ['#f2b785', '#de9a68', '#ffce9f', '#efb981', '#c97c50', '#a85d39'][i],
      hair = ['#202337', '#262330', '#402732', '#192533', '#281c29', '#201928'][i],
      coat = ['#ba424a', '#126450', '#344e88', '#883653', '#207185', '#784234'][i];
    const cut = [
      'M19 57Q9 12 48 11Q86 10 81 60L70 34Q55 36 44 22Q38 38 24 42Z',
      'M20 52Q9 26 27 18L19 12L40 14Q65 2 79 17L74 20Q86 25 78 53L70 32Q40 42 30 32Z',
      'M18 57Q10 10 50 10Q87 10 83 59L72 48L69 37H51L46 27L45 37H28L23 53Z',
      'M22 50Q6 13 42 14Q75 2 81 29L77 51L69 36Q59 33 55 24Q47 37 28 38Z',
      'M20 58Q10 10 46 13Q87 7 79 52L68 35Q51 31 47 21Q42 35 26 39Z',
      'M19 51Q13 11 34 16Q53 0 67 14Q91 13 78 52L68 34Q45 42 30 32Z',
    ][i];
    return (
      ([0, 2, 4].includes(i) ? o(50, 52, 34, hair, 42) : '') +
      (i === 4 ? o(66, 16, 15, hair) : '') +
      path('M5 106Q9 75 50 75Q93 75 95 106', coat) +
      path('M30 78L50 97L70 78L50 74', cream) +
      o(50, 74, 10, skin, 11) +
      pair(() => o(25, 51, 6, skin, 8)) +
      o(50, 49, 26, skin, 29) +
      path(cut, hair) +
      pair(
        () =>
          line('M31 44q6-3 12-1', hair) +
          (i === 2 || i === 5 ? line('M33 52q5-6 10 0') : o(38, 51, 2.8, ink, 3.3)),
      ) +
      ([1, 4].includes(i) ? pair(() => line('M28 47h19q1 13-9 13t-10-13M47 49h3')) : '') +
      (i === 5 ? path('M24 52Q35 68 43 60H57Q67 67 76 52Q72 83 50 82Q28 82 24 52', hair) : '') +
      (i === 0 || i === 4 ? pair(() => o(24, 61, 3, gold)) : '') +
      (i === 3 ? line('M44 65q6 4 12-1', '#9a423b') : path('M41 63Q50 65 59 63Q50 75 41 63', cream)) +
      (i === 0 ? line('M24 29l6-7', gold) : '')
    );
  }
  function animal(i) {
    let c = ['#d65d26', '#774532', '#795132', '#e88428', '#72838a', '#43839e', '#273642', '#5c7381'][i];
    if (i === 5)
      return (
        path('M34 39Q38 16 60 5L61 37 M31 63L3 46L10 73L4 94L39 79', '#305979') +
        path('M15 62Q41 13 88 42Q107 57 76 78Q46 92 15 69Z', '#4285a4') +
        path('M21 69Q48 51 96 56Q69 97 21 69', '#fffaea') +
        path('M58 59Q76 65 90 58Q72 83 58 59', ink) +
        path('M65 62l5 5 4-4 4 4 5-6', cream) +
        o(73, 46, 6, ink) +
        o(75, 44, 2, 'white') +
        path('M43 62L25 86Q51 83 56 62', '#305979') +
        line('M48 45l-3 9M54 45l-3 9M60 45l-3 9', '#23506b')
      );
    if (i === 6)
      return (
        pair(() => path('M17 49L16 10L46 31', '#273344') + path('M22 32L21 19L34 30', '#ef9c93')) +
        o(50, 59, 38, '#273344', 32) +
        path('M50 47Q45 65 27 70Q51 108 73 70Q55 65 50 47', cream) +
        pair(
          () =>
            o(33, 53, 9, '#9fdbac', 10) +
            o(34, 53, 4, ink, 8) +
            o(36, 49, 2, 'white') +
            line('M32 68L9 64M31 73L11 77', '#fff8db'),
        ) +
        path('M44 66Q50 64 56 66L50 72Z', '#cc746f') +
        line('M41 74q5 5 9-2q4 7 9 2')
      );
    return (
      o(50, 97, 32, c, 30) +
      pair(() =>
        [1, 3].includes(i)
          ? o(22, 30, 15, c) + o(22, 30, 9, ink)
          : path('M14 44L12 8L45 32', c) + path('M19 35L17 18L32 32', ink),
      ) +
      o(50, 54, 38, c, 34) +
      (i === 2
        ? pair(() => o(33, 49, 19, cream) + o(33, 49, 13, gold) + o(33, 49, 9, ink) + o(36, 46, 3, 'white')) +
          path('M42 62L50 77L58 62', gold)
        : pair(
            () =>
              path('M11 52Q34 52 50 75L50 89L23 77', cream) +
              (i === 4 ? o(31, 51, 17, ink, 13) : '') +
              (i === 3 ? path('M15 39L31 43L14 48M29 21L39 39L39 21M13 58L31 61L16 66', ink) : '') +
              o(33, 50, 6, i === 6 ? gold : ink, 7) +
              o(34, 48, 2, 'white') +
              o(43, 70, 11, cream, 10),
          ) +
          path('M40 63Q50 59 60 63L50 73Z', ink) +
          line('M50 72v4m-6 0q6 4 12 0'))
    );
  }
  const icons = names.map(
    (n, i) =>
      '<svg viewBox="0 0 100 100" aria-hidden="true" style="border-radius:50%;background:' +
      ['#e1b3c1', '#ffcd86', '#abcbdb', '#acd4bf', '#d7c6ef'][i % 5] +
      '">' +
      (i === 30 ? dog() : i >= 24 ? portrait(i - 24) : i >= 12 && i < 20 ? animal(i - 12) : human(i)) +
      '</svg>',
  );

  const pictures = Object.fromEntries(
    names.map((name, i) => [
      name,
      'data:image/svg+xml,' +
        encodeURIComponent(icons[i].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')),
    ]),
  );
  const key = 'trumps_avatar';
  function preferredAvatar() {
    let name = localStorage.getItem(key);
    if (!names.includes(name)) {
      name = names[Math.floor(Math.random() * names.length)];
      localStorage.setItem(key, name);
    }
    return name;
  }
  function Avatar({ name }) {
    return <img className="portrait" alt="" data-avatar={name} src={pictures[name] || pictures.Maya} />;
  }
  function AvatarPicker({ value, onChoose }) {
    const dialog = React.useRef(null);
    const [local, setLocal] = React.useState(preferredAvatar);
    const selected = value || local;
    function choose(name) {
      localStorage.setItem(key, name);
      setLocal(name);
      onChoose?.(name);
      dialog.current.close();
    }
    const groups = {
      Players: window.TrumpsMultiplayerProtocol.playerAvatars,
      Animals: [...names.slice(12, 20), 'Dog'],
      Royals: names.slice(20, 24),
    };
    return (
      <>
        <button
          className="choose-avatar"
          type="button"
          aria-label={'Change avatar, ' + selected}
          aria-haspopup="dialog"
          onClick={() => dialog.current.showModal()}
        >
          <Avatar name={selected} />
        </button>
        <dialog ref={dialog} className="avatar-picker" aria-label="Choose your avatar">
          <button className="close-picker" onClick={() => dialog.current.close()}>
            Close
          </button>
          <h2>Choose your avatar</h2>
          {Object.entries(groups).map(([group, choices]) => (
            <section key={group}>
              <h3>{group}</h3>
              <div>
                {choices.map((name) => (
                  <button key={name} aria-pressed={name === selected} onClick={() => choose(name)}>
                    <Avatar name={name} />
                    {name}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </dialog>
      </>
    );
  }
  Object.assign(window, { Avatar, AvatarPicker, preferredAvatar });
}
