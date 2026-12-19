/* film.js — «Наш фильм». Кадры, тексты и порядок — DATA.film в data.js */
window.Film = (() => {
  const F = DATA.film, $ = id => document.getElementById(id), st = $('fStage'), sc = $('s-film');
  let steps = [], i = 0, tm = 0, t0 = 0, rem = 0, paused = false;
  const snd = (n, a) => window.Sfx && Sfx.play(n, a);
  const iv = s => Math.max(600, s.dur - 1000); // следующий кадр проступает за секунду до конца — мягкий переход
  const build = () => [
    { k: 'black', dur: 1600 }, { k: 'lamp', dur: 2800 }, { k: 'title', dur: 6500 },
    ...F.frames.map(f => ({ k: 'frame', ...f, dur: f.dur || 4800 })),
    { k: 'credits', dur: 8500 }, { k: 'end', dur: 0 }
  ];
  function show(n) {
    i = n; const s = steps[n], [c1, c2] = (F.credits || '').split(' — ');
    const bg = s.src ? `<div class="bgp" style="background-image:url('${s.src}')"></div>` : '';
    const media = s.video ? `<video class="ph" src="${s.video}" autoplay muted playsinline loop></video>` : s.src ? `<div class="ph" style="background-image:url('${s.src}')"></div>` : '';
    const body = {
      black: '', lamp: '<div class="lamp"></div>',
      title: `<h1 class="ft">${F.title}</h1><i class="ln"></i><p class="fsub">${F.sub || ''}</p>`,
      frame: media ? bg + media + (s.text ? `<p class="cap">${s.text}</p>` : '') : `<p class="big">${s.text || ''}</p>`,
      credits: `<p class="cr1">${c1}</p><i class="ln"></i><p class="cr2">${c2 || ''}</p>`,
      end: `<button class="btn" id="fAgain">${DATA.texts.filmAgain}</button>`
    }[s.k];
    const old = [...st.children];
    st.insertAdjacentHTML('beforeend', `<div class="sc k-${s.k}" style="--d:${s.dur}ms">${body}</div>`);
    setTimeout(() => old.forEach(e => e.remove()), 1400);
    if (s.k === 'lamp') { snd('projector'); window.Sfx && Sfx.film(true, F.sound); } if (s.k === 'end') window.Sfx && Sfx.film(false); if (s.k === 'title') snd('chime', 2); if (s.k === 'credits') snd('chime', 4);
    $('fPlay').textContent = s.k === 'end' ? '▷' : '❚❚';
    if (s.dur) { t0 = performance.now(); tm = setTimeout(() => show(n + 1), iv(s)); }
  }
  const pause = () => {
    if (paused || !steps[i] || !steps[i].dur || !sc.classList.contains('active')) return;
    paused = true; window.Sfx && Sfx.film(false); clearTimeout(tm); rem = Math.max(0, iv(steps[i]) - (performance.now() - t0));
    sc.classList.add('pz'); const v = st.querySelector('video'); v && v.pause(); $('fPlay').textContent = '▷';
  };
  const play = () => {
    if (!paused) return; paused = false; window.Sfx && Sfx.film(true, F.sound); sc.classList.remove('pz'); const v = st.querySelector('video'); v && v.play(); $('fPlay').textContent = '❚❚';
    const n = i; t0 = performance.now() - (iv(steps[n]) - rem); tm = setTimeout(() => show(n + 1), rem);
  };
  const start = () => { window.Sfx && Sfx.film(false); clearTimeout(tm); paused = false; sc.classList.remove('pz'); st.innerHTML = ''; steps = build(); F.frames.forEach(f => { if (f.src) new Image().src = f.src; }); show(0); };
  $('fPlay').onclick = () => steps[i].k === 'end' ? start() : paused ? play() : pause();
  $('fRe').onclick = start;
  st.onclick = e => e.target.id === 'fAgain' ? start() : paused ? play() : pause(); // тап по экрану — пауза / продолжить
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  return { start, stop() { window.Sfx && Sfx.film(false); clearTimeout(tm); paused = false; sc.classList.remove('pz'); st.innerHTML = ''; } };
})();
