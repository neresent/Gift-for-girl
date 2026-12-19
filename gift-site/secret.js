/* secret.js — секретная страница: звезда-ключ, церемония, послание, проверка фото раскраски */
window.Secret = (() => {
  const D = DATA.secret, C = D.coloring, $ = id => document.getElementById(id), snd = (n, a) => window.Sfx && Sfx.play(n, a);
  const star = $('secStar'), veil = $('veil'); let taps = 0, tt = 0, built = false;
  const dbg = () => (window.luxon && TimeSync.preview) || /[?&]debug\b/.test(location.search);
  $('scEye').textContent = D.eyebrow; $('scTitle').textContent = D.title; 
  $('colBtnT').textContent = C.button;

  /* --- обнаружение: несколько нажатий на звезду --- */
  star.onclick = () => {
    if (S.secretFound) return go('secret');
    clearTimeout(tt); tt = setTimeout(() => { taps = 0; star.style.setProperty('--g', 0); }, 2200);
    taps++; star.style.setProperty('--g', taps); snd('chime', taps);
    if (taps < 3) return;
    taps = 0; veil.classList.add('on'); snd('secret'); // экран темнеет, звезда разгорается, появляется надпись
    setTimeout(() => { go('secret'); S.secretFound = true; save(); }, 4200); // страница раскрывается изнутри звезды
    setTimeout(() => veil.classList.remove('on'), 6400);
  };

  /* --- страница: текст проявляется по словам --- */
  function enter() {
    const m = $('scMsg');
    if (!built) { built = true; let k = 0; m.innerHTML = D.message.map(p => '<p>' + p.split(' ').map(w => `<span class="w" style="--k:${k++}">${w}</span>`).join(' ') + '</p>').join(''); }
    m.classList.remove('show'); void m.offsetWidth; m.classList.add('show');
    if (S.coloringDone) done(true);
  }
  function done(quiet) {
    $('colRes').className = 'ok'; $('colRes').textContent = C.ok + ' ' + C.reward;
    $('rwBtn').hidden = false;
    if (!quiet) { sparkles(60); snd('win'); S.coloringDone = true; save(); setTimeout(() => cur === 'secret' && go('reward'), 2400); } // после успеха открывается экран с видео
  }

  /* --- проверка фото раскраски (всё в браузере, фото никуда не отправляется) ---
     1) структура: карта «плотности линий» 16×16 сравнивается с оригиналом (корреляция), перебираются 27 вариантов кадрирования;
     2) раскрашенность: доля заметно цветных пикселей — у чёрно-белого листа она около нуля. */
  const G = 16, R = 128;
  const load = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
  function vec(im, r) {
    const c = document.createElement('canvas'); c.width = c.height = R; const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, r[0], r[1], r[2], r[3], 0, 0, R, R);
    const d = x.getImageData(0, 0, R, R).data, gr = new Float32Array(R * R), v = new Float32Array(G * G); let col = 0;
    for (let i = 0; i < R * R; i++) { const a = d[i * 4], b = d[i * 4 + 1], c2 = d[i * 4 + 2], mx = Math.max(a, b, c2), mn = Math.min(a, b, c2); gr[i] = .3 * a + .59 * b + .11 * c2; if (mx > 50 && (mx - mn) / mx > .28) col++; }
    const s = R / G;
    for (let y = 1; y < R - 1; y++) for (let k = 1; k < R - 1; k++) { const i = y * R + k; v[((y / s) | 0) * G + ((k / s) | 0)] += Math.abs(gr[i + 1] - gr[i - 1]) + Math.abs(gr[i + R] - gr[i - R]); }
    return { v, color: col / (R * R) };
  }
  function corr(a, b) {
    const n = a.length; let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n;
    let s = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { const p = a[i] - ma, q = b[i] - mb; s += p * q; sa += p * p; sb += q * q; }
    return s / Math.sqrt(sa * sb || 1);
  }
  async function check(file) {
    const im = await load(URL.createObjectURL(file)); let ref = null;
    if (C.reference) { try { ref = await load(C.reference); } catch (e) {} }
    const w = im.naturalWidth, h = im.naturalHeight, ra = ref ? ref.naturalWidth / ref.naturalHeight : 1;
    const rv = ref ? vec(ref, [0, 0, ref.naturalWidth, ref.naturalHeight]).v : null; let best = { m: -1, c: 0 };
    for (const s of rv ? [1, .88, .76] : [1]) {
      const cw = Math.min(w, h * ra) * s, ch = cw / ra;
      for (const fx of rv ? [0, .5, 1] : [.5]) for (const fy of rv ? [0, .5, 1] : [.5]) {
        const q = vec(im, [(w - cw) * fx, (h - ch) * fy, cw, ch]), m = rv ? corr(q.v, rv) : 1; if (m > best.m) best = { m, c: q.color };
      }
    }
    return { match: best.m, color: best.c, ref: !!rv, ok: best.m >= C.minMatch && best.c >= C.minColor };
  }
  $('colBtn').onclick = () => $('colFile').click();
  $('colFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; const res = $('colRes'); res.className = ''; res.textContent = 'Смотрю на твою раскраску…';
    $('colPrev').src = URL.createObjectURL(f); $('colPrev').hidden = false;
    let r; try { r = await check(f); } catch (er) { res.textContent = 'Не получилось открыть фото. Попробуй другое.'; return; }
    const info = dbg() ? ` [совпадение ${r.match.toFixed(2)}, цвет ${r.color.toFixed(2)}${r.ref ? '' : ', без образца'}]` : '';
    if (r.ok) { done(); res.textContent += info; } else { res.className = 'no'; res.textContent = C.fail + info; }
    e.target.value = '';
  };

  /* --- награда: экран с видео (DATA.secret.video) --- */
  const V = D.video || {}, vid = $('rwVideo');
  $('rwEye').textContent = V.eyebrow || ''; $('rwTitle').textContent = V.title || ''; $('rwCap').textContent = V.caption || '';
  if (V.poster) vid.poster = V.poster;
  const none = () => { $('rwWrap').hidden = true; $('rwCap').textContent = 'Здесь появится видео: положи файл в assets/ и укажи путь в data.js (DATA.secret.video.src).'; };
  if (V.src) { vid.src = V.src; vid.onerror = none; } else none();
  return {
    enter,
    reward() { if (V.src) setTimeout(() => cur === 'reward' && vid.play().catch(() => {}), 900); },
    stopReward() { vid.pause(); }
  };
})();
