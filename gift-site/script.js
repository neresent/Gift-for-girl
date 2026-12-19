/* script.js — сцены, отсчёт, письмо, альбом, карточки */
const T = DATA.texts, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const PV = window.luxon && TimeSync.preview, DBG = /[?&]debug\b/.test(location.search), KEY = PV ? 'gift_state_preview' : 'gift_state_v1', pad = n => String(n).padStart(2, '0');
if (PV && /[?&]reset\b/.test(location.search)) { try { localStorage.removeItem(KEY); } catch (e) {} }
let S = {}; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
$$('[data-t]').forEach(e => e.textContent = T[e.dataset.t]);

/* ---- сцены ---- */
let cur = 'count', launched = false, storyInit = false;
function go(name) {
  cur = name;
  $$('.scene').forEach(s => s.classList.toggle('active', s.id === 's-' + name));
  $('#nav').classList.toggle('on', !['count', 'launch', 'hub', 'film', 'final', 'reward'].includes(name));
  $$('#nav button').forEach(b => b.classList.toggle('cur', b.dataset.go === name));
  const nv = $('#nav'), cb = $('#nav .cur'); if (cb) nv.scrollTo({ left: cb.offsetLeft - (nv.clientWidth - cb.offsetWidth) / 2, behavior: 'smooth' });
  if (launched) { S.scene = name; if (name !== 'hub') S.seen = [...new Set([...(S.seen || []), name])]; save(); }
  if (name === 'letter') initLetter();
  if (window.Sky) name === 'sky' ? Sky.start() : Sky.stop();
  if (window.Film) name === 'film' ? Film.start() : Film.stop();
  if (window.Maps && name === 'map') Maps.open();
  if (name === 'hub') { drawHub(); sparkles(14); $('#s-hub').scrollTop = 0; preload(); }
  if (window.Player) ['film', 'reward'].includes(name) ? Player.duck() : Player.restore();
  if (name === 'secret' && window.Secret) Secret.enter();
  if (name === 'final' && window.Final) Final.enter();
  if (window.Secret) name === 'reward' ? Secret.reward() : Secret.stopReward();
  if (window.Sfx) { Sfx.play('nav'); $('#snd').hidden = ['count', 'launch'].includes(name); }
  if (name === 'story' && !storyInit) { storyInit = true; $$('.pol').forEach(p => io.observe(p)); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });

function sparkles(n) {
  const ch = ['✦', '♥', '·', '✧'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('span'); p.className = 'sp'; p.textContent = ch[i % 4];
    p.style.cssText = `left:${Math.random() * 100}%;--s:${12 + Math.random() * 20}px;--d:${6 + Math.random() * 7}s;animation-delay:${Math.random() * 3}s;color:${i % 3 ? '#e6c98a' : '#e0606c'}`;
    $('#fx').appendChild(p); setTimeout(() => p.remove(), 16000);
  }
}

/* ---- отсчёт и автозапуск ---- */
const nums = $$('#timer b'), syncEl = $('#sync');
let timerId, sawCountdown = false;
function showSync() {
  const st = TimeSync.status, n = TimeSync.now();
  syncEl.textContent = st === 'error' ? T.syncError : !n ? T.syncing : st === 'stale' ? T.syncStale : 'Москва · ' + n.toFormat('dd.MM.yyyy HH:mm:ss');
  syncEl.classList.toggle('bad', st === 'error' || st === 'stale');
}
function launch(live) {
  if (launched) return; launched = true; clearTimeout(timerId);
  // дата проверена по серверному времени; localStorage лишь возвращает на последний экран
  const sc = ['film', 'secret', 'reward'].includes(S.scene) ? 'hub' : S.scene;
  if (['letter', 'story', 'reasons', 'sky', 'hub', 'map', 'final', 'launch'].includes(sc)) return go(sc);
  go('launch'); sparkles(live ? 60 : 30); window.Sfx && Sfx.play('launch');
}
function tick() {
  if (launched) return;
  const r = TimeSync.remaining(); showSync();
  if (!r) return nums.forEach(b => b.textContent = '--');
  if (r.reached) return launch(sawCountdown);
  sawCountdown = true;
  [r.days, r.hours, r.minutes, r.seconds].forEach((v, i) => nums[i].textContent = pad(v));
}
function loop() { tick(); if (!launched) timerId = setTimeout(loop, (TimeSync.msToNext() ?? 250) + 15); } // секунды меняются ровно по настоящему времени
if (!window.luxon) { syncEl.textContent = T.syncError; syncEl.classList.add('bad'); }
else { TimeSync.start(tick); loop(); sparkles(12); setInterval(() => cur === 'count' && sparkles(8), 9000); }

