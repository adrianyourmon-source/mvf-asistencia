// Mapa pequeño: foto de satélite (Esri) o calles con nombres (OpenStreetMap). Se arrastra, se acerca y lleva puntos de colores.
// Sin internet quedan los puntos. Si se cambia de proveedor, hay que autorizar su dirección en MainActivity.java.
window.MVFMapa = (() => {
const VISTAS = {
  foto: { nombre: 'Satélite', url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?blankTile=false`, credito: '© Esri, Vantor, Earthstar Geographics, OpenStreetMap', error: 'No se pudo cargar la foto. Prueba con «Mapa».' },
  calles: { nombre: 'Mapa', url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`, credito: '© OpenStreetMap', error: 'Sin internet para ver las calles' },
};
// Sobre la foto: calles, parques y ciudades (Esri) y, de cerca, los negocios que conoce OpenStreetMap (buscador Photon).
const NOMBRES = { url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y}/${x}?blankTile=false` };
const lugares = new Map();
const sinDetalle = new Set();       // cuadros que ya no tienen foto más de cerca: ahí se amplía la que hay
let vista = 'foto'; try { if (localStorage.getItem('mvfa-vista') === 'calles') vista = 'calles'; } catch {}
return function (el, alTocar) {
  const ICONO = { dentro: '<svg viewBox="0 0 24 24"><path d="M5 13l5 5L20 7"/></svg>', fuera: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>' };
  const X = lng => (lng + 180) / 360, Y = lat => { const s = Math.sin(lat * Math.PI / 180); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
  const MIN = 3, MAX = 19, cuadros = new Map(), dedos = new Map();
  let z = 5, cx = X(-75.5), cy = Y(-10), marcas = [], sedes = [], separacion = 0, area = null, alMover = null, espera = 0, visto = null;
  el.innerHTML = '<div class="capa"></div><div class="puntos"></div><div class="zoom"><button type="button" aria-label="Acercar">+</button><button type="button" aria-label="Alejar">−</button></div><div class="aviso" hidden></div><div class="credito"></div><div class="vistas" role="group" aria-label="Tipo de mapa"></div>';
  const [capa, puntos, zoom, aviso, credito, vistas] = el.children;
  for (const k in VISTAS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.vista = k; b.textContent = VISTAS[k].nombre; vistas.append(b); }
  vistas.onclick = e => { const k = e.target.dataset.vista; if (!k || k === vista) return; vista = k; try { localStorage.setItem('mvfa-vista', k); } catch {} aviso.hidden = true; pintar(); };

  // Un cuadro del mapa. Donde no hay foto tan de cerca, amplía el trozo que toca de la foto anterior.
  function cuadro(tipo, z, x, y, c) {
    const caja = document.createElement('div'), img = new Image(), v = VISTAS[tipo] || NOMBRES, foto = tipo === 'foto'; let sube = 0;
    caja.className = 'cuadro ' + tipo; caja.style.width = caja.style.height = c + 'px'; img.alt = ''; img.draggable = false; caja.append(img);
    if (foto) for (let a = 1; a < 6; a++) if (sinDetalle.has(`${z - a}/${x >> a}/${y >> a}`)) sube = a;
    const pedir = () => { const f = 2 ** sube; img.style.cssText = `width:${c * f}px;height:${c * f}px;left:${-(x % f) * c}px;top:${-(y % f) * c}px`; img.src = v.url(z - sube, x >> sube, y >> sube); };
    img.onload = () => { if (v !== NOMBRES) aviso.hidden = true; if (sube) sinDetalle.add(`${z - sube}/${x >> sube}/${y >> sube}`); };
    img.onerror = () => { if (foto && sube < 5 && z - sube > MIN) { sube++; return pedir(); } img.remove(); if (caja.isConnected && v !== NOMBRES) { aviso.hidden = false; aviso.textContent = v.error; } };
    pedir(); return caja;
  }

  function pintar() {
    const w = el.clientWidth, h = el.clientHeight; if (!w) return;
    const lado = 256 * 2 ** z, ox = cx * lado - w / 2, oy = cy * lado - h / 2, usados = new Set(), foto = vista === 'foto';
    // En pantallas finas, la foto se pide un nivel más cerca y a la mitad de tamaño: se ve el doble de nítida.
    const fina = foto && window.devicePixelRatio >= 1.5 ? 1 : 0;
    // Los nombres de las calles llegan al nivel 17; más cerca se agrandan junto con la foto.
    for (const [tipo, zc] of foto ? [['foto', z + fina], ['nombres', Math.min(z, 17)]] : [['calles', z]]) {
      const c = 256 * 2 ** (z - zc), n = 2 ** zc;
      for (let x = Math.floor(ox / c); x * c < ox + w; x++) for (let y = Math.max(0, Math.floor(oy / c)); y * c < oy + h && y < n; y++) {
        const clave = `${tipo}/${zc}/${x}/${y}`; usados.add(clave);
        let caja = cuadros.get(clave);
        if (!caja) { caja = cuadro(tipo, zc, ((x % n) + n) % n, y, c); cuadros.set(clave, caja); capa.append(caja); }
        caja.style.transform = `translate(${Math.round(x * c - ox)}px,${Math.round(y * c - oy)}px)`;
      }
    }
    el.classList.toggle('foto', foto); credito.textContent = VISTAS[vista].credito;
    for (const b of vistas.children) b.setAttribute('aria-pressed', b.dataset.vista === vista);
    for (const [clave, caja] of cuadros) if (!usados.has(clave)) { caja.remove(); cuadros.delete(clave); }
    puntos.textContent = '';
    if (foto && z >= 17) ponerLugares(lado, ox, oy, w, h);
    // Al definir un área, el círculo queda fijo en el centro y lo que se mueve es el mapa.
    for (const s of area ? [...sedes, { ...centro(), radio: area, nombre: '', nueva: true }] : sedes) {
      const r = s.radio * lado / (40075016.686 * Math.cos(s.lat * Math.PI / 180)), d = document.createElement('div'), t = document.createElement('span');
      d.className = 'area' + (s.nueva ? ' nueva' : area ? ' otra' : ''); t.textContent = s.nombre; d.append(t);
      d.style.cssText = `width:${2 * r}px;height:${2 * r}px;left:${X(s.lng) * lado - ox - r}px;top:${Y(s.lat) * lado - oy - r}px`; puntos.append(d);
    }
    for (const m of marcas) {
      const b = document.createElement('button'), zona = m.dentro ? 'dentro' : 'fuera';
      b.className = `punto ${zona}-f`; b.innerHTML = ICONO[zona]; b.setAttribute('aria-label', `${m.empleado}, ${m.tipo}, ${zona} de zona`); b.onclick = () => alTocar(m);
      b.style.left = X(m.lng) * lado - ox + 'px'; b.style.top = Y(m.lat) * lado - oy + 'px'; puntos.append(b);
    }
  }
  // Escribe los negocios cercanos que quepan sin taparse entre ellos ni tapar las marcas.
  function ponerLugares(lado, ox, oy, w, h) {
    const ocupado = [...marcas.map(m => [X(m.lng) * lado - ox - 17, Y(m.lat) * lado - oy - 17, 34, 34]), [0, 0, 160, 58], [w - 60, 0, 60, 112], [0, h - 32, w, 32]];
    if (area) ocupado.push([w / 2 - 14, h / 2 - 14, 28, 28]);
    for (const l of lugares.values()) {
      const x = X(l.lng) * lado - ox, y = Y(l.lat) * lado - oy, ancho = l.nombre.length * 6.4 + 14, caja = [x - 5, y - 9, ancho, 18];
      if (x < 4 || y < 9 || x + ancho > w || y > h - 9 || ocupado.some(o => o[0] < caja[0] + caja[2] && caja[0] < o[0] + o[2] && o[1] < caja[1] + caja[3] && caja[1] < o[1] + o[3])) continue;
      const s = document.createElement('span'); s.className = 'lugar'; s.textContent = l.nombre; s.style.cssText = `left:${x}px;top:${y}px`; ocupado.push(caja); puntos.append(s);
    }
    const c = centro(), metros = 40075016.686 * Math.cos(c.lat * Math.PI / 180) / lado, radio = Math.hypot(w, h) / 2 * metros;
    if (visto && Math.hypot((cx - visto.cx) * lado, (cy - visto.cy) * lado) * metros < visto.radio * .4 && radio <= visto.radio * 1.1) return;
    clearTimeout(espera); espera = setTimeout(async () => {      // solo cuando el mapa se queda quieto
      visto = { cx, cy, radio };
      try {
        const r = await fetch(`https://photon.komoot.io/reverse?lat=${c.lat.toFixed(5)}&lon=${c.lng.toFixed(5)}&radius=${(radio / 1000).toFixed(2)}&limit=50`), datos = await r.json();
        for (const f of datos.features || []) {
          const p = f.properties, nombre = p.name; if (!nombre || nombre.length > 30 || /^(highway|boundary|place|railway|waterway)$/.test(p.osm_key) || p.osm_value === 'atm') continue;
          lugares.set(p.osm_type + p.osm_id, { nombre, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] });
        }
        pintar();
      } catch { visto = null; }      // sin nombres el mapa funciona igual; se vuelve a pedir al moverlo
    }, 600);
  }
  const centro = () => ({ lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * cy))) * 180 / Math.PI, lng: ((cx % 1 + 1) % 1) * 360 - 180 });
  const acercar = d => { z = Math.min(MAX, Math.max(MIN, z + d)); pintar(); };
  zoom.children[0].onclick = () => acercar(1); zoom.children[1].onclick = () => acercar(-1);

  el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; dedos.set(e.pointerId, e); separacion = 0; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    const antes = dedos.get(e.pointerId); if (!antes) return; dedos.set(e.pointerId, e);
    if (dedos.size === 1) { const lado = 256 * 2 ** z; cx -= (e.clientX - antes.clientX) / lado; cy = Math.min(1, Math.max(0, cy - (e.clientY - antes.clientY) / lado)); pintar(); return alMover?.(centro()); }
    const [a, b] = [...dedos.values()], ahora = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (!separacion) separacion = ahora;
    else if (ahora > separacion * 1.5) { separacion = ahora; acercar(1); }
    else if (ahora < separacion / 1.5) { separacion = ahora; acercar(-1); }
  });
  for (const fin of ['pointerup', 'pointercancel']) el.addEventListener(fin, e => { dedos.delete(e.pointerId); separacion = 0; });
  new ResizeObserver(pintar).observe(el);

  // Área tipo Life360. donde: { lat, lng } o null para no mover el mapa; el acercamiento se ajusta al círculo.
  function definir(donde, radio, otras, avisar) {
    area = radio; sedes = otras; alMover = avisar; if (donde) { cx = X(donde.lng); cy = Y(donde.lat); }
    const alto = Math.min(el.clientWidth || 340, el.clientHeight || 260), porPixel = q => 40075016.686 * Math.cos(centro().lat * Math.PI / 180) / (256 * 2 ** q);
    if (donde || z > 9) { z = MAX; while (z > MIN && 2 * radio / porPixel(z) > alto * .78) z--; }
    pintar();
  }
  // Encuadra las marcas del día; si no hay, las sedes.
  function mostrar(nuevas, lugares) {
    marcas = nuevas.filter(m => m.lat !== null); sedes = lugares;
    const cosas = marcas.length ? marcas : sedes; if (!cosas.length) return pintar();
    const xs = cosas.map(c => X(c.lng)), ys = cosas.map(c => Y(c.lat)), w = (el.clientWidth || 340) - 90, h = (el.clientHeight || 270) - 90;
    const ancho = Math.max(...xs) - Math.min(...xs), alto = Math.max(...ys) - Math.min(...ys);
    cx = (Math.max(...xs) + Math.min(...xs)) / 2; cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    z = 17; while (z > MIN && (ancho * 256 * 2 ** z > w || alto * 256 * 2 ** z > h)) z--;
    pintar();
  }
  return { mostrar, definir, centro };
};
})();
