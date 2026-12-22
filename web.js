// Versión para iPhone. Aquí no hay ninguna clave: llega en el enlace de acceso (#acceso=…), que el navegador no manda a GitHub.
(() => {
  const $ = id => document.getElementById(id), LUGAR = 'mvfa-acceso', ua = navigator.userAgent;
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), iphone = ipad || /iPhone|iPod/.test(ua);
  const instalada = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const leer = texto => { const m = String(texto || '').match(/acceso=([\w-]{20,200})\.(mvfa-[\w-]{10,80})/); return m && { url: `https://script.google.com/macros/s/${m[1]}/exec`, token: m[2], texto: m[0] }; };
  const guardado = () => { try { return leer(localStorage.getItem(LUGAR)); } catch { return null; } };
  const guardar = a => { try { localStorage.setItem(LUGAR, a.texto); } catch {} };

  // En el ícono manda lo guardado (así se puede pegar un enlace nuevo); en Safari manda el enlace que se acaba de abrir.
  const acceso = instalada ? guardado() || leer(location.hash) : leer(location.hash) || guardado();
  const puerta = cual => {
    document.documentElement.classList.remove('cubre'); document.documentElement.classList.add('en-puerta');
    $('puerta').hidden = false; document.querySelectorAll('#puerta > *').forEach(e => { e.hidden = e.dataset.puerta !== cual; });
  };
  $('formAcceso').onsubmit = e => {
    e.preventDefault(); const nuevo = leer($('enlace').value);
    if (!nuevo) { $('enlaceError').hidden = false; return; }
    guardar(nuevo); if (instalada) location.reload(); else { location.hash = nuevo.texto; location.reload(); }
  };

  if (!iphone) return puerta('otro');
  if (!window.HTMLDialogElement || !crypto.randomUUID || !AbortSignal.timeout) return puerta('vieja');
  if (!acceso) return puerta('enlace');
  // Safari y el ícono guardan sus datos por separado: si entrara primero en Safari, su cuenta quedaría ligada ahí.
  if (!instalada) return puerta('instalar');

  guardar(acceso); window.MVF_CONFIG = { url: acceso.url, token: acceso.token }; window.MVF_WEB = ipad ? 'iPad (web)' : 'iPhone (web)';
  navigator.storage?.persist?.().catch(() => {});
  for (const f of ['anim.js', 'mapa.js', 'app.js']) { const s = document.createElement('script'); s.src = f; s.async = false; document.body.append(s); }

  // Abre sin internet y se actualiza sola. La versión nueva entra cuando no se está escribiendo, marcando ni tomando la foto.
  if (!navigator.serviceWorker) return;
  const habia = !!navigator.serviceWorker.controller; let lista = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { lista = habia; });
  setInterval(() => { if (lista && !document.hidden && !document.querySelector('dialog[open],.is-working') && !/^(INPUT|SELECT)$/.test(document.activeElement?.tagName)) location.reload(); }, 3000);
  navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
})();
