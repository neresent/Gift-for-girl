/* sfx.js — тихие звуки на Web Audio (без файлов). Sfx.play('имя'); Sfx.film(true/false) — шум кинопроектора. Кнопка ♪ внизу справа */
window.Sfx = (() => {
  let on = true, ctx, master, reel = null; try { on = localStorage.getItem('gift_sound') !== '0'; } catch (e) {}
  const ac = () => {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
      ctx = new A(); master = ctx.createGain(); master.gain.value = .3;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = .4; // срезаем «звонкость»
      master.connect(lp); lp.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume(); return ctx;
  };
  const tone = (f, t = 0, d = .6, v = .03, type = 'sine', f2, a = .015) => {
    const c = on && ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), n = c.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d);
    g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(.0001, n + d);
    o.connect(g); g.connect(master); o.start(n); o.stop(n + d + .05);
  };
  const noise = (t = 0, d = .2, v = .03, f = 2000, q = 1, type = 'bandpass', f2) => {
    const c = on && ac(); if (!c) return;
    const len = Math.ceil(c.sampleRate * d), b = c.createBuffer(1, len, c.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < len; i++) x[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), n = c.currentTime + t;
    s.buffer = b; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, n); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, n + d);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + d);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(n);
  };
  const N = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66]; // пентатоника; играем октавой ниже — теплее
  const S = {
    tap: () => tone(600, 0, .08, .015, 'sine', 420),
    nav: () => noise(0, .7, .015, 350, .7, 'bandpass', 900),
    chime: (i = 0) => { const f = N[i % 7] / 2; tone(f, 0, 2.4, .03, 'sine', 0, .04); tone(f * 2, 0, 1.4, .007, 'sine', 0, .04); },
    flip: () => noise(0, .08, .035, 2500, 1, 'highpass'),
    paper: () => noise(0, .5, .03, 1500, .7, 'bandpass', 600),
    seal: () => { noise(0, .1, .06, 700, 1); tone(90, 0, .3, .06, 'sine', 45); },
    open: () => { noise(0, .6, .03, 500, .7, 'bandpass', 2000); tone(392, .05, 1.2, .015, 'sine', 0, .05); },
    launch: () => [0, 2, 4, 5].forEach((k, j) => tone(N[k] / 2, j * .18, 2.6, .028, 'sine', 0, .03)),
    secret: () => { [0, 2, 4, 6].forEach((k, j) => tone(N[k] / 4, j * .5, 3.6, .03, 'sine', 0, .6)); noise(0, 3.5, .008, 300, .5, 'lowpass', 2500); },
    win: () => [0, 2, 3, 4].forEach((k, j) => tone(N[k] / 2, j * .16, 2, .028, 'sine', 0, .03)),
    projector: () => { noise(0, .5, .025, 200, 1, 'lowpass'); tone(55, 0, 1.2, .018, 'sine', 70, .2); },
    shutter: () => { noise(0, .04, .03, 1800, 1.2); tone(150, 0, .07, .025, 'sine', 80); }
  };

  /* звук киноплёнки (мягкий): тихий гул мотора и приглушённый ход механизма, 24 кадра/с. Режимы: 'soft' | 'hum' | 'off' (DATA.film.sound) */
  const reels = {};
  function makeReel(c, mode) {
    const sr = c.sampleRate, L = sr * 6, b = c.createBuffer(1, L, sr), x = b.getChannelData(0), T = 6.2832 / sr;
    for (let i = 0; i < L; i++) x[i] = (Math.sin(i * T * 120) * .5 + Math.sin(i * T * 240) * .2) * (.75 + .25 * Math.sin(i * T * 24)) * .35 + (Math.random() * 2 - 1) * .008;
    if (mode === 'soft') for (let k = 0; k < 144; k++) {
      const p = Math.floor(k / 24 * sr);
      for (let j = 0; j < sr * .03; j++) x[(p + j) % L] += Math.sin(j * T * 190) * .55 * Math.exp(-j / (sr * .007)) + (Math.random() * 2 - 1) * .15 * Math.exp(-j / (sr * .003)); // глухой «тук»
    }
    return b;
  }
  const film = (go, mode = 'soft') => {
    if (!go) { if (reel) { const r = reel; reel = null; r.g.gain.setTargetAtTime(0, ctx.currentTime, .25); setTimeout(() => r.s.stop(), 1500); } return; }
    if (reel || !on || mode === 'off') return; const c = ac(); if (!c) return;
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    s.buffer = reels[mode] || (reels[mode] = makeReel(c, mode)); s.loop = true; f.type = 'lowpass'; f.frequency.value = 1400; g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(master); s.start(); g.gain.setTargetAtTime(.45, c.currentTime, .8); reel = { s, g };
  };

  const btn = document.getElementById('snd');
  const upd = () => { btn.classList.toggle('off', !on); if (!on) film(false); if (window.Player) Player.mute(!on); };
  btn.onclick = () => { on = !on; try { localStorage.setItem('gift_sound', on ? '1' : '0'); } catch (e) {} upd(); if (on) S.tap(); };
  document.addEventListener('pointerdown', e => {
    ac(); const t = e.target.closest('.card,.pol,.seal,.btn,.hc,.chip,#nav button,#mClose'); if (!t) return;
    t.matches('.card') ? S.flip() : t.matches('.pol') ? S.paper() : t.matches('.seal') ? S.seal() : S.tap();
  });
  btn.classList.toggle('off', !on);
  return { play: (n, a) => S[n] && S[n](a), film, isOn: () => on };
})();
