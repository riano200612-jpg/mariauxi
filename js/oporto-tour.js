(() => {
  'use strict';
  const poster = document.getElementById('visit-poster');
  const caption = document.getElementById('visit-caption');
  const stops = Array.from(document.querySelectorAll('[data-visit-stop]'));
  if (poster && caption) stops.forEach(link => link.addEventListener('click', event => {
    if (!link.getAttribute('href')?.startsWith('/img/carrusel/vita-tower/')) return;
    event.preventDefault();
    poster.src = link.getAttribute('href');
    poster.alt = link.dataset.caption + ' de Vita Tower';
    caption.textContent = link.dataset.caption + ' · Vita Tower';
    stops.forEach(item => item.removeAttribute('aria-current'));
    link.setAttribute('aria-current', 'true');
  }));
  const start = document.getElementById('oporto-tour-start');
  const close = document.getElementById('oporto-tour-close');
  const viewer = document.getElementById('oporto-tour-viewer');
  const status = document.getElementById('oporto-tour-status');
  if (!start || !close || !viewer || !status) return;
  const allowed = new Set(["https://tour.panoee.net/iframe/OportoApartamentos","https://tour.panoee.net/iframe/68a340f15351da5ca062d66f","https://tour.panoee.com/Itaca_Tower_MejiaVillegas","https://tour.panoee.com/Marduk_Tower_360-Mejia_Villegas"]);
  const source = start.dataset.tourUrl;
  if (!allowed.has(source)) return;
  start.hidden = false;
  start.addEventListener('click', () => {
    if (!viewer.hidden) return;
    const frame = document.createElement('iframe');
    frame.title = 'Recorrido virtual oficial de ' + document.querySelector('h1').textContent.trim();
    frame.src = source;
    frame.setAttribute('allow', 'fullscreen');
    frame.setAttribute('allowfullscreen', '');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    viewer.replaceChildren(frame);
    viewer.hidden = false;
    start.hidden = true;
    start.setAttribute('aria-expanded', 'true');
    close.hidden = false;
    status.textContent = 'Recorrido abierto. Si el visor no aparece, usa el enlace de pantalla completa.';
    close.focus();
  });
  close.addEventListener('click', () => {
    viewer.replaceChildren();
    viewer.hidden = true;
    close.hidden = true;
    start.hidden = false;
    start.setAttribute('aria-expanded', 'false');
    status.textContent = '';
    start.focus();
  });
})();
