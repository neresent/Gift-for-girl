/* sky.js — «Наше созвездие» (canvas) и фоновые частицы на всех экранах. Данные: DATA.constellation */
window.Sky = (() => {
  const C = DATA.constellation, $ = id => document.getElementById(id);
  const cv = $('skyC'), g = cv.getContext('2d'), bgc = $('bg'), bx = bgc.getContext('2d'), dateEl = $('skyDate'), skyIn = $('skyIn');
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = v => v * v * (3 - 2 * v);
  let W = 1, H = 1, bw = 1, bh = 1, stars = [], dust = [], dots = [], sparks = [], shoot = null, nextShoot = 0;
  let run = false, t0 = 0, dateOn = false, px = 0, py = 0, tx = 0, ty = 0, hot = -1, down = null, lastIn = 0;
  const pos = C.stars.map(() => ({ x: 0, y: 0, v: 0, h: 0 }));
  $('skyDateT').textContent = C.date; $('skyCap').textContent = C.caption;

  // спрайт мягкого свечения — рисуется один раз, дальше только drawImage (дёшево для телефона)
  const glow = document.createElement('canvas'); glow.width = glow.height = 64;
  { const x = glow.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff'); r.addColorStop(.15, '#ffe9b8dd'); r.addColorStop(.4, '#e6c98a33'); r.addColorStop(1, '#e6c98a00');
    x.fillStyle = r; x.fillRect(0, 0, 64, 64); }

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    bw = bgc.width = innerWidth; bh = bgc.height = innerHeight;
  }
  function seed() {
    const n = Math.max(220, Math.min(340, Math.round(W * H / 1100)));
    stars = Array.from({ length: n }, (_, i) => {
      const d = [.25, .55, 1][i % 3], big = Math.random() < .04; // три слоя глубины
      return { x: Math.random(), y: Math.random(), d, r: big ? rnd(1.5, 2.2) : rnd(.35, .8) * (.7 + d * .6), a: rnd(.3, .95), s: rnd(.6, 2.4), p: rnd(0, 6.283), c: Math.random() < .25 ? '#cfe0ff' : '#fff4dc' };
    }).sort((a, b) => a.c < b.c ? -1 : 1);
    dust = Array.from({ length: 36 }, () => ({ x: rnd(0, W), y: rnd(0, H), vx: rnd(-.15, .15), vy: rnd(-.12, .12), r: rnd(1, 2.4), a: rnd(.2, .5), s: rnd(.4, 1.2), p: rnd(0, 6.283) }));
    dots = Array.from({ length: 34 }, () => ({ x: rnd(0, bw), y: rnd(0, bh), vx: rnd(-.12, .12), vy: -rnd(.08, .3), r: rnd(.8, 2), a: rnd(.25, .55), s: rnd(.6, 1.8), p: rnd(0, 6.283) }));
  }

  function drawSky(now) {
    const T = reduce ? 99 : (now - t0) / 1000;
    if (now - lastIn > 3000) { tx = Math.sin(T * .25) * .5; ty = Math.cos(T * .2) * .35; } // без касаний небо плывёт само
    px += (tx - px) * .05; py += (ty - py) * .05;
    g.clearRect(0, 0, W, H); let col = '';
    for (const s of stars) {
      const x = ((s.x * W + px * s.d * 26) % W + W) % W, y = ((s.y * H + py * s.d * 26) % H + H) % H;
      g.globalAlpha = s.a * (.55 + .45 * Math.sin(T * s.s + s.p));
      if (s.r > 1.3) g.drawImage(glow, x - s.r * 5, y - s.r * 5, s.r * 10, s.r * 10);
      else { if (s.c !== col) { col = s.c; g.fillStyle = col; } g.fillRect(x, y, s.r * 1.6, s.r * 1.6); }
    }
    for (const d of dust) { // плавные частицы
      d.x += d.vx; d.y += d.vy;
      if (d.x < -20) d.x = W + 20; if (d.x > W + 20) d.x = -20; if (d.y < -20) d.y = H + 20; if (d.y > H + 20) d.y = -20;
      g.globalAlpha = d.a * (.6 + .4 * Math.sin(T * d.s + d.p));
      g.drawImage(glow, d.x + px * 14 - d.r * 4, d.y + py * 14 - d.r * 4, d.r * 8, d.r * 8);
    }
    if (!reduce && now > nextShoot) { nextShoot = now + rnd(5000, 10000); shoot = { x: rnd(.2, 1) * W, y: rnd(0, .4) * H, vx: -rnd(5, 8), vy: rnd(2.5, 4), l: 1 }; }
    if (shoot) { g.globalAlpha = shoot.l; g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(shoot.x, shoot.y); g.lineTo(shoot.x - shoot.vx * 9, shoot.y - shoot.vy * 9); g.stroke(); shoot.x += shoot.vx; shoot.y += shoot.vy; if ((shoot.l -= .02) <= 0) shoot = null; }

    // созвездие: звёзды зажигаются по очереди, затем прорастают линии
    const cx = W / 2 + px * 30, cy = H / 2 + py * 30;
    const SX = C.ratio ? Math.min(W * .38, H * .34 * C.ratio) : W * .42, SY = C.ratio ? SX / C.ratio : H * .36; // пропорции фигуры не искажаются
    skyIn.style.transform = `translate(${px * 30}px,${py * 30}px)`;
    C.stars.forEach((s, i) => { const p = pos[i]; p.x = cx + s.x * SX; p.y = cy + s.y * SY; p.v = ease(cl((T - .6 - i * .5) / .8));
      if (!p.lit && p.v > .05 && T < 30) { p.lit = 1; window.Sfx && Sfx.play('chime', i); } p.h += ((hot === i ? 1 : 0) - p.h) * .12; });
    const segs = [];
    C.links.forEach(([a, b]) => { const lp = ease(cl((T - .8 - Math.max(a, b) * .5) / .9)); if (lp > 0) segs.push({ a, b, lp }); });
    g.lineCap = 'round'; g.globalAlpha = 1;
    const lines = hl => { g.beginPath(); for (const l of segs) { if ((hot === l.a || hot === l.b) !== hl) continue; const A = pos[l.a], B = pos[l.b]; g.moveTo(A.x, A.y); g.lineTo(A.x + (B.x - A.x) * l.lp, A.y + (B.y - A.y) * l.lp); } };
    lines(false); g.lineWidth = 5; g.strokeStyle = 'rgba(230,201,138,.09)'; g.stroke(); g.lineWidth = 1; g.strokeStyle = 'rgba(255,236,190,.55)'; g.stroke();
    lines(true); g.lineWidth = 7; g.strokeStyle = 'rgba(255,220,150,.18)'; g.stroke(); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,245,215,.95)'; g.stroke();
    segs.forEach((l, i) => { // огоньки, бегущие по линиям
      if (l.lp < 1) return; const u = (T * .16 + i * .31) % 1, A = pos[l.a], B = pos[l.b];
      g.globalAlpha = .9 * Math.sin(Math.PI * u); g.drawImage(glow, A.x + (B.x - A.x) * u - 9, A.y + (B.y - A.y) * u - 9, 18, 18);
    });
    C.stars.forEach((s, i) => {
      const p = pos[i]; if (p.v <= 0) return;
      const m = !!s.title, r = (m ? 3 : 1.9) * (1 + p.h * .6), sz = (m ? 54 : 30) * (1 + p.h * .5) * (.85 + .15 * Math.sin(T * 1.7 + i * 2)) * p.v;
      g.globalAlpha = p.v; g.drawImage(glow, p.x - sz / 2, p.y - sz / 2, sz, sz);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, r * p.v, 0, 6.283); g.fill();
      if (m && p.v === 1) { const q = (T * .5 + i * .2) % 1; g.globalAlpha = .35 * (1 - q); g.strokeStyle = '#ffe9b8'; g.lineWidth = 1; g.beginPath(); g.arc(p.x, p.y, 7 + q * 16, 0, 6.283); g.stroke(); } // «зовущая» рябь
    });
    g.globalAlpha = 1;
    if (!dateOn && T > 4.6) { dateOn = true; dateEl.classList.add('on'); } // дата проявляется, когда созвездие почти собрано
  }

  function drawBg(now) { // тихие частицы на остальных экранах + искры от касаний
    bx.clearRect(0, 0, bw, bh);
    for (const d of dots) {
      d.x += d.vx; d.y += d.vy; if (d.y < -10) { d.y = bh + 10; d.x = Math.random() * bw; } if (d.x < -10) d.x = bw + 10; if (d.x > bw + 10) d.x = -10;
      bx.globalAlpha = d.a * (.5 + .5 * Math.sin(now / 1000 * d.s + d.p)); bx.drawImage(glow, d.x - d.r * 4, d.y - d.r * 4, d.r * 8, d.r * 8);
    }
    for (let i = sparks.length; i--;) { const s = sparks[i]; s.x += s.vx; s.y += s.vy; s.vy += .06; s.vx *= .98; bx.globalAlpha = s.l; bx.drawImage(glow, s.x - 7, s.y - 7, 14, 14); if ((s.l -= .022) <= 0) sparks.splice(i, 1); }
  }
  const frame = now => { requestAnimationFrame(frame); run ? drawSky(now) : drawBg(now); };

  const near = (x, y) => { let b = -1, d = 900; pos.forEach((p, i) => { if (!C.stars[i].title || p.v < .8) return; const q = (p.x - x) ** 2 + (p.y - y) ** 2; if (q < d) { d = q; b = i; } }); return b; };
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointermove', e => { const [x, y] = at(e); tx = (x / W - .5) * 2; ty = (y / H - .5) * 2; lastIn = performance.now(); hot = near(x, y); cv.style.cursor = hot >= 0 ? 'pointer' : 'default'; });
  cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; lastIn = performance.now(); hot = near(...at(e)); });
  cv.addEventListener('pointerup', e => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 10) {
      const i = near(...at(e)); if (i >= 0) { const s = C.stars[i]; $('mImg').src = s.src || ''; $('mTitle').innerHTML = s.title + (s.date ? '<small>' + s.date + '</small>' : ''); $('mNote').textContent = s.note || ''; $('modal').classList.add('on'); }
    }
    down = null; if (e.pointerType === 'touch') hot = -1;
  });
  addEventListener('pointerdown', e => { if (run) return; for (let i = 0; i < 9; i++) { const a = rnd(0, 6.283), v = rnd(1, 3.2); sparks.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, l: 1 }); } });
  addEventListener('resize', resize);

  resize(); seed(); requestAnimationFrame(frame);
  return {
    start() { resize(); const n = performance.now(); t0 = t0 || n; nextShoot = n + 3000; lastIn = n; bx.clearRect(0, 0, bw, bh); run = true; },
    stop() { run = false; }
  };
})();