/* ---- письмо ---- */
const paper = $('#paper'), env = $('#env'); let skip = false;
const fillLetter = () => $$('#letterText p').forEach((p, i) => p.textContent = DATA.letter[i]);
function initLetter() {
  if ($('#letterText').childElementCount) return;
  $('#letterText').innerHTML = DATA.letter.map(() => '<p></p>').join('');
  if (S.letterDone) { fillLetter(); env.classList.add('open', 'gone'); $('#hint').hidden = true; paper.classList.add('show', 'done'); }
}
async function write() {
  const ps = $$('#letterText p');
  for (let i = 0; i < ps.length && !skip; i++) for (const ch of DATA.letter[i]) {
    if (skip) break; ps[i].textContent += ch; paper.scrollTop = paper.scrollHeight;
    await new Promise(r => setTimeout(r, 38));
  }
  fillLetter(); paper.classList.add('done'); S.letterDone = true; save();
}
$('#seal').onclick = () => {
  if (env.classList.contains('open')) return;
  env.classList.add('open');
  setTimeout(() => { env.classList.add('gone'); $('#hint').hidden = true; }, 1100);
  setTimeout(() => { paper.classList.add('show'); window.Sfx && Sfx.play('open'); write(); }, 1600);
};
paper.onclick = () => skip = true; // тап по письму — дописать сразу

/* ---- альбом ---- */
const rots = [-4, 3, -2.5, 4, -3, 2];
$('#album').innerHTML = DATA.photos.map((p, i) => `<button class="pol ${p.size || 'm'}" style="--r:${rots[i % 6]}deg" data-i="${i}"><img src="${p.src}" alt="" loading="lazy"><span>${p.title}</span></button>`).join('');
const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))), { threshold: .15 });
const modal = $('#modal'), closeModal = () => modal.classList.remove('on');
$('#album').onclick = e => {
  const b = e.target.closest('.pol'); if (!b) return; const p = DATA.photos[b.dataset.i];
  $('#mImg').src = p.src; $('#mTitle').innerHTML = p.title + (p.date ? '<small>' + p.date + '</small>' : ''); $('#mNote').textContent = p.note || '';
  modal.classList.add('on');
};
$('#mClose').onclick = closeModal; modal.onclick = e => e.target === modal && closeModal();
addEventListener('keydown', e => e.key === 'Escape' && closeModal());

/* ---- 100 причин ---- */
const flipped = new Set(S.flipped || []), upd = () => $('#count').textContent = `${T.opened}: ${flipped.size} / 100`;
$('#grid').innerHTML = DATA.reasons.slice(0, 100).map((r, i) => `<button class="card${flipped.has(i) ? ' f' : ''}" data-i="${i}"><div class="in8"><div class="fc">${i + 1}</div><div class="bk" style="font-size:${r.length > 70 ? 14 : r.length > 45 ? 16 : 18}px">${r}</div></div></button>`).join('');
$('#grid').onclick = e => {
  const c = e.target.closest('.card'); if (!c) return; const i = +c.dataset.i;
  c.classList.toggle('f'); c.classList.contains('f') ? flipped.add(i) : flipped.delete(i);
  S.flipped = [...flipped]; save(); upd();
};
upd();

/* ---- режим просмотра и отладка (?key=… / ?debug) ---- */
if (PV || DBG) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:6px;bottom:2px;z-index:30;font:11px/1.3 monospace;background:#000b;color:#9f9;padding:4px 6px;border-radius:6px;pointer-events:none';
  document.body.appendChild(d);
  setInterval(() => { const i = window.luxon && TimeSync.info(); d.textContent = (PV ? 'ПРЕВЬЮ · ' : '') + (i ? `${i.src} ±${i.err}мс · к часам телефона ${i.skew}мс` : 'нет времени'); }, 500);
}

/* ---- главный экран ---- */
function drawHub() {
  const seen = S.seen || [], all = DATA.hub.every(h => seen.includes(h.go)), F = DATA.texts, n = DATA.hub.length;
  $('#hubGrid').innerHTML = DATA.hub.map((h, i) => `<button class="hc${seen.includes(h.go) ? ' seen' : ''}" style="--i:${i}" data-go="${h.go}"><i>${h.icon}</i><b>${h.title}</b><small>${h.sub}</small></button>`).join('')
    + (all ? `<button class="hc last" style="--i:${n}" data-go="final"><i>\u2709\uFE0E</i><b>${F.finalCard}</b><small>${F.finalSub}</small></button>`
           : `<div class="hc last locked" style="--i:${n}"><i>\u25CB</i><b>${F.finalCard}</b><small>${F.finalLocked}</small></div>`);
  if (all && !S.finalUnlocked) { S.finalUnlocked = true; save(); window.Sfx && Sfx.play('chime', 5); } // «Последнее письмо» открылось
}

/* ---- мелочи: картинки подгружаются заранее, чтобы разделы открывались без «прыжков» ---- */
let preloaded = false;
function preload() {
  if (preloaded) return; preloaded = true;
  setTimeout(() => {
    const D = DATA, list = [...D.photos.map(p => p.src), ...D.constellation.stars.map(s => s.src), ...D.places.map(p => p.src), ...D.film.frames.map(f => f.src), D.final.photo, D.secret.video.poster, ...D.tracks.map(t => t.cover)];
    list.filter(Boolean).forEach(src => { new Image().src = src; });
  }, 2500);
}
