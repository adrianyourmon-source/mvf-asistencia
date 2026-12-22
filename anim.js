window.MVF_LOGO_PARTS={"letters":{"m":{"d":"M285 358L313 358L368 464L385 443L400 471L369 522L300 392L164 638L200 638L298 456L370 588L406 523L422 549L371 645L299 516L216 665L117 665Z","color":"#4b8dff"},"v":{"d":"M340 358L440 358L520 507L602 358L701 358L535 666L507 666ZM390 387L520 630L653 387L619 387L520 568L423 387Z","color":"#f5192f"},"f":{"d":"M728 358L906 358L859 445L689 445L703 419L842 419L860 386L712 386ZM671 476L842 476L796 563L722 563L664 666L570 666ZM691 502L616 638L652 638L707 535L780 535L798 502Z","color":"#4b8dff"}},"outline":"M478.0 209.0L490.0 155.0L534.0 155.0L546.0 209.0A305 305 0 0 1 634.1 232.6L671.4 191.8L709.6 213.8L692.9 266.6A305 305 0 0 1 757.4 331.1L810.2 314.4L832.2 352.6L791.4 389.9A305 305 0 0 1 815.0 478.0L869.0 490.0L869.0 534.0L815.0 546.0A305 305 0 0 1 791.4 634.1L832.2 671.4L810.2 709.6L757.4 692.9A305 305 0 0 1 692.9 757.4L709.6 810.2L671.4 832.2L634.1 791.4A305 305 0 0 1 546.0 815.0L534.0 869.0L490.0 869.0L478.0 815.0A305 305 0 0 1 389.9 791.4L352.6 832.2L314.4 810.2L331.1 757.4A305 305 0 0 1 266.6 692.9L213.8 709.6L191.8 671.4L232.6 634.1A305 305 0 0 1 209.0 546.0L155.0 534.0L155.0 490.0L209.0 478.0A305 305 0 0 1 232.6 389.9L191.8 352.6L213.8 314.4L266.6 331.1A305 305 0 0 1 331.1 266.6L314.4 213.8L352.6 191.8L389.9 232.6A305 305 0 0 1 478.0 209.0Z","ring":"M478.0 209.0L490.0 155.0L534.0 155.0L546.0 209.0A305 305 0 0 1 634.1 232.6L671.4 191.8L709.6 213.8L692.9 266.6A305 305 0 0 1 757.4 331.1L810.2 314.4L832.2 352.6L791.4 389.9A305 305 0 0 1 815.0 478.0L869.0 490.0L869.0 534.0L815.0 546.0A305 305 0 0 1 791.4 634.1L832.2 671.4L810.2 709.6L757.4 692.9A305 305 0 0 1 692.9 757.4L709.6 810.2L671.4 832.2L634.1 791.4A305 305 0 0 1 546.0 815.0L534.0 869.0L490.0 869.0L478.0 815.0A305 305 0 0 1 389.9 791.4L352.6 832.2L314.4 810.2L331.1 757.4A305 305 0 0 1 266.6 692.9L213.8 709.6L191.8 671.4L232.6 634.1A305 305 0 0 1 209.0 546.0L155.0 534.0L155.0 490.0L209.0 478.0A305 305 0 0 1 232.6 389.9L191.8 352.6L213.8 314.4L266.6 331.1A305 305 0 0 1 331.1 266.6L314.4 213.8L352.6 191.8L389.9 232.6A305 305 0 0 1 478.0 209.0ZM791 512A279 279 0 1 0 233 512A279 279 0 1 0 791 512Z","red":"#f5192f"};
// Pantalla de entrada y animaciones de MVF Informes 1.1.4, adaptadas a MVF Asistencia. La entrada es idéntica.
// Solo cambia lo que se ve: si algo aquí falla o el teléfono pide menos movimiento, la app funciona igual.
window.MVFAnim = (() => {
  const L = window.MVF_LOGO_PARTS, root = document.documentElement, $ = id => document.getElementById(id);
  const on = () => root.classList.contains('anim');
  const OUT = 'cubic-bezier(.2,.8,.2,1)', SPRING = 'cubic-bezier(.25,1.45,.45,1)';
  const BOX = '108 148 807 728', RATIO = 728 / 807;

  // ---- Entrada: el plano se dibuja, el engranaje encaja, entran las letras y el logo vuela a la cabecera ----
  let current = null;
  function splash(rate = 1) {
    current?.remove(); current = null;
    const target = document.querySelector('.brand-logo');
    target.getAnimations().forEach(a => a.cancel());
    if (!on()) return Promise.resolve();
    window.scrollTo(0, 0);
    const el = document.createElement('div'); el.id = 'splash'; el.setAttribute('aria-hidden', 'true');
    const deco = (size, style) => `<svg class="sp-deco" viewBox="140 140 744 744" style="width:${size}px;${style}"><g><path vector-effect="non-scaling-stroke" d="${L.outline}"/><circle vector-effect="non-scaling-stroke" cx="512" cy="512" r="190"/><circle vector-effect="non-scaling-stroke" cx="512" cy="512" r="70"/></g><path vector-effect="non-scaling-stroke" stroke-dasharray="14 5 3 5" d="M100 512H924M512 100V924"/></svg>`;
    const letter = k => `<g class="sp-${k}"><path d="${L.letters[k].d}" style="fill:var(--navy);stroke:var(--navy)" stroke-width="34" stroke-miterlimit="6"/><path d="${L.letters[k].d}" fill="${L.letters[k].color}" fill-rule="evenodd"/></g>`;
    el.innerHTML = `<div class="sp-bg">${deco(250, 'right:-95px;top:-70px')}${deco(180, 'left:-75px;bottom:60px')}${deco(120, 'right:-30px;bottom:-30px')}</div>
      <div class="sp-stage"><svg class="sp-mark" viewBox="${BOX}"><defs><clipPath id="spClip"><path d="${L.letters.m.d}${L.letters.v.d}${L.letters.f.d}"/></clipPath><linearGradient id="spShine"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
        <path class="sp-trace" pathLength="1" d="${L.outline}" fill="none" stroke="#9cc0cf" stroke-width="5" stroke-dasharray="1"/>
        <g class="sp-gear" style="transform-origin:512px 512px"><path d="${L.ring}" fill="${L.red}" fill-rule="evenodd"/></g>
        ${letter('m')}${letter('f')}${letter('v')}
        <g clip-path="url(#spClip)"><rect class="sp-shine" x="-60" y="330" width="190" height="360" fill="url(#spShine)" transform="skewX(-28)"/></g></svg>
        <div class="sp-text"><b>Ingeniería y</b><i></i><span>Servicios industriales</span></div></div>`;
    document.body.append(el); current = el; root.classList.remove('cubre');
    setTimeout(() => { if (current === el) { anims.forEach(x => x.cancel()); el.remove(); current = null; } }, 6000 / rate);
    const q = s => el.querySelector(s), anims = [];
    const a = (node, frames, delay, duration, easing = OUT) => { const x = node.animate(frames, { delay, duration, easing, fill: 'both' }); x.playbackRate = rate; anims.push(x); return x; };
    el.querySelectorAll('.sp-deco').forEach((d, i) => {
      a(d, [{ opacity: 0 }, { opacity: .34 }], i * 70, 350);
      a(d.firstElementChild, [{ transform: 'rotate(0)' }, { transform: `rotate(${i % 2 ? -40 : 40}deg)` }], 0, 2100, 'linear');
      d.firstElementChild.style.transformOrigin = '512px 512px';
    });
    a(q('.sp-trace'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 60, 460, 'cubic-bezier(.5,0,.3,1)');
    a(q('.sp-trace'), [{ opacity: 1 }, { opacity: 0 }], 520, 200, 'linear');
    a(q('.sp-gear'), [{ opacity: 0 }, { opacity: 1 }], 400, 130, 'linear');
    a(q('.sp-gear'), [{ transform: 'rotate(-60deg)' }, { transform: 'rotate(0)' }], 400, 520, 'cubic-bezier(.3,1.3,.5,1)');
    for (const [k, from, delay] of [['m', '-520px,0', 600], ['f', '520px,0', 680], ['v', '0,-560px', 760]]) {
      a(q('.sp-' + k), [{ opacity: 0 }, { opacity: 1 }], delay, 110, 'linear');
      a(q('.sp-' + k), [{ transform: `translate(${from})` }, { transform: 'translate(0,0)' }], delay, 330, 'cubic-bezier(.2,1.12,.4,1)');
    }
    a(q('.sp-mark'), [{ transform: 'scale(1)' }, { transform: 'scale(1.045)' }, { transform: 'scale(1)' }], 960, 230, 'ease-out');
    a(q('.sp-text i'), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 980, 300);
    a(q('.sp-text b'), [{ opacity: 0, transform: 'translateY(9px)' }, { opacity: 1, transform: 'none' }], 1040, 260);
    a(q('.sp-text span'), [{ opacity: 0, transform: 'translateY(-9px)' }, { opacity: 1, transform: 'none' }], 1040, 260);
    a(q('.sp-shine'), [{ transform: 'skewX(-28deg) translateX(0)' }, { transform: 'skewX(-28deg) translateX(1450px)' }], 1080, 480, 'ease-in-out');
    // Salida: el fondo se cierra hacia la cabecera y el logo aterriza en su sitio
    const EXIT = 1620, from = q('.sp-mark').getBoundingClientRect(), to = target.getBoundingClientRect();
    const height = Math.min(to.height, to.width * RATIO), x = to.left + to.width / 2, y = to.top + to.height / 2;
    const far = Math.hypot(innerWidth, innerHeight);
    a(q('.sp-text'), [{ opacity: 1 }, { opacity: 0 }], EXIT, 130, 'linear');
    a(q('.sp-bg'), [{ clipPath: `circle(${far}px at ${x}px ${y}px)` }, { clipPath: `circle(0px at ${x}px ${y}px)` }], EXIT, 520, 'cubic-bezier(.5,0,.2,1)');
    const fly = q('.sp-stage'); fly.style.transformOrigin = `${from.left + from.width / 2 - fly.getBoundingClientRect().left}px ${from.top + from.height / 2 - fly.getBoundingClientRect().top}px`;
    a(fly, [{ transform: 'none' }, { transform: `translate(${x - from.left - from.width / 2}px,${y - from.top - from.height / 2}px) scale(${height / from.height})` }], EXIT, 520, 'cubic-bezier(.5,0,.2,1)');
    a(target, [{ opacity: 0 }, { opacity: 0 }], 0, EXIT + 520);
    [...document.querySelectorAll('.entra')].filter(n => n.offsetParent).slice(0, 7).forEach((n, i) => a(n, [{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], EXIT + 150 + i * 45, 380));
    el.onclick = () => anims.forEach(x => { if (x.playState !== 'finished') x.currentTime = Math.max(x.currentTime, EXIT); });
    return Promise.all(anims.map(x => x.finished)).then(() => { el.remove(); if (current === el) current = null; anims.forEach(x => x.cancel()); }).catch(() => el.remove());
  }

  // ---- Onda desde el punto donde toca el dedo ----
  document.addEventListener('pointerdown', e => {
    if (!on()) return;
    const el = e.target.closest('button,summary'); if (!el || el.disabled || el.closest('.photo,#photoViewer')) return;
    const r = el.getBoundingClientRect(), size = 2 * Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY));
    el.classList.add('has-ripple');
    const s = document.createElement('span'); s.className = 'ripple';
    s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    el.append(s);
    s.animate([{ transform: 'scale(0)', opacity: .24 }, { transform: 'scale(1)', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.6,.3,1)' }).onfinish = () => s.remove();
  });

  // ---- Botón con estados: normal → engranaje → ✓ ----
  const ICON = {
    save: '<svg viewBox="0 0 24 24"><path d="M5 3h11l4 4v14H4V4a1 1 0 0 1 1-1zM8 3v6h7V3M8 21v-7h8v7"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg>',
    ok: '<svg viewBox="0 0 24 24"><path pathLength="1" stroke-dasharray="1" stroke-width="3" d="M5 13l5 5L20 7"/></svg>',
    cam: '<svg viewBox="0 0 24 24"><path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.5" r="3.8"/></svg>',
    gear: `<svg class="gear" viewBox="140 140 744 744"><path fill-rule="evenodd" d="${L.outline}M702 512A190 190 0 1 0 322 512A190 190 0 1 0 702 512Z"/></svg>`,
  };
  function label(btn, icon, text, still) {
    btn.innerHTML = `<span class="btn-in">${ICON[icon]}<span>${text}</span></span>`;
    if (still || !on()) return;
    btn.firstChild.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: OUT });
    if (icon === 'ok') btn.querySelector('path').animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 320, delay: 80, easing: 'ease-out', fill: 'backwards' });
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function working(btn, busyText, okText, job) {
    // Mientras guarda no se puede tocar nada más, igual que con la pantalla de carga.
    const html = btn.innerHTML, restore = () => { btn.classList.remove('btn-ok', 'is-working'); btn.disabled = false; btn.innerHTML = html; };
    let ok = false;
    btn.disabled = true; btn.classList.add('is-working'); document.body.classList.add('guardando');
    label(btn, 'gear', busyText);
    try { await wait(120); [ok] = await Promise.all([job(), wait(420)]); }
    finally { document.body.classList.remove('guardando'); if (!ok) restore(); }
    if (!ok) return ok;
    label(btn, 'ok', okText); btn.classList.add('btn-ok');
    if (on()) btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
    await wait(1300); restore(); return ok;
  }

  // ---- Barra inferior y cambio de pantalla ----
  let pill, last = 0;
  function movePill(instant) {
    const nav = document.querySelector('.bottom-nav'), active = nav.querySelector('.active');
    if (!pill) { pill = document.createElement('span'); pill.className = 'nav-pill'; nav.prepend(pill); }
    pill.hidden = !on(); if (!active) return;
    if (instant) pill.style.transition = 'none';
    pill.style.width = active.offsetWidth + 'px'; pill.style.height = active.offsetHeight + 'px'; pill.style.transform = `translateX(${active.offsetLeft}px)`;
    if (instant) { pill.offsetWidth; pill.style.transition = ''; }
  }
  function view(button, panel) {
    const i = [...button.parentElement.querySelectorAll('button')].indexOf(button), dir = i >= last ? 1 : -1; last = i;
    movePill(); if (!on()) return;
    panel.animate([{ opacity: 0, transform: `translateX(${dir * 26}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: OUT });
    button.querySelector('svg').animate([{ transform: 'none' }, { transform: 'translateY(-4px) scale(1.12)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
    button.querySelectorAll('svg path,svg rect,svg circle').forEach(p => { p.setAttribute('pathLength', 1); p.animate([{ strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDasharray: 1, strokeDashoffset: 0 }], { duration: 420, easing: 'ease-out' }); });
    if (panel.querySelector('.history-row')) rows(panel);
  }
  function show(changed) {
    const button = document.querySelector('.bottom-nav .active'); if (!button) return;
    if (changed) view(button, $(button.getAttribute('aria-controls'))); else movePill();
  }
  function rows(panel) {
    if (on()) panel.querySelectorAll('.history-row').forEach((r, i) => r.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: Math.min(i, 8) * 55, easing: OUT, fill: 'backwards' }));
  }

  const pop = el => on() && el.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 340, easing: SPRING });
  // Sello: la marca quedó registrada
  const stamp = (el, delay = 0) => on() && el.animate([{ opacity: 0, transform: 'scale(2.1) rotate(-14deg)' }, { opacity: 1, transform: 'scale(.94) rotate(-3deg)', offset: .6 }, { opacity: 1, transform: 'none' }], { duration: 420, delay, fill: 'backwards', easing: 'cubic-bezier(.4,0,.3,1)' });
  const GOOD = /^(Entrada|Salida|Listo|Empleado guardado|Sede guardada|Marcas enviadas|Hola)/;
  let toastTimer, toastTurn = 0;
  function toast(text) {
    const t = $('toast'), turn = ++toastTurn, good = GOOD.test(text); clearTimeout(toastTimer); t.getAnimations?.().forEach(a => a.cancel()); t.textContent = text;
    if (on() && good) { t.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#2fbf6f"/><path pathLength="1" stroke-dasharray="1" d="M7 12.5l3.5 3.5L17 9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'); }
    t.classList.add('show');
    if (on()) { t.animate([{ opacity: 0, transform: 'translateY(28px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: SPRING }); t.querySelector('path')?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 300, delay: 160, fill: 'backwards' }); }
    toastTimer = setTimeout(() => { if (!on()) return t.classList.remove('show'); t.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(16px)' }], { duration: 200 }).onfinish = () => { if (turn === toastTurn) t.classList.remove('show'); }; }, 4500);
  }
  document.addEventListener('click', e => { const chip = e.target.closest('.chip'); if (chip) pop(chip); });

  // ---- Arranque ----
  movePill(true); new ResizeObserver(() => movePill(true)).observe(document.querySelector('.bottom-nav'));
  // La entrada sale al abrir la app; no al volver de la cámara (#volver) ni al recargar la página.
  let seen = location.hash === '#volver';
  try { seen = seen || sessionStorage.getItem('mvf-entrada') === '1'; sessionStorage.setItem('mvf-entrada', '1'); } catch {}
  if (seen || !on()) root.classList.remove('cubre');
  else requestAnimationFrame(() => { try { splash(); } catch (error) { console.error(error); $('splash')?.remove(); } root.classList.remove('cubre'); });
  return { splash, label, working, show, rows, stamp, pop, movePill, toast, on };
})();
