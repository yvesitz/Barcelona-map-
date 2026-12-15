(() => {
  'use strict';

  const ERAS = [
    { id: 'antike',     name: 'Antike & Frühmittelalter', c: '#92400e' },
    { id: 'mittelalter', name: 'Mittelalter',             c: '#7c3aed' },
    { id: 'neuzeit',    name: 'Frühe Neuzeit',            c: '#2563eb' },
    { id: 'j19',        name: '19. Jahrhundert',          c: '#0e7490' },
    { id: 'modernisme', name: 'Modernisme',               c: '#be185d' },
    { id: 'j20',        name: '20. Jahrhundert',          c: '#15803d' },
    { id: 'gegenwart',  name: 'Gegenwart',                c: '#c2410c' }
  ];
  const ERA = Object.fromEntries(ERAS.map(e => [e.id, e]));
  const $ = id => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let PLACES = [], byId = new Map(), markers = new Map();
  let map, cluster, myLayer = null, my = null;
  let sel = null, armed = false, query = '';
  const active = new Set(ERAS.map(e => e.id));

  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  fetch('data/places.json')
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(init)
    .catch(() => {
      $('list').innerHTML = '<li class="err">Die Daten konnten nicht geladen werden. Öffne die Seite über einen Webserver (siehe README).</li>';
    });

  function init(data) {
    PLACES = data;
    PLACES.forEach(p => { byId.set(p.id, p); p._s = norm([p.title, p.place, p.area, p.text].join(' ')); });

    map = L.map('map', { zoomControl: true, attributionControl: false }).setView([41.3874, 2.1686], 13);
    L.control.attribution({ prefix: '<a href="https://leafletjs.com">Leaflet</a>' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende'
    }).addTo(map);

    cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 36,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: c => L.divIcon({
        html: '<div>' + c.getChildCount() + '</div>',
        className: 'bcn-cluster',
        iconSize: [40, 40]
      })
    });
    map.addLayer(cluster);

    PLACES.forEach(p => {
      const m = L.marker([p.lat, p.lon], {
        icon: icon(p, false),
        title: p.id + '. ' + p.title,
        alt: p.id + '. ' + p.title,
        keyboard: true
      });
      m.on('click', () => select(p.id, true));
      markers.set(p.id, m);
    });

    buildChips();
    $('q').addEventListener('input', e => { query = norm(e.target.value.trim()); refresh(true); });
    $('btnAll').onclick = fitAll;
    $('btnLoc').onclick = locate;
    $('locBtn').onclick = locate;
    $('armBtn').onclick = toggleArm;
    $('clrBtn').onclick = clearMy;
    $('cardx').onclick = () => select(null);
    $('cAudio').addEventListener('error', () => { $('cAudio').hidden = true; });
    $('cPrev').onclick = () => step(-1);
    $('cNext').onclick = () => step(1);
    $('cCopy').onclick = copyCoord;
    map.on('click', onMapClick);
    addEventListener('hashchange', fromHash);

    refresh(false);
    fitAll();
    fromHash();
  }

  function icon(p, isSel) {
    return L.divIcon({
      className: 'pin-icon',
      html: '<span class="pin' + (isSel ? ' sel' : '') + '" style="--c:' + ERA[p.era].c + '">' + p.id + '</span>',
      iconSize: [30, 30],
      iconAnchor: [15, 15]
    });
  }

  function buildChips() {
    const box = $('chips');
    ERAS.forEach(e => {
      const n = PLACES.filter(p => p.era === e.id).length;
      const b = document.createElement('button');
      b.className = 'chip';
      b.type = 'button';
      b.setAttribute('aria-pressed', 'true');
      b.innerHTML = '<i style="background:' + e.c + '"></i>' + e.name + ' <b>' + n + '</b>';
      b.onclick = () => {
        active.has(e.id) ? active.delete(e.id) : active.add(e.id);
        b.setAttribute('aria-pressed', String(active.has(e.id)));
        refresh(true);
      };
      box.appendChild(b);
    });
  }

  const visible = () => PLACES.filter(p => active.has(p.era) && (!query || p._s.includes(query)));

  function refresh(refit) {
    const v = visible();
    cluster.clearLayers();
    cluster.addLayers(v.map(p => markers.get(p.id)));
    if (sel && !v.some(p => p.id === sel)) select(null);
    $('count').textContent = v.length + ' von ' + PLACES.length + ' Orten';
    renderList(v);
    if (refit && v.length) fitAll();
  }

  function fitAll() {
    const v = visible();
    if (!v.length) return;
    const pts = v.map(p => [p.lat, p.lon]);
    if (my) pts.push([my.lat, my.lon]);
    map.fitBounds(L.latLngBounds(pts).pad(0.08), { animate: !reduce, maxZoom: 16 });
  }

  /* ---------- Entfernung ---------- */
  function hav(a, b, c, d) {
    const R = 6371000, t = Math.PI / 180, dl = (c - a) * t, dn = (d - b) * t;
    const q = Math.sin(dl / 2) ** 2 + Math.cos(a * t) * Math.cos(c * t) * Math.sin(dn / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(q));
  }
  const dm = p => hav(my.lat, my.lon, p.lat, p.lon);
  function dist(p) {
    const m = dm(p);
    return m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
  }

  /* ---------- Liste ---------- */
  function renderList(v) {
    v = v || visible();
    const ul = $('list');
    ul.innerHTML = '';
    if (!v.length) {
      ul.innerHTML = '<li class="err">Keine Orte für diese Auswahl.</li>';
      return;
    }
    const arr = my ? v.slice().sort((a, b) => dm(a) - dm(b)) : v;
    arr.forEach(p => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.id = p.id;
      b.setAttribute('aria-current', String(p.id === sel));
      b.innerHTML = '<span class="num" style="background:' + ERA[p.era].c + '">' + p.id + '</span>' +
        '<span class="t"><b></b><span></span></span>' + (my ? '<span class="d">' + dist(p) + '</span>' : '');
      b.querySelector('b').textContent = p.title;
      b.querySelector('.t span').textContent = p.place + ' · ' + p.area;
      b.onclick = () => {
        select(p.id, true);
        if (matchMedia('(max-width: 860px)').matches) {
          $('map').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        }
      };
      li.appendChild(b);
      ul.appendChild(li);
    });
  }

  /* ---------- Auswahl & Karte ---------- */
  function setAudio(id) {
    const a = $('cAudio');
    a.pause();
    a.hidden = false;
    a.src = 'audio/ort-' + id + '.mp3';
  }

  function select(id, fly) {
    if (sel != null && markers.has(sel)) {
      const old = markers.get(sel);
      old.setIcon(icon(byId.get(sel), false));
      old.setZIndexOffset(0);
    }
    sel = id;
    document.querySelectorAll('#list button').forEach(b => b.setAttribute('aria-current', String(+b.dataset.id === id)));
    const card = $('card');
    if (id == null) {
      $('cAudio').pause();
      card.hidden = true;
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      return;
    }
    const p = byId.get(id);
    const m = markers.get(id);
    m.setIcon(icon(p, true));
    m.setZIndexOffset(1000);

    $('cTitle').textContent = p.id + '. ' + p.title;
    const nm = $('cNum');
    nm.textContent = p.id;
    nm.style.background = ERA[p.era].c;
    $('cMeta').textContent = ERA[p.era].name + ' · ' + p.place + ', ' + p.area + (my ? ' · ' + dist(p) : '');
    $('cText').textContent = p.text;
    setAudio(p.id);
    const co = p.lat.toFixed(5) + ', ' + p.lon.toFixed(5);
    $('cCoord').textContent = co;
    $('cCopy').textContent = 'Kopieren';
    $('cCopy').dataset.v = co;
    $('cOsm').href = 'https://www.openstreetmap.org/?mlat=' + p.lat + '&mlon=' + p.lon + '#map=18/' + p.lat + '/' + p.lon;
    $('cGmaps').href = 'https://www.google.com/maps/dir/?api=1&destination=' + p.lat + ',' + p.lon;
    card.hidden = false;
    card.scrollTop = 0;
    history.replaceState(null, '', '#ort-' + id);

    if (fly) {
      const z = Math.max(map.getZoom(), 16);
      const pt = map.project([p.lat, p.lon], z).add([0, map.getSize().y * 0.16]);
      map.flyTo(map.unproject(pt, z), z, { animate: !reduce, duration: 0.7 });
      map.once('moveend', () => {
        if (sel === id && cluster.getVisibleParent(m) !== m) cluster.zoomToShowLayer(m, () => {});
      });
    }
  }

  function step(dir) {
    const v = visible();
    if (!v.length) return;
    const i = v.findIndex(p => p.id === sel);
    const n = v[(i + dir + v.length) % v.length];
    select(n.id, true);
  }

  function fromHash() {
    const m = location.hash.match(/^#ort-(\d+)$/);
    if (m && byId.has(+m[1]) && +m[1] !== sel) {
      const p = byId.get(+m[1]);
      if (!active.has(p.era) || (query && !p._s.includes(query))) {
        active.add(p.era); query = ''; $('q').value = '';
        document.querySelectorAll('.chip').forEach((c, i) => c.setAttribute('aria-pressed', String(active.has(ERAS[i].id))));
        refresh(false);
      }
      select(+m[1], true);
    }
  }

  async function copyCoord() {
    const b = $('cCopy');
    try {
      await navigator.clipboard.writeText(b.dataset.v);
      b.textContent = 'Kopiert ✓';
    } catch (e) {
      const r = document.createRange();
      r.selectNodeContents($('cCoord'));
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
      b.textContent = 'Markiert, bitte kopieren';
    }
  }

  /* ---------- Standort ---------- */
  const note = t => { $('posNote').textContent = t; };

  function locate() {
    if (!('geolocation' in navigator)) {
      note('Dein Browser bietet keine Standortabfrage. Setze deinen Punkt stattdessen auf der Karte.');
      return;
    }
    note('Standort wird ermittelt …');
    navigator.geolocation.getCurrentPosition(
      pos => setMy(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
      err => {
        note(err.code === 1
          ? 'Standortzugriff abgelehnt. Erlaube ihn in den Browser-Einstellungen oder setze deinen Punkt auf der Karte.'
          : err.code === 3
            ? 'Die Standortabfrage hat zu lange gedauert. Bitte erneut versuchen.'
            : 'Standort nicht verfügbar. Setze deinen Punkt auf der Karte.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  }

  function setMy(lat, lon, acc) {
    my = { lat, lon };
    if (myLayer) map.removeLayer(myLayer);
    const parts = [];
    if (acc && acc > 15) parts.push(L.circle([lat, lon], { radius: acc, color: '#0b5cff', weight: 1, fillOpacity: 0.12, interactive: false }));
    parts.push(L.circleMarker([lat, lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#0b5cff', fillOpacity: 1 }).bindTooltip('Du bist hier'));
    myLayer = L.layerGroup(parts).addTo(map);
    armed = false;
    $('armBtn').setAttribute('aria-pressed', 'false');
    $('map').classList.remove('armed');
    $('clrBtn').hidden = false;
    const v = visible().slice().sort((a, b) => dm(a) - dm(b));
    if (v.length) {
      note('Nächster Ort: ' + v[0].title + ' (' + dist(v[0]) + '). Die Liste ist nach Entfernung sortiert.');
      if (dm(v[0]) < 6000) map.fitBounds(L.latLngBounds([[lat, lon], [v[0].lat, v[0].lon]]).pad(0.5), { animate: !reduce, maxZoom: 17 });
    } else {
      note('Standort gesetzt.');
    }
    renderList();
    if (sel != null) select(sel, false);
  }

  function clearMy() {
    my = null;
    if (myLayer) { map.removeLayer(myLayer); myLayer = null; }
    $('clrBtn').hidden = true;
    note('Standort entfernt. Die Liste ist wieder chronologisch.');
    renderList();
    if (sel != null) select(sel, false);
  }

  function toggleArm() {
    armed = !armed;
    $('armBtn').setAttribute('aria-pressed', String(armed));
    $('map').classList.toggle('armed', armed);
    if (armed) note('Tippe jetzt auf die Karte, um deinen Punkt zu setzen.');
  }

  function onMapClick(e) {
    if (armed) setMy(e.latlng.lat, e.latlng.lng, 0);
  }
})();
