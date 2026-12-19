/* map.js — «Карта воспоминаний». Точки — DATA.places.
   Основная карта: векторная OpenFreeMap (MapLibre GL) — весь мир, без ключа; перекрашена в тёмную палитру сайта, с 3D-зданиями и наклоном камеры.
   Если в DATA.mapKey вписан ключ CARTO — тёмная карта CARTO. Запасной вариант без WebGL — OpenStreetMap, затемнённый фильтром. */
window.Maps = (() => {
  const $ = id => document.getElementById(id), snd = (n, a) => window.Sfx && Sfx.play(n, a);
  let map = null, gl = false, started = false;
  const card = p => { $('mImg').src = p.src || ''; $('mTitle').innerHTML = p.title + (p.date ? '<small>' + p.date + '</small>' : ''); $('mNote').textContent = p.note || ''; $('modal').classList.add('on'); };
  const C = { bg: '#0d0b16', land: '#120f1e', water: '#0a1424', park: '#0f1a1a', build: '#1a1628', text: '#e8dcc0' };

  function darken(st) { // перекрашиваем готовый стиль OpenFreeMap в палитру сайта
    const src = Object.keys(st.sources).find(k => st.sources[k].type === 'vector');
    st.layers.forEach(l => {
      const k = (l.id + ' ' + (l['source-layer'] || '')).toLowerCase(), p = (l.paint = l.paint || {}), y = (l.layout = l.layout || {});
      if (l.type === 'background') p['background-color'] = C.bg;
      else if (l.type === 'fill') {
        p['fill-color'] = /water/.test(k) ? C.water : /park|wood|forest|grass|green|garden|landcover|nature|sand|golf|pitch|cemetery/.test(k) ? C.park : /building/.test(k) ? C.build : /aeroway|airport|runway/.test(k) ? '#17132a' : C.land;
        p['fill-outline-color'] = 'rgba(0,0,0,0)'; delete p['fill-pattern'];
      } else if (l.type === 'line') {
        p['line-color'] = /casing/.test(k) ? C.bg : /water/.test(k) ? '#0f2038' : /boundary|admin/.test(k) ? '#3a3350' : /rail|transit|subway|tram/.test(k) ? '#2a2438'
          : /motorway|trunk|primary/.test(k) ? '#8a7340' : /secondary|tertiary/.test(k) ? '#4f4566' : '#2c2640'; // магистрали — золотом
        delete p['line-pattern'];
      } else if (l.type === 'symbol') {
        if (/poi|housenumber|shield|oneway|airport|aeroway|peak|station|rail|transit/.test(k)) { y.visibility = 'none'; return; }
        p['text-color'] = /water/.test(k) ? '#5e7ca3' : /country|state|continent/.test(k) ? '#c9a45c' : C.text; p['text-halo-color'] = C.bg; p['text-halo-width'] = 1.3;
        if (y['text-field']) y['text-field'] = ['coalesce', ['get', 'name:ru'], ['get', 'name']]; // по-русски, где есть в данных
      }
    });
    if (src) { // 3D-здания при приближении
      const i = st.layers.findIndex(l => l.type === 'symbol');
      st.layers.splice(i < 0 ? st.layers.length : i, 0, { id: 'bld3d', type: 'fill-extrusion', source: src, 'source-layer': 'building', minzoom: 14.5, paint: {
        'fill-extrusion-color': '#251f38', 'fill-extrusion-opacity': .92,
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 16, ['coalesce', ['get', 'render_height'], 8]],
        'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 16, ['coalesce', ['get', 'render_min_height'], 0]] } });
    }
    return st;
  }

  async function initGL() {
    if (!window.maplibregl) throw 0;
    const st = darken(await (await fetch('https://tiles.openfreemap.org/styles/positron')).json());
    map = new maplibregl.Map({ container: 'map', style: st, center: [37.62, 55.75], zoom: 10, attributionControl: false, maxPitch: 70 });
    gl = true; map.addControl(new maplibregl.AttributionControl({ compact: false }), 'top-left');
    const b = new maplibregl.LngLatBounds();
    DATA.places.forEach(p => {
      b.extend([p.lng, p.lat]); const el = document.createElement('div'); el.className = 'gpin';
      el.onclick = e => { e.stopPropagation(); snd('chime', 3); map.flyTo({ center: [p.lng, p.lat], zoom: 16, pitch: 55, bearing: -25, duration: 2400, essential: true }); setTimeout(() => card(p), 2300); };
      new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map);
    });
    $('mapAll').onclick = () => map.fitBounds(b, { padding: 70, pitch: 0, bearing: 0, duration: 1600, maxZoom: 15 });
    map.fitBounds(b, { padding: 70, duration: 0, maxZoom: 15 });
  }

  function initLeaflet() { // ключ CARTO или запасной вариант
    map = L.map('map', { zoomControl: false, attributionControl: false }); gl = false;
    L.control.attribution({ position: 'topleft', prefix: false }).addTo(map);
    const K = DATA.mapKey;
    L.tileLayer(K ? 'https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png?key=' + K : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      { maxZoom: 19, className: K ? '' : 'osm-dark', attribution: K ? '© OpenStreetMap contributors, © CARTO' : '© OpenStreetMap contributors' }).addTo(map);
    const pts = DATA.places.map(p => [p.lat, p.lng]), all = () => map.flyToBounds(pts, { padding: [60, 60], duration: 1.2 });
    DATA.places.forEach(p => L.marker([p.lat, p.lng], { icon: L.divIcon({ className: 'pin', html: '<i></i>', iconSize: [0, 0] }) }).addTo(map)
      .on('click', () => { snd('chime', 3); map.flyTo([p.lat, p.lng], 15, { duration: 1.4 }); setTimeout(() => card(p), 1300); }));
    $('mapAll').onclick = all; map.fitBounds(pts, { padding: [60, 60] });
  }

  return { open() {
    if (!started) {
      started = true;
      if (DATA.mapKey && window.L) initLeaflet();
      else initGL().catch(() => { map = null; gl = false; if (window.L) initLeaflet(); });
    }
    setTimeout(() => { if (map) gl ? map.resize() : map.invalidateSize(); }, 900);
  } };
})();
