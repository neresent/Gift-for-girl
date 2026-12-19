/* player.js — плеер на главном экране. Треки — DATA.tracks в data.js */
window.Player = (() => {
  const T = DATA.tracks || [], $ = id => document.getElementById(id), a = new Audio(); let n = 0, resume = false;
  if (!T.length) { $('player').hidden = true; return { duck() {}, restore() {}, mute() {} }; }
  if (window.Sfx && !Sfx.isOn()) a.muted = true;
  const go = i => { n = (i + T.length) % T.length; const t = T[n]; a.src = t.src; $('plCover').src = t.cover || ''; $('plTitle').textContent = t.title; $('plArtist').textContent = t.artist || ''; $('plNote').textContent = t.note || DATA.texts.trackNote; $('plBar').style.width = '0'; };
  const play = () => a.play().catch(() => {});
  a.onplay = a.onpause = () => { $('plPlay').textContent = a.paused ? '\u25B6\uFE0E' : '\u275A\u275A'; $('player').classList.toggle('playing', !a.paused); };
  a.ontimeupdate = () => { $('plBar').style.width = (a.currentTime / (a.duration || 1) * 100) + '%'; };
  a.onended = () => { go(n + 1); play(); };
  $('plPlay').onclick = () => a.paused ? play() : a.pause();
  $('plPrev').onclick = () => { go(n - 1); play(); }; $('plNext').onclick = () => { go(n + 1); play(); };
  $('plBarW').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); if (a.duration) a.currentTime = (e.clientX - r.left) / r.width * a.duration; };
  if (T.length < 2) $('plPrev').hidden = $('plNext').hidden = true;
  go(0); a.onpause();
  return { duck() { if (!a.paused) { resume = true; a.pause(); } }, restore() { if (resume) { resume = false; play(); } }, mute: m => { a.muted = m; } }; // музыка замолкает на время фильма
})();
