(() => {
  'use strict';
  const start = document.getElementById('oporto-tour-start');
  const close = document.getElementById('oporto-tour-close');
  const viewer = document.getElementById('oporto-tour-viewer');
  const status = document.getElementById('oporto-tour-status');
  if (!start || !close || !viewer || !status) return;
  const source = 'https://tour.panoee.net/iframe/OportoApartamentos';
  start.hidden = false;
  start.addEventListener('click', () => {
    if (!viewer.hidden) return;
    const frame = document.createElement('iframe');
    frame.title = 'Recorrido virtual oficial de Oporto Apartamentos';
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
