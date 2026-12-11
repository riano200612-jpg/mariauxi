(() => {
  'use strict';
  const filters = document.querySelector('.signature-filters');
  if (!filters) return;
  const cards = Array.from(document.querySelectorAll('#coleccion .lux-project-card'));
  const count = document.getElementById('signature-filter-count');
  const buttons = Array.from(filters.querySelectorAll('button[data-sector]'));
  function apply(sector) {
    let visible = 0;
    for (const card of cards) {
      const show = sector === 'all' || card.dataset.sector === sector;
      card.hidden = !show;
      if (show) visible++;
    }
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.sector === sector));
    if (count) count.textContent = document.documentElement.lang.startsWith('en') ? visible + ' projects shown' : visible + ' proyectos visibles';
  }
  for (const button of buttons) button.addEventListener('click', () => apply(button.dataset.sector));
  filters.hidden = false;
  apply('all');
  const hero = document.getElementById('hero');
  const video = hero?.querySelector('video');
  const pause = document.getElementById('signature-pause');
  if (hero && 'IntersectionObserver' in window) {
    const update = entries => document.body.classList.toggle('signature-hero-visible', entries[0].isIntersecting);
    new IntersectionObserver(update, {threshold:0}).observe(hero);
  }
  if (video && pause) {
    const en = () => document.documentElement.lang.startsWith('en');
    const paint = () => {
      const stopped = video.paused;
      pause.setAttribute('aria-label', stopped ? (en() ? 'Play video' : 'Reproducir video') : (en() ? 'Pause video' : 'Pausar video'));
      pause.querySelector('path').setAttribute('d', stopped ? 'M8 5l11 7-11 7z' : 'M9 5v14m6-14v14');
    };
    pause.addEventListener('click', () => { if (video.paused) video.play().catch(()=>{}); else video.pause(); paint(); });
    video.addEventListener('play', paint);
    video.addEventListener('pause', paint);
    new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { video.autoplay=false; video.pause(); }
    paint();
    pause.hidden=false;
  }
})();
