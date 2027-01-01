(() => {
  'use strict';
  const start = document.getElementById('oporto-tour-start');
  const close = document.getElementById('oporto-tour-close');
  const viewer = document.getElementById('oporto-tour-viewer');
  const status = document.getElementById('oporto-tour-status');
  const stage = document.getElementById('oporto-tour-stage');
  if (!start || !close || !viewer || !status) return;
  const allowed = new Set(["https://tour.panoee.net/iframe/OportoApartamentos","https://tour.panoee.net/iframe/68a340f15351da5ca062d66f","https://tour.panoee.com/Itaca_Tower_MejiaVillegas","https://tour.panoee.com/Marduk_Tower_360-Mejia_Villegas","https://tour.panoee.net/6aaef683cfc0acb3b4e25810"]);
  const source = start.dataset.tourUrl;
  if (!allowed.has(source)) return;
  start.hidden = false;
  let observer;
  function openTour(manual) {
    if (!viewer.hidden) return;
    observer?.disconnect();
    const frame = document.createElement('iframe');
    frame.title = 'Recorrido virtual oficial de ' + document.querySelector('h1').textContent.trim();
    frame.src = source;
    frame.setAttribute('allow', 'fullscreen');
    frame.loading = 'lazy';
    frame.setAttribute('allowfullscreen', '');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    viewer.replaceChildren(frame);
    viewer.hidden = false;
    start.hidden = true;
    start.setAttribute('aria-expanded', 'true');
    close.hidden = false;
    status.textContent = 'Si el recorrido tarda o no se visualiza, puedes abrirlo en otra pestaña o consultar las alternativas disponibles.';
    if (manual || document.activeElement === start) close.focus();
  }
  start.addEventListener('click', () => openTour(true));
  if (stage && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.15)) openTour(false);
    }, { threshold: 0.15 });
    observer.observe(stage);
  }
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
