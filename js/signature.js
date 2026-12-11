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
  // Pause motion on explicit reduced-motion preference without modifying normal autoplay.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('video').forEach(video => {
      video.autoplay = false;
      video.pause();
      video.controls = true;
      video.style.pointerEvents = 'auto';
      if(video.closest('#hero-video-bg')) video.closest('#hero-video-bg').style.pointerEvents = 'auto';
    });
  }
})();
