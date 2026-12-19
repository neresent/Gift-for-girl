/* time.js — точное московское время: серверное UTC + монотонный таймер браузера */
const TimeSync = (() => {
  const { DateTime, Duration } = luxon;
  const ZONE = 'Europe/Moscow';
  const TARGET = DateTime.fromISO('2027-01-01T00:00:00', { zone: ZONE }); // 2027-01-01T00:00:00+03:00
  // Просмотр закрытого сайта: ?key=СЕКРЕТ (сразу открыт) или ?key=СЕКРЕТ&at=2026-12-31T23:59:50 (имитация московского времени)
  const PREVIEW_KEY = 'pv-8f3k2q'; // замени на своё слово
  const Q = new URLSearchParams(location.search);
  const PREVIEW = Q.get('key') === PREVIEW_KEY;
  const TEST_NOW = PREVIEW ? (Q.get('at') || '2027-01-01T00:00:00') : null;
  // Источники UTC по приоритету; каждый возвращает мс от эпохи
  const SOURCES = [
    { url: 'https://worldtimeapi.org/api/timezone/Etc/UTC', parse: async r => DateTime.fromISO((await r.json()).utc_datetime, { setZone: true }).toMillis() },
    { url: 'https://timeapi.io/api/time/current/zone?timeZone=UTC', parse: async r => DateTime.fromISO((await r.json()).dateTime, { zone: 'utc' }).toMillis() },
    // запасной: заголовок Date от сервера, где лежит сайт (точность ±0.5 с)
    { url: location.href.split('#')[0], opts: { method: 'HEAD' }, res: 500, parse: async r => Date.parse(r.headers.get('Date')) + 500 + 1000 * (+r.headers.get('Age') || 0) }
  ];
  let anchor = null, status = 'syncing', cb = () => {};
  const setStatus = s => { if (s !== status) { status = s; cb(s); } };
  const nowMs = () => anchor.ms + (performance.now() - anchor.perf); // монотонно, часы устройства не нужны
  const left = () => TARGET.toMillis() - nowMs();

  async function probe(s) { // один замер: время сервера + оценка погрешности (половина RTT)
    const c = new AbortController(), to = setTimeout(() => c.abort(), 4000);
    try {
      const t0 = performance.now();
      const r = await fetch(s.url, { cache: 'no-store', signal: c.signal, ...s.opts });
      const t1 = performance.now();
      if (!r.ok) return null;
      const ms = await s.parse(r);
      return isFinite(ms) ? { ms: ms + (t1 - t0) / 2, perf: t1, err: (t1 - t0) / 2 + (s.res || 0), src: new URL(s.url).host } : null;
    } catch (e) { return null; } finally { clearTimeout(to); }
  }
  async function sync() {
    if (TEST_NOW) { anchor = anchor || { ms: DateTime.fromISO(TEST_NOW, { zone: ZONE }).toMillis(), perf: performance.now(), err: 0, src: 'тест' }; return setStatus('ok'); }
    let best = null; // до 3 замеров на источник, оставляем самый быстрый — у него наименьшая погрешность
    for (const s of SOURCES) {
      for (let k = 0; k < 3 && !(best && best.err < 150); k++) { const x = await probe(s); if (!x) break; if (!best || x.err < best.err) best = x; }
      if (best && best.err < 400) break;
    }
    if (best && (!anchor || best.err < 1500)) { anchor = best; return setStatus('ok'); }
    setStatus(!anchor ? 'error' : performance.now() - anchor.perf < 600000 ? 'ok' : 'stale');
  }
  const loop = () => setTimeout(async () => {
    await sync();
    if (!anchor || left() > -60000) loop();
  }, status !== 'ok' ? 5000 : left() < 120000 ? 15000 : 120000);

  document.addEventListener('visibilitychange', () => !document.hidden && sync());
  addEventListener('online', sync);

  return {
    start: async onStatus => { cb = onStatus; await sync(); loop(); },
    get status() { return status; },
    preview: PREVIEW,
    info: () => anchor && { src: anchor.src, err: Math.round(anchor.err), skew: Math.round(nowMs() - Date.now()) },
    msToNext: () => anchor ? 1000 - (nowMs() % 1000) : null, // до смены секунды
    now: () => anchor ? DateTime.fromMillis(nowMs(), { zone: ZONE }) : null,
    remaining() {
      if (!anchor) return null; // времени нет — ничего не показываем
      const ms = left();
      if (ms <= 0) return { reached: true };
      return { reached: false, ...Duration.fromObject({ seconds: Math.ceil(ms / 1000) }).shiftTo('days', 'hours', 'minutes', 'seconds').toObject() };
    }
  };
})();
