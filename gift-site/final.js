/* final.js — «Последний конверт». Текст, фото и финальная фраза — DATA.final в data.js */
window.Final = (() => {
  const D = DATA.final, $ = id => document.getElementById(id), snd = (n, a) => window.Sfx && Sfx.play(n, a);
  const env = $('fenv'), paper = $('fpaper'), txt = $('fText'); let skip = false, built = false;
  $('flabel').textContent = D.label; $('fPhoto').src = D.photo || '';
  const ps = () => [...txt.children], fill = () => ps().forEach((p, i) => p.textContent = D.text[i]);
  function end(quiet) { // фото, затем финальная фраза
    fill(); $('fPhoto').classList.add('in');
    setTimeout(() => { $('fEnd').textContent = D.last; $('fEnd').hidden = $('fBack').hidden = false; paper.scrollTop = paper.scrollHeight; if (!quiet) { sparkles(50); snd('win'); } }, quiet ? 0 : 1600);
    if (!quiet) { S.finalDone = true; save(); }
  }
  async function write() {
    const p = ps();
    for (let i = 0; i < p.length && !skip; i++) for (const ch of D.text[i]) { if (skip) break; p[i].textContent += ch; paper.scrollTop = paper.scrollHeight; await new Promise(r => setTimeout(r, 42)); }
    end();
  }
  $('fseal').onclick = () => {
    if (env.classList.contains('open')) return; env.classList.add('open');
    setTimeout(() => { env.classList.add('gone'); $('fhint').hidden = true; }, 1100);
    setTimeout(() => { paper.classList.add('show'); snd('open'); write(); }, 1600);
  };
  paper.onclick = () => { skip = true; }; // тап по письму — дописать сразу
  return { enter() {
    if (!built) { built = true; txt.innerHTML = D.text.map(() => '<p></p>').join(''); }
    if (S.finalDone) { env.classList.add('open', 'gone'); $('fhint').hidden = true; paper.classList.add('show'); end(true); }
  } };
})();
