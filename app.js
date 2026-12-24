(() => {
  const $ = id => document.getElementById(id), A = window.MVFAnim, L = window.MVF_LOGO_PARTS;
  const ZONA_HORARIA = 'America/Lima', FRESCA = 3 * 60 * 1000;
  const SI = '<svg viewBox="0 0 24 24"><path d="M5 13l5 5L20 7"/></svg>', NO = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', RELOJ = '<svg viewBox="0 0 24 24"><path d="M12 5v8l5 3"/></svg>';
  const formato = o => { const f = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA_HORARIA, ...o }); return d => f.format(new Date(d)); };
  const hora = formato({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), fechaLarga = formato({ weekday: 'long', day: 'numeric', month: 'long' });
  const claveDia = d => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_HORARIA }).format(new Date(d));
  const nombreDia = clave => clave === claveDia(Date.now()) ? 'Hoy' : clave === claveDia(Date.now() - 864e5) ? 'Ayer' : fechaLarga(clave + 'T12:00:00-05:00');
  const distancia = m => m >= 1000 ? (m / 1000).toLocaleString('es-PE', { maximumFractionDigits: 1 }) + ' km' : Math.round(m) + ' m';
  const iniciales = n => n.split(' ').slice(0, 2).map(p => p[0] || '').join('').toUpperCase();
  function crear(etiqueta, clase, texto) { const e = document.createElement(etiqueta); if (clase) e.className = clase; if (texto !== undefined) e.textContent = texto; return e; }
  const aviso = t => A.toast(t);

  // ---------- Lo que se guarda en el teléfono ----------
  const guardado = {
    leer(k, si) { try { return JSON.parse(localStorage.getItem('mvfa-' + k)) ?? si; } catch { return si; } },
    poner(k, v) { try { localStorage.setItem('mvfa-' + k, JSON.stringify(v)); return true; } catch { return false; } },
    quitar(k) { localStorage.removeItem('mvfa-' + k); },
  };
  let yo = guardado.leer('sesion', null);            // { sesion, usuario, sedes, marcas }
  let cola = guardado.leer('cola', []);              // marcas que aún no llegan a Google
  const mias = () => cola.filter(m => m.idEmpleado === yo?.usuario.id);

  // Qué celular es este. En Android lo da el teléfono y no cambia al borrar los datos ni al reinstalar la app.
  const equipo = (() => {
    try { const e = JSON.parse(window.MVFAndroid.equipo()); if (e.id) return e; } catch {}
    let id = guardado.leer('equipo', ''); if (!id) { id = 'web-' + crypto.randomUUID(); guardado.poner('equipo', id); }
    return { id, modelo: window.MVF_WEB || 'Navegador' };
  })();

  // ---------- Llamadas al script de Google ----------
  const esperando = new Map(); let llamadas = 0;
  const direccion = () => guardado.leer('url', '') || window.MVF_CONFIG.url;
  window.MVFApi = {
    onScript(id, texto) { const listo = esperando.get(id); esperando.delete(id); if (!listo) return; try { listo(JSON.parse(texto)); } catch { listo({ ok: false, red: true, error: 'Google respondió algo inesperado.' }); } },
    atras() { const d = document.querySelector('dialog[open]'); if (d) d.close(); return !!d; },
  };
  async function pedir(action, extra) {
    const url = direccion(), cuerpo = JSON.stringify({ token: window.MVF_CONFIG.token, action, yo: yo?.usuario.id, sesion: yo?.sesion, equipo, ...extra });
    let r;
    if (window.MVFAndroid?.callScript) {
      r = await new Promise(listo => {
        const id = 'c' + (++llamadas), fin = setTimeout(() => { if (esperando.delete(id)) listo({ ok: false, red: true, error: 'Google tardó demasiado en responder.' }); }, 90000);
        esperando.set(id, x => { clearTimeout(fin); listo(x); });
        window.MVFAndroid.callScript(id, url, cuerpo);
      });
    } else {
      try { r = await (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: cuerpo })).json(); }
      catch { r = { ok: false, red: true, error: 'Sin conexión con Google.' }; }
    }
    if (r.salir && yo) { cerrarSesion(); aviso(r.error); }
    return r;
  }

  // ---------- Entrar y salir ----------
  // Dos accesos separados: cada uno con su lista de nombres, sus pantallas y su sesión.
  // La última lista de nombres se guarda en el celular: la próxima vez sale al instante, aunque la señal esté mala.
  let perfil = guardado.leer('perfil', 'Empleado'), gente = guardado.leer('nombres', []), trayendo = 0, vuelta = 0;
  const pausa = ms => new Promise(listo => setTimeout(listo, ms));
  function pintarPerfil() {
    document.querySelectorAll('#perfiles button').forEach(b => b.setAttribute('aria-checked', b.dataset.perfil === perfil));
    const lista = gente.filter(n => perfil !== 'Admin' || n.admin), ultimo = guardado.leer('ultimo', '');
    const hay = lista.length > 0, antes = $('quien').value, elegido = [antes, ultimo].find(id => id && lista.some(n => n.id === id));
    $('quien').replaceChildren(new Option(hay ? 'Elige tu nombre' : trayendo ? 'Cargando nombres…' : 'Sin nombres todavía', ''), ...lista.map(n => new Option(n.nombre, n.id)));
    $('quien').value = lista.length === 1 ? lista[0].id : elegido || '';
    $('quien').disabled = !hay; $('quien').required = $('pin').required = hay;      // sin nombres no se abre una lista vacía
    const boton = $('botonEntrar'); if (boton.matches('.is-working,.btn-ok')) return;             // está entrando: no se toca
    boton.disabled = !hay && !!trayendo; boton.textContent = hay || trayendo ? 'Entrar' : 'Volver a cargar';
  }
  // Con mala señal una conexión puede quedarse colgada: si no responde, se abre otra y vale la primera que conteste.
  async function traerNombres(lenta) {
    const pedidas = []; let falla = null;
    for (const espera of [6000, 10000, 30000]) {
      pedidas.push(pedir('nombres').then(r => r.ok ? r : Promise.reject(falla = r)));
      const r = await Promise.race([Promise.any(pedidas).catch(() => pausa(1200)), pausa(espera)]);
      if (r) return r; lenta();
    }
    return falla || { ok: false, error: 'Google tardó demasiado en responder.' };
  }
  $('perfiles').onclick = e => { const b = e.target.closest('button'); if (b) { perfil = b.dataset.perfil; $('pin').value = ''; pintarPerfil(); A.pop(b); } };
  async function pantallaEntrar() {
    $('formConectar').hidden = !!direccion(); $('formEntrar').hidden = !direccion();
    if (!direccion()) return;
    const turno = trayendo = ++vuelta, di = t => { $('entrarAviso').textContent = t; }, GUIA = 'Elige tu nombre y escribe tu PIN de 4 números.';
    di(gente.length ? GUIA : 'Cargando la lista de nombres…'); pintarPerfil();
    const r = await traerNombres(() => { if (turno === vuelta && !yo && !gente.length) di('La señal está lenta. Sigo intentando…'); });
    if (turno !== vuelta) return; trayendo = 0;
    if (r.ok) guardado.poner('nombres', r.nombres);
    if (yo) return;
    if (!r.ok) { if (!gente.length) { di(r.error + ' Revisa tu internet y toca «Volver a cargar».'); pintarPerfil(); } return; }
    const cambio = JSON.stringify(gente) !== JSON.stringify(r.nombres), vacia = !gente.length; gente = r.nombres;
    if (cambio) pintarPerfil(); if (vacia) di(GUIA);
  }
  $('formConectar').onsubmit = async e => {
    e.preventDefault(); const url = $('url').value.trim();
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) return aviso('Esa dirección no es de un script publicado: debe terminar en /exec.');
    guardado.poner('url', url); pantallaEntrar();
  };
  $('otraDireccion').onclick = () => { $('url').value = direccion(); $('formConectar').hidden = false; $('formEntrar').hidden = true; };
  $('formEntrar').onsubmit = async e => {
    e.preventDefault(); if (!$('quien').value) { if (!trayendo) pantallaEntrar(); return; }
    const id = $('quien').value; let r;
    await A.working($('botonEntrar'), 'Entrando…', 'Listo', async () => [(r = await pedir('entrar', { id, perfil, pin: $('pin').value })).ok]);
    $('pin').value = '';
    if (!r.ok) { $('entrarAviso').textContent = r.error; return aviso(r.error); }
    guardado.poner('ultimo', id); guardado.poner('perfil', perfil); recordar(r); aviso('Hola, ' + r.usuario.nombre.split(' ')[0]); abrirApp(); enviarCola();
  };
  function recordar(r) { yo = { sesion: r.sesion || yo.sesion, usuario: r.usuario, sedes: r.sedes, marcas: r.marcas, jornada: r.jornada }; guardado.poner('sesion', yo); }
  function cerrarSesion() { yo = null; panel = null; dia = claveDia(Date.now()); fotos.clear(); guardado.quitar('sesion'); document.querySelectorAll('dialog[open]').forEach(d => d.close()); abrirApp(); }
  $('salir').onclick = () => {
    if (mias().length) return aviso('Todavía tienes marcas por enviar. Espera a tener señal antes de salir.');
    cerrarSesion();
  };
  async function refrescar() {
    if (!yo) return; const r = await pedir('estado');
    if (r.ok && yo) { recordar(r); cabecera(); pintarMias(); pintarZona(); pintarTipo(!elegido && !ocupado); }
  }

  // ---------- Pantallas ----------
  let vista = ''; const esAdmin = () => yo?.usuario.rol === 'Admin';
  function abrirApp() {
    cabecera(); $('v-entrar').hidden = !!yo; document.querySelector('.bottom-nav').hidden = !yo; $('salir').hidden = !yo;
    document.querySelectorAll('[data-admin]').forEach(b => { b.hidden = !esAdmin(); }); document.querySelectorAll('[data-empleado]').forEach(b => { b.hidden = esAdmin(); });
    if (yo) ir(esAdmin() ? 'panel' : 'fichar'); else { ir(''); pantallaEntrar(); }
  }
  function ir(nueva) {
    const cambio = vista !== nueva; vista = nueva;
    document.querySelectorAll('.bottom-nav button').forEach(b => b.classList.toggle('active', b.dataset.vista === nueva));
    for (const v of ['fichar', 'mias', 'panel', 'personal']) $('v-' + v).hidden = v !== nueva;
    if (nueva === 'fichar') { cerrarRecibo(); pintarTipo(true); pintarZona(); }
    if (nueva === 'mias') pintarMias();
    if (nueva === 'panel' || nueva === 'personal') cargarPanel();
    gps(nueva === 'fichar');
    if (cambio) { scrollTo(0, 0); A.show(!document.documentElement.classList.contains('cubre') && !$('splash')); }
  }
  document.querySelector('.bottom-nav').onclick = e => { const b = e.target.closest('button'); if (b) ir(b.dataset.vista); };
  function cabecera() {
    $('nombre').textContent = yo ? yo.usuario.nombre : 'MVF Asistencia';
    const n = yo ? mias().length : 0, e = $('envios'); e.hidden = !yo;
    e.classList.toggle('pendiente', n > 0); e.disabled = !n && esAdmin(); e.textContent = n && enCamino ? 'Enviando…' : n ? `${n} por enviar · Reintentar` : esAdmin() ? 'Perfil de administrador' : 'Todo enviado';
  }
  $('envios').onclick = () => enviarCola(true);

  // ---------- Ubicación ----------
  let lugar = null, vigila = null, falla = '';
  const gps = prender => {
    if (!prender || document.hidden) { if (vigila !== null) navigator.geolocation.clearWatch(vigila); vigila = null; return; }
    if (vigila !== null) return;
    if (!navigator.geolocation) { falla = 'Este teléfono no comparte su ubicación.'; return pintarZona(); }
    vigila = navigator.geolocation.watchPosition(tomarLugar, fallaGps, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
  };
  const tomarLugar = p => { falla = ''; lugar = { lat: p.coords.latitude, lng: p.coords.longitude, precision: p.coords.accuracy, t: Date.now() }; pintarZona(); return lugar; };
  function fallaGps(e) {
    if (e.code === 3 && lugar) return;
    falla = e.code === 1 ? 'Sin permiso de ubicación no se puede marcar.' + (window.MVF_WEB ? ' Actívalo en Ajustes > Privacidad y seguridad > Localización > Sitios web de Safari.' : '') : 'Enciende el GPS y sal a un lugar abierto.';
    if (e.code === 1) gps(false);
    pintarZona();
  }
  const pedirLugar = () => new Promise(listo => navigator.geolocation.getCurrentPosition(p => listo(tomarLugar(p)), e => { fallaGps(e); listo(null); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }));
  const reciente = () => lugar && Date.now() - lugar.t < FRESCA ? lugar : null;
  $('ubicar').onclick = async () => { if (await pedirLugar()) gps(true); else if (window.MVF_WEB) location.reload(); else window.MVFAndroid?.abrirAjustes?.(); };   // en iPhone, al recargar vuelve a pedir el permiso

  function metros(a, b, c, d) { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 12742000 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); }
  // Igual que en el script de Google; aquí solo sirve para avisar antes de marcar.
  function zonaActual() {
    const p = reciente(); if (!p || !yo?.sedes.length) return null;
    const suya = yo.sedes.filter(s => s.nombre === yo.usuario.sede), lista = (suya.length ? suya : yo.sedes).map(s => ({ s, m: metros(p.lat, p.lng, s.lat, s.lng) }));
    lista.sort((a, b) => (a.m - a.s.radio) - (b.m - b.s.radio)); const { s, m } = lista[0];
    return { sede: s, metros: m, dentro: m <= s.radio, x: (p.lng - s.lng) * 111320 * Math.cos(s.lat * Math.PI / 180), y: (s.lat - p.lat) * 110574 };
  }
  // La zona es el engranaje del logo: su borde son los metros permitidos y el punto eres tú.
  $('zonaDibujo').innerHTML = `<g class="engranaje"><circle class="suelo" cx="512" cy="512" r="290"/><path class="aro" fill-rule="evenodd" d="${L.ring}"/></g>
    <path d="M512 462V562M462 512H562" stroke="#17395f" stroke-width="16" stroke-linecap="round"/><g class="yo"><circle cx="512" cy="512" r="46" fill="#fff"/><circle cx="512" cy="512" r="34" fill="#17395f"/></g>`;
  function pintarZona() {
    if (!yo || vista !== 'fichar') return;
    const z = zonaActual(), p = reciente(), punto = document.querySelector('#zonaDibujo .yo');
    let estado = 'buscando', titulo = 'Buscando tu ubicación', detalle = 'Puede tardar unos segundos.';
    if (!yo.sedes.length) { titulo = 'Falta registrar una sede'; detalle = 'Pídelo al administrador.'; estado = 'nada'; }
    else if (falla && !p) { titulo = 'Sin ubicación'; detalle = falla; estado = 'nada'; }
    else if (z) {
      estado = z.dentro ? 'dentro' : 'fuera'; titulo = z.dentro ? 'Dentro de zona' : 'Fuera de zona';
      detalle = `A ${distancia(z.metros)} de ${z.sede.nombre}. ` + (p.precision > 300 ? 'Tu ubicación es aproximada: activa «Ubicación precisa».' : `Precisión de ${Math.round(p.precision)} m.`);
    }
    $('zona').dataset.estado = estado; $('zonaTitulo').textContent = titulo; $('zonaDetalle').textContent = detalle; $('ubicar').hidden = !(falla && !p);
    punto.style.display = z ? '' : 'none';
    if (z) { const r = Math.hypot(z.x, z.y) || 1, k = Math.min(279 / z.sede.radio, 430 / r); punto.style.transform = `translate(${z.x * k}px,${z.y * k}px)`; }
  }

  // ---------- Marcar ----------
  const ALMUERZO = 'Salida a almorzar', REGRESO = 'Regreso de almorzar', TURNO = 18 * 3600e3;
  let tipo = 'Entrada', ocupado = false, elegido = false;      // elegido: lo cambió a mano
  const misMarcas = () => [...mias(), ...(yo?.marcas || [])].sort((a, b) => b.fecha.localeCompare(a.fecha)), ultima = () => misMarcas()[0];
  const aLas = (m, h) => Date.parse(claveDia(m.fecha) + 'T' + h + ':00-05:00');
  // La entrada del turno que sigue abierto y si en él ya marcó algo de su almuerzo.
  function turnoAbierto() {
    const lista = misMarcas(), i = lista.findIndex(m => m.tipo === 'Entrada' || m.tipo === 'Salida'), entrada = lista[i];
    return entrada?.tipo === 'Entrada' && Date.now() - new Date(entrada.fecha) < TURNO ? { entrada, almorzo: i > 0 } : null;
  }
  // Lo que toca marcar ahora según la última marca y la hora. Se puede cambiar a mano.
  function toca() {
    const u = ultima(), j = yo.jornada, ahora = Date.now();
    if (!u || u.tipo === 'Salida' || ahora - new Date(u.fecha) >= TURNO) return 'Entrada';
    if (u.tipo === ALMUERZO) return ahora < aLas(u, j.salida) - 36e5 ? REGRESO : 'Salida';
    const antesDeAlmorzar = u.tipo === 'Entrada' && j?.almuerzoDesde && new Date(u.fecha) < aLas(u, j.descanso);
    return antesDeAlmorzar && ahora >= aLas(u, j.descanso) - 36e5 && ahora < aLas(u, j.regreso) ? ALMUERZO : 'Salida';
  }
  function pintarTipo(decidir) {
    if (!yo) return; const u = ultima();
    if (decidir) { tipo = toca(); elegido = false; }
    document.querySelectorAll('#fichaje .tipos button').forEach(b => { b.setAttribute('aria-checked', b.dataset.tipo === tipo); if (/almorzar/.test(b.dataset.tipo)) b.hidden = !yo.jornada?.almuerzoDesde; });
    $('ultima').textContent = u ? `Tu última marca: ${u.tipo.toLowerCase()}, ${nombreDia(claveDia(u.fecha)).toLowerCase()} a las ${hora(u.fecha)}.` : 'Todavía no tienes marcas.';
    if (!ocupado) A.label($('fichar'), 'cam', 'Marcar ' + tipo.toLowerCase(), true);
    pintarCorrido();
  }
  // Al salir sin haber marcado el almuerzo: desde almuerzoDesde solo se avisa que cuenta de corrido; antes se ofrecía la casilla.
  function pintarCorrido() {
    const t = yo && tipo === 'Salida' && turnoAbierto(), j = yo?.jornada, seMarca = t && j?.almuerzoDesde && claveDia(t.entrada.fecha) >= j.almuerzoDesde;
    const minutos = t && !t.almorzo && j?.descanso ? (Math.min(Date.now(), aLas(t.entrada, j.regreso)) - Math.max(new Date(t.entrada.fecha), aLas(t.entrada, j.descanso))) / 6e4 : 0;
    $('corridoCaja').hidden = !!seMarca || minutos < 30; if ($('corridoCaja').hidden) $('corrido').checked = false;
    const ojo = !seMarca ? '' : ultima().tipo === ALMUERZO ? 'No marcaste tu regreso de almorzar. Se contará 1 h 30 min de almuerzo.' : minutos >= 30 ? 'Hoy no marcaste tu almuerzo. Se contará que trabajaste de corrido.' : '';
    $('sinAlmuerzo').hidden = !ojo; if ($('sinAlmuerzo').textContent !== ojo) $('sinAlmuerzo').textContent = ojo;
  }
  document.querySelector('#fichaje .tipos').onclick = e => { const b = e.target.closest('button'); if (b && !ocupado) { tipo = b.dataset.tipo; elegido = true; pintarTipo(); A.pop(b); } };
  $('fichar').onclick = async () => {
    if (ocupado) return;
    if (!yo.sedes.length) return aviso('Primero hay que registrar una sede.');
    if (!reciente()) { aviso(falla || 'Espera un momento: todavía no tengo tu ubicación.'); return pedirLugar(); }
    const foto = await selfie(); if (foto) registrar(foto, true);
  };
  $('camara').onchange = async () => {
    const archivo = $('camara').files[0]; if (!archivo || !yo) return;
    const foto = await achicar(archivo, 640, .72).catch(() => '');
    if (foto) registrar(foto, false); else aviso('No se pudo leer la foto. Inténtalo otra vez.');
  };
  // La selfie se toma dentro de la app: no hay galería ni cámara de atrás. Si la de adelante falla se puede usar la
  // cámara del teléfono, y esa marca le sale al administrador para revisar.
  function selfie() {
    const d = $('selfie'), v = $('espejo'), boton = $('disparar'), di = t => { $('selfieAviso').textContent = t; };
    let flujo = null, abierta = true;
    const poner = (texto, hacer) => { boton.textContent = texto; boton.disabled = !hacer; boton.onclick = hacer; };
    return new Promise(listo => {
      const apagar = () => { flujo?.getTracks().forEach(t => t.stop()); v.srcObject = null; };
      d.onclose = () => { abierta = false; apagar(); listo(null); };
      poner('Tomar foto', null); di('Abriendo la cámara…'); d.showModal();
      (async () => {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('sin cámara');
        flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { exact: 'user' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
        if (!abierta) return apagar();
        v.srcObject = flujo; v.play().catch(() => {});
        for (let i = 0; i < 80 && abierta && !(v.videoWidth && v.readyState > 1); i++) await new Promise(r => setTimeout(r, 100));
        if (!abierta) return; if (!v.videoWidth) throw new Error('sin imagen');
        di('Pon tu cara dentro del óvalo, con buena luz.');
        poner('Tomar foto', () => { const foto = dibujar(v, v.videoWidth, v.videoHeight, 640, .72); listo(foto); d.close(); });
      })().catch(e => {
        apagar(); if (!abierta) return;
        if (e.name === 'NotAllowedError') { di('Sin permiso de cámara no se puede marcar. ' + (window.MVF_WEB ? 'Toca «Dar permiso», vuelve a marcar y elige «Permitir».' : 'Actívalo en Permisos > Cámara.')); poner('Dar permiso', () => { d.close(); if (window.MVF_WEB) location.reload(); else window.MVFAndroid?.abrirPermisos?.(); }); }
        else { di('No se pudo abrir la cámara de adelante. Puedes usar la otra, pero el administrador revisará la foto.'); poner('Usar otra cámara', () => { d.close(); $('camara').value = ''; $('camara').click(); }); }
      });
    });
  }
  async function registrar(foto, esSelfie) {
    if (ocupado || !yo) return; let marca, r; ocupado = true;
    await A.working($('fichar'), 'Registrando…', 'Listo', async () => {
      const donde = reciente() || await pedirLugar();
      if (!donde) { aviso(falla || 'No se pudo obtener tu ubicación.'); return [false]; }
      marca = { id: crypto.randomUUID(), idEmpleado: yo.usuario.id, tipo, fecha: new Date().toISOString(), lat: donde.lat, lng: donde.lng, precision: donde.precision, foto, selfie: esSelfie };
      if (tipo === 'Salida' && $('corrido').checked) marca.corrido = true;
      cola.push(marca);
      if (!guardado.poner('cola', cola)) { cola.pop(); aviso('El teléfono no tiene espacio para guardar la marca.'); marca = null; return [false]; }
      await enviando; const inicio = Date.now(); r = await enviarCola();
      // Si se perdió la respuesta, se pregunta otra vez: el script reconoce la marca y no la repite.
      if (yo && !r.has(marca.id) && navigator.onLine && Date.now() - inicio < 30000) { await new Promise(s => setTimeout(s, 1500)); await enviando; r = await enviarCola(); }
      return [true];   // si ya había un envío en curso, esta marca va en el siguiente
    });
    ocupado = false; if (marca && yo) mostrarRecibo(marca, r?.get(marca.id)); pintarTipo(!!marca); cabecera();
  }
  async function achicar(archivo, lado, calidad) {
    const url = URL.createObjectURL(archivo), img = new Image();
    try { img.src = url; await img.decode(); } finally { URL.revokeObjectURL(url); }
    return dibujar(img, img.naturalWidth, img.naturalHeight, lado, calidad);
  }
  function dibujar(que, ancho, alto, lado, calidad) {
    const k = Math.min(1, lado / Math.max(ancho, alto)), c = document.createElement('canvas');
    c.width = Math.round(ancho * k); c.height = Math.round(alto * k); c.getContext('2d').drawImage(que, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', calidad).split(',')[1];
  }

  // Manda lo pendiente. Lo que no llega se queda en el teléfono y se reintenta solo.
  let enviando = null, enCamino = '', enRecibo = null;     // enCamino: la marca que se está mandando ahora mismo
  const alEnviar = id => { enCamino = id; cabecera(); if (vista === 'mias') pintarMias(); };
  function enviarCola(avisar) { return (enviando ||= (async () => {
    const llegaron = new Map(), habia = mias().length;
    for (const m of mias()) {
      const { idEmpleado, error, ...marca } = m; alEnviar(m.id); const r = await pedir('marcar', { marca }); enCamino = '';
      if (!yo) break;
      if (r.ok) {
        cola = cola.filter(x => x.id !== m.id); llegaron.set(m.id, r.marca);
        yo.marcas = [r.marca, ...yo.marcas.filter(x => x.id !== r.marca.id)].slice(0, 40); guardado.poner('sesion', yo);
        if (enRecibo?.id === m.id && vista === 'fichar') mostrarRecibo(enRecibo, r.marca);     // llegó después: el comprobante se pone al día
      } else { m.error = r.error; if (avisar) aviso(r.error); if (r.red) { guardado.poner('cola', cola); break; } }
      guardado.poner('cola', cola);
    }
    cabecera(); if (vista === 'mias') pintarMias();
    if (avisar && habia && llegaron.size === habia) aviso('Marcas enviadas'); else if (avisar && !habia) aviso('Listo, no hay nada pendiente');
    return llegaron;
  })().finally(() => { enviando = null; enCamino = ''; })); }

  function sello(zona, grande) {
    const s = crear('span', `sello ${zona}` + (grande ? ' mayor' : ''));
    s.innerHTML = { dentro: SI, fuera: NO, espera: RELOJ, enviando: RELOJ }[zona]; s.append({ dentro: 'Dentro de zona', fuera: 'Fuera de zona', espera: 'Por enviar', enviando: 'Enviando…' }[zona]); return s;
  }
  function mostrarRecibo(marca, oficial) {
    const zona = oficial ? (oficial.dentro ? 'dentro' : 'fuera') : 'espera', caja = $('recibo'), foto = new Image(), listo = crear('button', 'primary', 'Listo'), s = sello(zona, true);
    const fin = marca.tipo === REGRESO ? 'o' : 'a'; foto.src = 'data:image/jpeg;base64,' + marca.foto; foto.alt = 'Tu foto'; caja.dataset.zona = zona;
    caja.replaceChildren(foto, crear('h1', '', marca.tipo + (oficial ? ` registrad${fin}` : ` guardad${fin} en el teléfono`)), crear('time', '', hora(oficial?.fecha || marca.fecha)), s,
      crear('p', '', oficial ? `A ${distancia(oficial.metros)} de ${oficial.sede}.` : (marca.error || 'Google no confirmó la marca.') + ' Se enviará sola con esta misma hora: no hace falta que marques otra vez.'), ...(marca.corrido ? [crear('p', '', 'Avisaste que trabajaste de corrido. Se suma cuando el administrador lo apruebe.')] : []), ...(marca.tipo === ALMUERZO ? [crear('p', '', 'Cuando vuelvas, marca tu regreso de almorzar.')] : []), listo);
    $('corrido').checked = false; enRecibo = oficial ? null : marca;
    listo.onclick = () => { cerrarRecibo(); pintarTipo(true); };
    $('fichaje').hidden = true; caja.hidden = false; scrollTo(0, 0); A.pop(foto); A.stamp(s, 180);
  }
  function cerrarRecibo() { enRecibo = null; $('recibo').hidden = true; $('fichaje').hidden = false; }

  // ---------- Mis marcas ----------
  function fila(m, conNombre) {
    const b = crear('button', 'history-row'), medio = crear('span', 'medio');
    if (conNombre) b.append(cara(panel?.empleados.find(e => e.id === m.idEmpleado) || { nombre: m.empleado }));
    medio.append(crear('b', '', conNombre ? m.empleado : m.tipo), crear('small', '', (conNombre ? m.tipo + ' · ' : '') + (m.foto !== undefined ? m.id === enCamino ? 'Google tarda unos segundos' : m.error || 'Se envía en un momento' : `a ${distancia(m.metros)} de ${m.sede}`) + (conNombre && m.otraCamara ? ' · Revisa la foto' : '')));
    const fin = crear('span'); fin.style.cssText = 'display:grid;justify-items:end;gap:4px';
    fin.append(crear('span', 'hora', hora(m.fecha)), sello(m.foto !== undefined ? (m.id === enCamino ? 'enviando' : 'espera') : m.dentro ? 'dentro' : 'fuera'));
    b.append(medio, fin); b.onclick = () => verMarca(m); return b;
  }
  function pintarMias() {
    if (!yo || vista !== 'mias') return; const todas = [...mias(), ...yo.marcas].sort((a, b) => b.fecha.localeCompare(a.fecha)); let dia = '';
    $('mias').replaceChildren(...todas.flatMap(m => { const d = claveDia(m.fecha), t = nombreDia(d), titulo = d !== dia ? [crear('h3', '', t[0].toUpperCase() + t.slice(1))] : []; dia = d; return [...titulo, fila(m)]; }));
    if (!todas.length) $('mias').append(crear('p', 'vacio', 'Aquí saldrán tus entradas y salidas.'));
  }

  // ---------- Fotos ya enviadas ----------
  const fotos = new Map();
  function traerFoto(que) {
    const k = JSON.stringify(que);
    if (!fotos.has(k)) fotos.set(k, pedir('foto', que).then(r => { if (!r.ok) { fotos.delete(k); return ''; } return 'data:image/jpeg;base64,' + r.foto; }));
    return fotos.get(k);
  }
  function cara(e) {
    const c = crear('span', 'cara', iniciales(e.nombre));
    if (e.foto) traerFoto({ empleado: e.id, archivo: e.foto }).then(f => { if (f) { c.style.backgroundImage = `url(${f})`; c.textContent = ''; } });
    return c;
  }
  function verMarca(m) {
    const d = $('verMarca'), datos = crear('dl'), caras = crear('div', 'caras'), cerrar = crear('button', 'primary', 'Cerrar');
    const marco = (texto, clase, foto) => { const f = crear('figure'), caja = crear('div', 'marco ' + clase, 'Cargando foto…'); f.append(caja, crear('figcaption', '', texto)); caras.append(f);
      Promise.resolve(foto).then(src => { if (!src) { caja.textContent = 'Sin foto'; return; } const i = new Image(); i.src = src; i.alt = texto; caja.replaceChildren(i); }); };
    marco('Al marcar', '', m.foto !== undefined ? 'data:image/jpeg;base64,' + m.foto : traerFoto({ marca: m.id }));
    const e = panel?.empleados.find(x => x.id === m.idEmpleado); if (esAdmin() && e) marco('Perfil', 'perfil', e.foto ? traerFoto({ empleado: e.id, archivo: e.foto }) : '');
    const dato = (t, v) => { const dd = crear('dd'); dd.append(v); datos.append(crear('dt', '', t), dd); };
    dato('Hora', `${hora(m.fecha)}, ${nombreDia(claveDia(m.fecha)).toLowerCase()}`);
    if (m.foto === undefined) { dato('Zona', sello(m.dentro ? 'dentro' : 'fuera')); dato('Distancia', `${distancia(m.metros)} de ${m.sede}`); if (m.recibido) dato('Sin señal', `Llegó a las ${hora(m.recibido)}`); }
    else dato('Estado', m.error || 'Se enviará cuando haya señal');
    if (m.otraCamara && esAdmin()) dato('Foto', 'No es selfie: usó la otra cámara. Mira si es la misma persona.');
    const deCorrido = { pide: 'Avisado, falta aprobar', si: 'Se cuenta', no: 'No se cuenta' }[m.corrido]; if (deCorrido) dato('De corrido', deCorrido);
    if (m.lat !== null) dato('Ubicación', `${m.lat.toFixed(6)}, ${m.lng.toFixed(6)} (± ${Math.round(m.precision)} m)`);
    cerrar.onclick = () => d.close(); d.replaceChildren(crear('h2', '', `${m.tipo} de ${m.empleado || yo.usuario.nombre}`), caras, datos, cerrar); d.showModal();
  }

  // ---------- Panel del administrador ----------
  let panel = null, dia = claveDia(Date.now()), mapaDia = null, turno = 0;
  async function cargarPanel() {
    pintarDia(); if (panel) pintarPanel(); else for (const id of ['registro', 'gente', 'sedes']) $(id).replaceChildren(crear('p', 'vacio', 'Cargando…'));
    const este = ++turno, r = await pedir('panel', { dia }); if (este !== turno || !yo) return;
    if (!r.ok) { aviso(r.error); if (!panel) for (const id of ['registro', 'gente', 'sedes']) $(id).replaceChildren(crear('p', 'vacio', 'No se pudo cargar. Toca el botón de actualizar.')); return; }
    panel = r; pintarPanel(true);
  }
  function pintarDia() { const t = nombreDia(dia); $('diaTexto').textContent = t[0].toUpperCase() + t.slice(1); $('dia').value = dia; $('dia').max = claveDia(Date.now()); $('diaDespues').disabled = dia >= claveDia(Date.now()); }
  function cambiarDia(nuevo) { if (!nuevo || nuevo > claveDia(Date.now())) return; dia = nuevo; cargarPanel(); }
  const mover = n => cambiarDia(claveDia(Date.parse(dia + 'T12:00:00-05:00') + n * 864e5));
  $('diaAntes').onclick = () => mover(-1); $('diaDespues').onclick = () => mover(1); $('dia').onchange = () => cambiarDia($('dia').value); $('actualizar').onclick = () => cargarPanel();

  function pintarPanel(nuevo) {
    if (vista === 'panel') {
      const marcas = panel.dia === dia ? panel.marcas : [];
      rueda(marcas, nuevo); mapaDia ||= window.MVFMapa($('mapa'), verMarca); mapaDia.mostrar(marcas, panel.sedes.filter(s => s.activa));
      pintarAvisos(); pintarHoras();
      $('registro').replaceChildren(...marcas.map(m => fila(m, true))); if (!marcas.length) $('registro').append(crear('p', 'vacio', 'Nadie marcó este día.'));
      if (nuevo) A.rows($('v-panel'));
    }
    if (vista === 'personal') {
      $('gente').replaceChildren(...panel.empleados.map(e => {
        const b = crear('button', 'history-row' + (e.activo ? '' : ' inactivo')), m = crear('span', 'medio');
        m.append(crear('b', '', e.nombre), crear('small', '', e.activo ? `${e.rol} · ${e.sede || 'Cualquier sede'}` : 'Ya no trabaja en MVF')); b.append(cara(e), m, crear('span', 'nota', 'Editar')); b.onclick = () => editarEmpleado(e); return b;
      }));
      $('sedes').replaceChildren(...panel.sedes.map(s => {
        const b = crear('button', 'history-row' + (s.activa ? '' : ' inactivo')), m = crear('span', 'medio');
        m.append(crear('b', '', s.nombre), crear('small', '', s.activa ? `Radio de ${s.radio} m · ${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}` : 'Fuera de uso')); b.append(m, crear('span', 'nota', 'Editar')); b.onclick = () => editarSede(s); return b;
      }));
      if (!panel.sedes.length) $('sedes').append(crear('p', 'vacio', 'Agrega el lugar donde deben marcar. Hasta entonces nadie puede registrar su asistencia.'));
      if (nuevo) A.rows($('v-personal'));
    }
  }
  // ---------- Horas trabajadas y extra (las calcula el script de Google con las marcas de la hoja) ----------
  let periodo = 'semana', horasPorPersona = [];
  const duracion = m => [m >= 60 && Math.floor(m / 60) + ' h', (m % 60 || !m) && m % 60 + ' min'].filter(Boolean).join(' ');
  const mediodia = clave => Date.parse(clave + 'T12:00:00-05:00'), masDias = (clave, n) => claveDia(mediodia(clave) + n * 864e5), diaSemana = clave => (new Date(mediodia(clave)).getUTCDay() + 6) % 7;
  const diaMes = formato({ day: 'numeric', month: 'short' }), diaCorto = formato({ weekday: 'long', day: 'numeric' }), mesLargo = formato({ month: 'long', year: 'numeric' }), mayuscula = t => t[0].toUpperCase() + t.slice(1);
  // Del lunes al domingo o del primero al último del mes del día elegido (hasta no se incluye).
  function tramo() {
    if (periodo === 'mes') { const desde = dia.slice(0, 7) + '-01', hasta = masDias(desde, 32).slice(0, 7) + '-01'; return { desde, hasta, texto: mayuscula(mesLargo(mediodia(desde))) }; }
    const desde = masDias(dia, -diaSemana(dia)); return { desde, hasta: masDias(desde, 7), texto: `${diaMes(mediodia(desde))} al ${diaMes(mediodia(masDias(desde, 5)))}` };
  }
  $('periodos').onclick = e => { const b = e.target.closest('button'); if (b && panel) { periodo = b.dataset.periodo; pintarHoras(); A.pop(b); } };
  $('periodoAntes').onclick = () => cambiarDia(masDias(tramo().desde, -1));
  $('periodoDespues').onclick = () => { const t = tramo(), hoy = claveDia(Date.now()), fin = masDias(periodo === 'mes' ? masDias(t.hasta, 32).slice(0, 7) + '-01' : masDias(t.hasta, 7), -1); if (t.hasta <= hoy) cambiarDia(fin > hoy ? hoy : fin); };
  function turnoDe(d) {
    if (d.falta === 'entrada') return `Marcó a las ${hora(d.salida)} · falta la entrada`;
    if (d.falta === 'salida') return `Entró ${hora(d.entrada)} · ${d.dia === claveDia(Date.now()) ? 'aún sin salida' : 'falta la salida'}`;
    return `${hora(d.entrada)} a ${hora(d.salida)}` + (d.fuera ? ' · marcó fuera de zona' : '');
  }
  function pintarHoras() {
    const t = tramo(), j = panel.jornada, listo = panel.dia === dia, dias = listo ? (panel.dias || []).filter(d => d.dia >= t.desde && d.dia < t.hasta) : [];
    document.querySelectorAll('#periodos button').forEach(b => b.setAttribute('aria-checked', b.dataset.periodo === periodo));
    $('periodoTexto').textContent = t.texto; $('periodoDespues').disabled = t.hasta > claveDia(Date.now());
    $('horasNota').textContent = panel.dias ? (j.almuerzoDesde && t.hasta > j.almuerzoDesde ? `Horario de ${j.entrada} a ${j.salida}. Se descuenta el almuerzo que marcan; si no lo marcan, cuenta como de corrido.` : `Horario de ${j.entrada} a ${j.salida}, sin contar el descanso de ${j.descanso} a ${j.regreso}.`) + ' Toca un nombre para ver sus días.' : 'Publica la versión nueva del script de Google para ver las horas.';
    const lista = panel.empleados.map(e => { const suyos = dias.filter(d => d.idEmpleado === e.id), suma = k => suyos.reduce((n, d) => n + d[k], 0); return { e, suyos, total: suma('total'), extra: suma('extra'), faltan: suyos.filter(d => d.falta).length, corridos: suyos.filter(d => d.corrido === 'si' && !d.almuerzo).length, texto: t.texto }; }).filter(x => x.suyos.length);
    lista.sort((a, b) => b.total - a.total || a.e.nombre.localeCompare(b.e.nombre));
    horasPorPersona = lista;
    $('horas').replaceChildren(...lista.map(x => {
      const b = crear('button', 'history-row'), m = crear('span', 'medio'), fin = crear('span', 'extra'), n = x.suyos.length;
      m.append(crear('b', '', x.e.nombre), crear('small', '', `${n} ${n === 1 ? 'día' : 'días'}` + (x.corridos ? ` · ${x.corridos} de corrido` : '') + (x.faltan ? ` · ${x.faltan} sin completar` : '')));
      fin.append(crear('span', 'hora', duracion(x.total)), crear('small', '', `Extra: ${duracion(x.extra)}`)); b.append(cara(x.e), m, fin); b.onclick = () => verHoras(x); return b;
    }));
    if (!lista.length) $('horas').append(crear('p', 'vacio', listo ? 'Nadie marcó en estas fechas.' : 'Cargando…'));
  }
  // ---------- De corrido: el empleado avisa y el administrador aprueba ----------
  let resolviendo = false;
  async function resolver(marca, vale, botones) {
    if (resolviendo) return false; resolviendo = true; botones.forEach(b => { b.disabled = true; });
    const r = await pedir('corrido', { marca, vale }); resolviendo = false;
    if (!r.ok) { botones.forEach(b => { b.disabled = false; }); aviso(r.error); return false; }
    aviso(vale ? 'Descanso sumado como hora extra' : 'No se suma el descanso'); await cargarPanel(); return true;
  }
  function pintarAvisos() {
    const lista = panel.porAprobar || []; $('avisos').hidden = !lista.length;
    $('avisosLista').replaceChildren(...lista.map(m => {
      const f = crear('div', 'history-row aprobar'), t = crear('span', 'medio'), dos = crear('span', 'botones'), no = crear('button', 'secondary', 'No contar'), si = crear('button', 'primary', 'Aprobar');
      const e = panel.empleados.find(x => x.id === m.idEmpleado) || { nombre: m.empleado }, d = (panel.dias || []).find(x => x.idSalida === m.id);
      t.append(crear('b', '', e.nombre), crear('small', '', `${mayuscula(diaCorto(m.fecha))} de ${formato({ month: 'long' })(m.fecha).toLowerCase()} · ${d ? turnoDe(d) : 'salió ' + hora(m.fecha)}`));
      no.onclick = () => resolver(m.id, false, [no, si]); si.onclick = () => resolver(m.id, true, [no, si]); dos.append(no, si); f.append(cara(e), t, dos); return f;
    }));
  }
  function verHoras({ e, suyos, total, extra, texto }) {
    const d = $('verMarca'), cerrar = crear('button', 'primary', 'Cerrar'), lista = crear('div', 'lista'), titulo = crear('h2', '', `Horas de ${e.nombre}`), cifras = crear('p', 'nota'); titulo.tabIndex = -1; titulo.autofocus = true;
    cifras.append(texto + ': ', crear('b', '', duracion(total)), ` en total, ${duracion(extra)} extra.`);
    lista.append(...suyos.map(x => {
      const f = crear('div', 'history-row'), m = crear('span', 'medio');
      const partes = diaSemana(x.dia) === 6 ? (x.extra ? 'Domingo: todo es extra' : '') : [x.antes && duracion(x.antes) + ' antes', x.despues && duracion(x.despues) + ' después', x.corrido === 'si' && duracion(x.pausa) + (x.almuerzo ? ' del descanso' : ' de corrido')].filter(Boolean).join(', ');
      m.append(crear('b', '', mayuscula(diaCorto(mediodia(x.dia)))), crear('small', '', turnoDe(x))); if (partes) m.append(crear('small', '', (diaSemana(x.dia) === 6 ? '' : 'Extra: ') + partes));
      if (x.almuerzo) m.append(crear('small', '', 'Almuerzo: ' + x.almuerzo)); if (x.aviso) m.append(crear('small', 'mal', x.aviso));
      const seMarca = panel.jornada.almuerzoDesde && x.dia >= panel.jornada.almuerzoDesde;
      if (seMarca && x.corrido === 'no') m.append(crear('small', '', x.almuerzo ? 'No se cuenta lo trabajado del descanso' : 'Indicaste que sí almorzó'));
      if (x.corrido === 'pide') m.append(crear('small', '', 'Avisó que trabajó de corrido'));
      if (x.pausa >= 30) {
        const b = crear('button', 'chico', x.almuerzo ? (x.corrido === 'si' ? 'No contar ese extra' : 'Contar ese extra') : x.corrido !== 'si' ? 'Contar de corrido' : seMarca ? 'Sí almorzó' : 'Quitar de corrido'); m.append(b);
        b.onclick = async () => { const listo = await resolver(x.idSalida, x.corrido !== 'si', [b]), nuevo = horasPorPersona.find(y => y.e.id === e.id), alto = d.scrollTop; if (listo && nuevo && d.open) { verHoras(nuevo); d.scrollTop = alto; } };
      }
      f.append(m, crear('span', 'hora', duracion(x.total))); return f;
    }));
    cerrar.onclick = () => d.close(); d.replaceChildren(titulo, cifras, lista, cerrar); if (!d.open) d.showModal();
  }

  // El gráfico es el engranaje de MVF repartido entre dentro (verde) y fuera (rojo).
  function rueda(marcas, animar) {
    const n = marcas.length, dentro = marcas.filter(m => m.dentro).length, fuera = n - dentro, pct = v => n ? Math.round(v / n * 100) + ' %' : '';
    const tramo = (desde, cuanto, color) => cuanto ? `<circle class="tramo" cx="512" cy="512" r="290" fill="none" stroke="${color}" stroke-width="170" pathLength="100" stroke-dasharray="${cuanto} 100" stroke-dashoffset="${-desde}" transform="rotate(-90 512 512)"/>` : '';
    const hueco = dentro && fuera ? .9 : 0, d = n ? dentro / n * 100 : 0;
    $('rueda').innerHTML = `<defs><clipPath id="cEngrane"><path clip-rule="evenodd" d="${L.outline}M732 512A220 220 0 1 0 292 512A220 220 0 1 0 732 512Z"/></clipPath></defs>
      <g clip-path="url(#cEngrane)"><circle cx="512" cy="512" r="370" fill="${n ? '#fff' : '#cbd4dc'}"/>${tramo(hueco / 2, d - hueco, '#1a7348')}${tramo(d + hueco / 2, n ? 100 - d - hueco : 0, '#d60a24')}</g>
      <text class="total" x="512" y="${n ? 545 : 560}">${n}</text><text class="pie" x="512" y="612">${n === 1 ? 'marca' : 'marcas'}</text>`;
    $('rueda').setAttribute('aria-label', `${n} marcas: ${dentro} dentro de zona y ${fuera} fuera de zona`);
    if (animar && A.on() && n) $('rueda').querySelector('g').animate([{ transform: 'rotate(-60deg)', transformOrigin: '512px 512px', opacity: 0 }, { transform: 'none', transformOrigin: '512px 512px', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    const visto = new Set(), ahora = marcas.filter(m => !visto.has(m.idEmpleado) && visto.add(m.idEmpleado) && m.tipo !== 'Salida').length;
    const cifra = (icono, color, texto, v) => `<div><i class="${color}">${icono}</i><dt>${texto}</dt><dd>${v}</dd></div>`;
    $('cifras').innerHTML = cifra(SI, 'dentro-f', `Dentro de zona<br><small>${pct(dentro)}</small>`, dentro) + cifra(NO, 'fuera-f', `Fuera de zona<br><small>${pct(fuera)}</small>`, fuera) + `<div><span></span><dt>Con entrada y sin salida</dt><dd>${ahora}</dd></div>`;
  }

  // ---------- Empleados y sedes ----------
  document.querySelectorAll('[data-cerrar]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
  let editando = null, fotoNueva = '';
  function editarEmpleado(e) {
    if (!panel) return; editando = e; fotoNueva = ''; $('formEmpleado').reset();
    $('empleadoTitulo').textContent = e ? 'Editar empleado' : 'Nuevo empleado'; $('empleadoNombre').value = e?.nombre || '';
    $('pinTexto').textContent = e ? 'PIN nuevo (déjalo vacío para no cambiarlo)' : 'PIN de 4 números'; $('empleadoPin').required = !e;
    pintarCelular(e); $('empleadoRol').value = e?.rol || 'Empleado'; $('empleadoActivo').checked = e ? e.activo : true;
    $('empleadoSede').replaceChildren(new Option('Cualquier sede', ''), ...panel.sedes.map(s => new Option(s.nombre, s.nombre))); $('empleadoSede').value = panel.sedes.some(s => s.nombre === e?.sede) ? e.sede : '';
    const c = cara(e || { nombre: '+' }); c.id = 'empleadoFoto'; c.classList.add('grande'); $('empleadoFoto').replaceWith(c); $('editarEmpleado').showModal();
  }
  function pintarCelular(e) {
    $('empleadoCelular').hidden = !e; $('soltarCelular').hidden = !e?.celular;
    $('empleadoCelular').firstElementChild.textContent = e?.celular ? `Marca desde su celular: ${e.celular}.` : 'Todavía no tiene celular. Será el primero donde entre con su PIN.';
  }
  $('soltarCelular').onclick = async () => {
    const e = editando; let r;
    await A.working($('soltarCelular'), 'Autorizando…', 'Listo', async () => [(r = await pedir('soltarCelular', { empleado: e.id })).ok]);
    if (!yo) return; if (!r.ok) return aviso(r.error);
    e.celular = ''; if (editando === e) pintarCelular(e); aviso(`Ahora ${e.nombre.split(' ')[0]} debe entrar con su PIN en el celular nuevo.`); cargarPanel();
  };
  $('nuevoEmpleado').onclick = () => editarEmpleado(null);
  $('fotoPerfil').onchange = async () => {
    const f = $('fotoPerfil').files[0]; if (!f) return;
    try { fotoNueva = await achicar(f, 320, .75); const c = $('empleadoFoto'); c.textContent = ''; c.style.backgroundImage = `url(data:image/jpeg;base64,${fotoNueva})`; } catch { aviso('No se pudo leer esa foto.'); }
  };
  async function guardar(e, boton, accion, datos, texto) {
    e.preventDefault(); let r;
    await A.working(boton, 'Guardando…', 'Guardado', async () => [(r = await pedir(accion, datos)).ok]);
    if (!yo) return; if (!r.ok) return aviso(r.error);
    boton.closest('dialog').close(); aviso(texto); cargarPanel(); refrescar();
  }
  $('formEmpleado').onsubmit = e => guardar(e, $('guardarEmpleado'), 'guardarEmpleado', { empleado: { id: editando?.id, nombre: $('empleadoNombre').value, pin: $('empleadoPin').value, rol: $('empleadoRol').value, sede: $('empleadoSede').value, activo: $('empleadoActivo').checked, foto: fotoNueva } }, 'Empleado guardado');
  function editarSede(s) {
    if (!panel) return; limpiarBusca(); editando = s; $('sedeTitulo').textContent = s ? 'Editar sede' : 'Nueva sede'; $('sedeNombre').value = s?.nombre || ''; $('sedeGps').value = s ? `${s.lat}, ${s.lng}` : ''; $('sedeActiva').checked = s ? s.activa : true;
    ponerRadio(s?.radio || 100); $('editarSede').showModal(); mapaSede ||= window.MVFMapa($('sedeMapa'), () => {});
    if (s) return moverArea(s);
    if (reciente()) return moverArea(lugar);
    moverArea(null); pedirLugar().then(p => { if (p && !$('sedeGps').value && $('editarSede').open && !editando) moverArea(p); });
  }
  // El área: la barra va de 20 m a 5 km, fina en lo pequeño y gruesa en lo grande.
  let mapaSede = null, radio = 100;
  const redondo = m => { const paso = m < 100 ? 5 : m < 500 ? 10 : m < 2000 ? 50 : 100; return Math.round(m / paso) * paso; };
  function ponerRadio(m) { radio = m; $('sedeRadio').value = Math.log(m / 20) / Math.log(250) * 100; verRadio(); }
  function verRadio() { $('sedeMetros').textContent = distancia(radio); $('sedeRadio').setAttribute('aria-valuetext', distancia(radio) + ' a la redonda'); }
  const escribirGps = p => { $('sedeGps').value = `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`; };
  function moverArea(p) { if (p) escribirGps(p); mapaSede.definir(p, radio, panel.sedes.filter(x => x.activa && x.nombre !== editando?.nombre), escribirGps); }
  $('sedeRadio').oninput = () => { radio = redondo(20 * 250 ** ($('sedeRadio').value / 100)); verRadio(); moverArea(null); };
  // Coordenadas sueltas o dentro de un enlace largo de Google Maps.
  function leerPunto(t) {
    const m = t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || t.match(/[@=](-?\d+\.\d+),(-?\d+\.\d+)/) || t.match(/^\s*\(?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)?\s*$/);
    return m && Math.abs(m[1]) < 85 && Math.abs(m[2]) <= 180 ? { lat: +m[1], lng: +m[2] } : null;
  }
  $('sedeGps').onchange = () => { const p = leerPunto($('sedeGps').value); if (p) moverArea(p); };
  // Buscador: lugares de OpenStreetMap por medio de Photon, primero los cercanos al centro del mapa.
  let busca = 0, esperaBusca = 0;
  const NO_ESTA = 'No aparece. En Google Maps deja presionado el lugar, copia sus coordenadas y pégalas aquí.';
  function verResultados(...cosas) { $('sedeResultados').hidden = !cosas.length; $('sedeResultados').replaceChildren(...cosas); }
  function limpiarBusca() { busca++; clearTimeout(esperaBusca); $('sedeBuscar').value = ''; verResultados(); }
  function irA(p, nombre) { limpiarBusca(); $('sedeBuscar').blur(); if (nombre && !$('sedeNombre').value.trim()) $('sedeNombre').value = nombre.slice(0, 60); moverArea(p); $('sedeMapa').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  async function buscarLugar() {
    clearTimeout(esperaBusca); const texto = $('sedeBuscar').value.trim(), turno = ++busca, punto = leerPunto(texto);
    if (punto) return irA(punto);
    if (/^https?:/.test(texto)) return verResultados(crear('p', '', 'Ese enlace no trae la ubicación. ' + NO_ESTA.slice(12)));
    if (texto.length < 3) return verResultados();
    if (!$('sedeResultados').querySelector('button')) verResultados(crear('p', '', 'Buscando…'));
    try {
      const c = mapaSede.centro(), r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(texto)}&lat=${c.lat.toFixed(2)}&lon=${c.lng.toFixed(2)}&limit=10&bbox=-81.4,-18.4,-68.6,0`, { signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error(r.status); const datos = await r.json(); if (turno !== busca) return;
      const vistos = new Set(), lista = [];
      for (const f of datos.features) {
        const p = f.properties, nombre = p.name || [p.street, p.housenumber].filter(Boolean).join(' '), donde = [...new Set([p.name && p.street, p.district, p.city, p.county, p.state])].filter(x => x && x !== nombre).slice(0, 3).join(', '), clave = nombre + '|' + donde;
        if (!nombre || (p.countrycode && p.countrycode !== 'PE') || vistos.has(clave) || lista.length === 6) continue; vistos.add(clave);
        const b = crear('button', '', nombre); b.type = 'button'; if (donde) b.append(crear('small', '', donde)); b.onclick = () => irA({ lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }, nombre); lista.push(b);
      }
      verResultados(...(lista.length ? lista : [crear('p', '', NO_ESTA)]));
    } catch { if (turno === busca) verResultados(crear('p', '', 'No se pudo buscar. Revisa tu internet e inténtalo otra vez.')); }
  }
  $('sedeBuscar').oninput = () => { busca++; clearTimeout(esperaBusca); esperaBusca = setTimeout(buscarLugar, 500); };
  $('sedeBuscar').onkeydown = e => { if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); buscarLugar(); } };      // Intro busca, no guarda la sede
  $('nuevaSede').onclick = () => editarSede(null);
  $('sedeAqui').onclick = () => A.working($('sedeAqui'), 'Buscando…', 'Ubicación lista', async () => { const p = await pedirLugar(); if (p) moverArea(p); else aviso(falla); return [!!p]; });
  $('formSede').onsubmit = e => guardar(e, $('guardarSede'), 'guardarSede', { sede: { anterior: editando?.nombre, nombre: $('sedeNombre').value, gps: $('sedeGps').value, radio, activa: $('sedeActiva').checked } }, 'Sede guardada');

  // ---------- Arranque ----------
  const tic = () => { const h = hora(Date.now()); if ($('hora').textContent !== h) { $('hora').textContent = h; $('fecha').textContent = fechaLarga(Date.now()); pintarCorrido(); } if (lugar && !reciente()) pintarZona(); };
  tic(); setInterval(tic, 1000);
  setInterval(() => { if (yo && mias().length && !document.hidden) enviarCola(); }, 20000);
  addEventListener('online', () => { if (yo) enviarCola(); else if (!trayendo && !gente.length) pantallaEntrar(); });
  let ocultaDesde = 0;
  document.addEventListener('visibilitychange', () => {
    // Al volver después de un rato puede tocar otra marca: por la mañana era la salida y ahora el almuerzo.
    if (document.hidden) ocultaDesde = Date.now(); else if (yo && vista === 'fichar' && !ocupado && $('recibo').hidden && Date.now() - ocultaDesde > 6e5) pintarTipo(true);
    if (document.hidden && $('espejo').srcObject) $('selfie').close(); gps(vista === 'fichar'); if (!document.hidden && yo) { if (mias().length) enviarCola(); if (vista === 'panel') cargarPanel(); } });
  abrirApp(); if (yo) { refrescar(); if (mias().length) enviarCola(); }
})();
